import { env, getSessionYear } from "@/lib/env";
import type { BillSummaryRecord, Chamber, Legislator } from "@/lib/types";
import { cleanText } from "@/lib/utils";

type ApiEnvelope<T> = {
  success: boolean;
  result: T;
};

type ApiListResult<T> = {
  items?: T[];
  size?: number;
};

type MemberResult = {
  memberId?: number;
  chamber?: string;
  incumbent?: boolean;
  shortName?: string;
  fullName?: string;
  party?: { name?: string } | string;
  person?: {
    fullName?: string;
    email?: string;
    imgName?: string;
  };
  sessionShortNameMap?: Record<string, Array<{
    districtCode?: number;
    memberId?: number;
  }>>;
  contactInfo?: {
    officeAddress?: string;
    officePhone?: string;
  };
};

type BillResult = {
  result?: BillResult;
  basePrintNo?: string;
  printNo?: string;
  chamber?: string;
  title?: string;
  sponsor?: {
    member?: {
      memberId?: number;
    };
  };
  status?: {
    actionDate?: string;
    statusType?: string;
    desc?: string;
    statusDesc?: string;
  };
  summary?: string;
  memo?: string;
  lawSection?: string;
  billType?: {
    chamber?: string;
  };
};

async function openLegFetch<T>(path: string, searchParams?: Record<string, string>) {
  const url = new URL(`https://legislation.nysenate.gov${path}`);
  url.searchParams.set("key", env.nySenateApiKey);

  for (const [key, value] of Object.entries(searchParams ?? {})) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, { next: { revalidate: 0 } });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Open Legislation request failed: ${response.status} ${body}`);
  }

  return (await response.json()) as ApiEnvelope<T>;
}

function unwrapItems<T>(result: T[] | ApiListResult<T> | null | undefined) {
  if (Array.isArray(result)) {
    return result;
  }
  return result?.items ?? [];
}

function normalizeChamber(value: string | undefined): Chamber {
  return /assembly/i.test(value ?? "") ? "ASSEMBLY" : "SENATE";
}

function districtFromMember(member: MemberResult, sessionYear: number) {
  const entries = member.sessionShortNameMap?.[String(sessionYear)] ?? [];
  const districtCode = entries[0]?.districtCode;
  if (!districtCode) {
    throw new Error(`Missing district code for member ${member.memberId ?? "unknown"}`);
  }
  return districtCode;
}

function scoreMember(member: MemberResult) {
  let score = 0;

  if (member.incumbent) {
    score += 100;
  }

  if (cleanText(member.person?.email)) {
    score += 10;
  }

  if (cleanText(member.fullName)) {
    score += 1;
  }

  return score;
}

function dedupeLegislators(legislators: Legislator[]) {
  const byDistrict = new Map<string, Legislator>();
  const byMember = new Map<string, Legislator>();

  for (const legislator of legislators) {
    const districtKey = `${legislator.sessionYear}:${legislator.chamber}:${legislator.districtCode}`;
    const memberKey = `${legislator.sessionYear}:${legislator.memberId}`;

    const existingDistrict = byDistrict.get(districtKey);
    const existingMember = byMember.get(memberKey);

    if (!existingDistrict) {
      byDistrict.set(districtKey, legislator);
    } else {
      const currentScore = Number((legislator.payload.incumbent ? 100 : 0)) + (legislator.email ? 10 : 0);
      const existingScore = Number((existingDistrict.payload.incumbent ? 100 : 0)) + (existingDistrict.email ? 10 : 0);
      if (currentScore > existingScore) {
        byDistrict.set(districtKey, legislator);
      }
    }

    if (!existingMember) {
      byMember.set(memberKey, legislator);
    }
  }

  return [...byDistrict.values()].filter((legislator) =>
    byMember.get(`${legislator.sessionYear}:${legislator.memberId}`)?.districtCode === legislator.districtCode
  );
}

export async function fetchAllLegislators(sessionYear = getSessionYear()): Promise<Legislator[]> {
  const envelope = await openLegFetch<ApiListResult<MemberResult>>(`/api/3/members/${sessionYear}`, {
    full: "true",
    limit: "500"
  });

  const legislators = unwrapItems(envelope.result).map((member) => {
    const chamber = normalizeChamber(member.chamber);
    const districtCode = districtFromMember(member, sessionYear);
    const person = member.person ?? {};
    const imgName = person.imgName ? `https://www.nysenate.gov/sites/default/files/${person.imgName}` : null;

    return {
      sessionYear,
      chamber,
      memberId: Number(member.memberId),
      districtCode,
      fullName: cleanText(member.fullName ?? person.fullName),
      shortName: cleanText(member.shortName) || null,
      party: typeof member.party === "string" ? member.party : member.party?.name ?? null,
      email: cleanText(person.email) || null,
      imageUrl: imgName,
      officePhone: cleanText(member.contactInfo?.officePhone) || null,
      website: null,
      payload: member as Record<string, unknown>
    };
  });

  return dedupeLegislators(
    legislators.sort((left, right) => {
      const leftScore = scoreMember(left.payload as MemberResult);
      const rightScore = scoreMember(right.payload as MemberResult);
      return rightScore - leftScore;
    })
  );
}

function normalizeBill(result: BillResult, sessionYear: number): BillSummaryRecord {
  const raw = result.result ?? result;
  const printNo = cleanText(raw.printNo ?? raw.basePrintNo);
  const basePrintNo = cleanText(raw.basePrintNo ?? raw.printNo);
  const title = cleanText(raw.title);
  const chamber = normalizeChamber(raw.chamber ?? raw.billType?.chamber);
  const statusLabel = cleanText(raw.status?.statusDesc ?? raw.status?.desc ?? raw.status?.statusType) || null;

  return {
    sessionYear,
    printNo,
    basePrintNo,
    chamber,
    memberId: raw.sponsor?.member?.memberId ?? null,
    title,
    statusLabel,
    statusDate: raw.status?.actionDate ?? null,
    sponsorMemo: cleanText(raw.memo ?? raw.summary) || null,
    summary: null,
    impactText: null,
    subjectTags: [cleanText(raw.lawSection)].filter(Boolean),
    sourcePayload: raw as Record<string, unknown>
  };
}

export async function fetchBillsForMember(memberId: number, sessionYear = getSessionYear()) {
  const envelope = await openLegFetch<ApiListResult<BillResult>>(`/api/3/bills/${sessionYear}/search`, {
    term: `sponsor.member.memberId:${memberId}`,
    limit: "8",
    sort: "status.actionDate:desc"
  });

  return unwrapItems(envelope.result)
    .map((result) => normalizeBill(result, sessionYear))
    .filter((bill) => Boolean(bill.printNo) && Boolean(bill.title));
}
