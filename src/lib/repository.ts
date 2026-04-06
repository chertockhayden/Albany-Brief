import { createSupabaseAdmin } from "@/lib/supabase";
import type { BillSummaryRecord, DistrictLookup, Legislator } from "@/lib/types";

function admin() {
  return createSupabaseAdmin();
}

export async function getDistrictLookup(addressHash: string) {
  const { data, error } = await admin()
    .from("district_lookups")
    .select("*")
    .eq("address_hash", addressHash)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data;
}

export async function upsertDistrictLookup(addressHash: string, rawAddress: string, lookup: DistrictLookup) {
  const { error } = await admin().from("district_lookups").upsert({
    address_hash: addressHash,
    raw_address: rawAddress,
    normalized_address: lookup.normalizedAddress,
    senate_district: lookup.senateDistrict,
    assembly_district: lookup.assemblyDistrict,
    senate_division: lookup.senateDivision,
    assembly_division: lookup.assemblyDivision,
    civic_payload: lookup.civicPayload
  });

  if (error) {
    throw error;
  }
}

export async function getLegislatorsForSession(sessionYear: number) {
  const { data, error } = await admin()
    .from("legislators")
    .select("*")
    .eq("session_year", sessionYear);

  if (error) {
    throw error;
  }

  return (data ?? []).map(normalizeLegislatorRow);
}

export async function upsertLegislators(legislators: Legislator[]) {
  if (!legislators.length) {
    return;
  }

  const sessionYears = [...new Set(legislators.map((item) => item.sessionYear))];
  const { error: deleteError } = await admin().from("legislators").delete().in("session_year", sessionYears);

  if (deleteError) {
    throw deleteError;
  }

  const { error } = await admin().from("legislators").insert(
    legislators.map((item) => ({
      session_year: item.sessionYear,
      chamber: item.chamber,
      member_id: item.memberId,
      district_code: item.districtCode,
      full_name: item.fullName,
      short_name: item.shortName,
      party: item.party,
      email: item.email,
      image_url: item.imageUrl,
      office_phone: item.officePhone,
      website: item.website,
      payload: item.payload
    }))
  );

  if (error) {
    throw error;
  }
}

export async function getBillCache(sessionYear: number, printNos: string[]) {
  if (!printNos.length) {
    return [];
  }

  const { data, error } = await admin()
    .from("bill_cache")
    .select("*")
    .eq("session_year", sessionYear)
    .in("print_no", printNos);

  if (error) {
    throw error;
  }

  return (data ?? []).map(normalizeBillRow);
}

export async function upsertBills(records: BillSummaryRecord[]) {
  if (!records.length) {
    return;
  }

  const { error } = await admin().from("bill_cache").upsert(
    records.map((item) => ({
      session_year: item.sessionYear,
      print_no: item.printNo,
      base_print_no: item.basePrintNo,
      chamber: item.chamber,
      member_id: item.memberId,
      title: item.title,
      status_label: item.statusLabel,
      status_date: item.statusDate,
      sponsor_memo: item.sponsorMemo,
      summary: item.summary,
      impact_text: item.impactText,
      subject_tags: item.subjectTags,
      source_payload: item.sourcePayload
    })),
    { onConflict: "session_year,print_no" }
  );

  if (error) {
    throw error;
  }
}

function normalizeLegislatorRow(row: Record<string, unknown>): Legislator {
  return {
    sessionYear: Number(row.session_year),
    chamber: row.chamber as Legislator["chamber"],
    memberId: Number(row.member_id),
    districtCode: Number(row.district_code),
    fullName: String(row.full_name),
    shortName: (row.short_name as string | null) ?? null,
    party: (row.party as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    imageUrl: (row.image_url as string | null) ?? null,
    officePhone: (row.office_phone as string | null) ?? null,
    website: (row.website as string | null) ?? null,
    payload: (row.payload as Record<string, unknown>) ?? {}
  };
}

function normalizeBillRow(row: Record<string, unknown>): BillSummaryRecord {
  return {
    sessionYear: Number(row.session_year),
    printNo: String(row.print_no),
    basePrintNo: String(row.base_print_no),
    chamber: row.chamber as BillSummaryRecord["chamber"],
    memberId: row.member_id ? Number(row.member_id) : null,
    title: String(row.title),
    statusLabel: (row.status_label as string | null) ?? null,
    statusDate: (row.status_date as string | null) ?? null,
    sponsorMemo: (row.sponsor_memo as string | null) ?? null,
    summary: (row.summary as string | null) ?? null,
    impactText: (row.impact_text as string | null) ?? null,
    subjectTags: (row.subject_tags as string[]) ?? [],
    sourcePayload: (row.source_payload as Record<string, unknown>) ?? {}
  };
}
