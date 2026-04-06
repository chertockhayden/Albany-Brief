import { NextResponse } from "next/server";

import { fetchBillsForMember } from "@/lib/open-legislation";
import { getBillCache, upsertBills } from "@/lib/repository";
import { summarizeBill } from "@/lib/gemini";
import type { BillSummaryRecord, Legislator } from "@/lib/types";

function hasGenericImpact(value: string | null) {
  const text = String(value ?? "").trim().toLowerCase();
  return (
    text.startsWith("this could matter to new york residents") ||
    text.startsWith("this could affect how new york residents") ||
    text.startsWith("this could change how new york law works in practice")
  );
}

async function hydrateBills(member: Legislator, sessionYear: number) {
  const liveBills = await fetchBillsForMember(member.memberId, sessionYear);
  const cachedBills = await getBillCache(
    sessionYear,
    liveBills.map((bill) => bill.printNo)
  );
  const cacheByPrintNo = new Map(cachedBills.map((bill) => [bill.printNo, bill]));

  const mergedBills: BillSummaryRecord[] = [];

  for (const liveBill of liveBills) {
    const cached = cacheByPrintNo.get(liveBill.printNo);

    if (cached?.summary && cached?.impactText && cached.subjectTags.length && !hasGenericImpact(cached.impactText)) {
      mergedBills.push({
        ...liveBill,
        summary: cached.summary,
        impactText: cached.impactText,
        subjectTags: cached.subjectTags
      });
      continue;
    }

    const summary = await summarizeBill({
      title: liveBill.title,
      chamber: liveBill.chamber,
      statusLabel: liveBill.statusLabel,
      sponsorMemo: liveBill.sponsorMemo
    });

    mergedBills.push({
      ...liveBill,
      summary: summary.summary,
      impactText: summary.impactText,
      subjectTags: summary.subjectTags
    });
  }

  await upsertBills(mergedBills);
  return mergedBills;
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
      sessionYear?: number;
      legislators?: Legislator[];
    };

    const sessionYear = Number(payload.sessionYear);
    const legislators = payload.legislators ?? [];

    if (!sessionYear || !legislators.length) {
      return NextResponse.json({ error: "Session year and legislators are required." }, { status: 400 });
    }

    const result = await Promise.all(
      legislators.map(async (legislator) => ({
        chamber: legislator.chamber,
        legislator,
        bills: await hydrateBills(legislator, sessionYear)
      }))
    );

    return NextResponse.json({
      sessionYear,
      legislators: result
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Bill feed failed." },
      { status: 500 }
    );
  }
}
