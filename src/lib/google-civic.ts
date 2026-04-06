import { env } from "@/lib/env";
import type { RepresentativeResult } from "@/lib/types";
import { districtFromDivisionId } from "@/lib/utils";

type CivicResponse = {
  normalizedInput?: {
    line1?: string;
    city?: string;
    state?: string;
    zip?: string;
  };
  divisions?: Record<string, { name?: string }>;
};

function normalizeAddress(response: CivicResponse) {
  const normalized = response.normalizedInput;
  if (!normalized) {
    return "";
  }
  return [normalized.line1, normalized.city, normalized.state, normalized.zip].filter(Boolean).join(", ");
}

function findDivisionId(response: CivicResponse, chamber: "SENATE" | "ASSEMBLY") {
  const divisionIds = Object.keys(response.divisions ?? {});
  const matcher = chamber === "SENATE" ? /\/sldu:\d+$/i : /\/sldl:\d+$/i;
  return divisionIds.find((divisionId) => matcher.test(divisionId)) ?? null;
}

export async function lookupAddress(address: string) {
  const url = new URL("https://civicinfo.googleapis.com/civicinfo/v2/divisionsByAddress");
  url.searchParams.set("key", env.googleCivicApiKey);
  url.searchParams.set("address", address);

  const response = await fetch(url, { next: { revalidate: 0 } });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Google Civic lookup failed: ${response.status} ${body}`);
  }

  const data = (await response.json()) as CivicResponse;
  const senateDivision = findDivisionId(data, "SENATE");
  const assemblyDivision = findDivisionId(data, "ASSEMBLY");
  const senateDistrict = districtFromDivisionId(senateDivision, "SENATE");
  const assemblyDistrict = districtFromDivisionId(assemblyDivision, "ASSEMBLY");

  if (!senateDistrict || !assemblyDistrict) {
    throw new Error("Could not resolve both New York State legislative districts from that address.");
  }

  return {
    normalizedAddress: normalizeAddress(data) || address.trim(),
    senateDistrict,
    assemblyDistrict,
    senateDivision,
    assemblyDivision,
    civicPayload: data,
    representatives: {
      senate: {
        chamber: "SENATE",
        districtCode: senateDistrict,
        divisionId: senateDivision,
        legislator: null,
        officialName: null,
        phones: [],
        urls: [],
        emails: []
      } satisfies RepresentativeResult,
      assembly: {
        chamber: "ASSEMBLY",
        districtCode: assemblyDistrict,
        divisionId: assemblyDivision,
        legislator: null,
        officialName: null,
        phones: [],
        urls: [],
        emails: []
      } satisfies RepresentativeResult
    }
  };
}
