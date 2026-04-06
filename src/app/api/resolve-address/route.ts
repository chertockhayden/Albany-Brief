import { NextResponse } from "next/server";

import { env, getSessionYear } from "@/lib/env";
import { lookupAddress } from "@/lib/google-civic";
import { fetchAllLegislators } from "@/lib/open-legislation";
import { getDistrictLookup, getLegislatorsForSession, upsertDistrictLookup, upsertLegislators } from "@/lib/repository";
import { hashAddress } from "@/lib/server-utils";
import type { Legislator } from "@/lib/types";

function matchRepresentative(legislators: Legislator[], chamber: "SENATE" | "ASSEMBLY", districtCode: number) {
  return legislators.find((legislator) => legislator.chamber === chamber && legislator.districtCode === districtCode) ?? null;
}

async function ensureSessionLegislators(sessionYear: number) {
  let legislators = await getLegislatorsForSession(sessionYear);
  if (legislators.length) {
    return legislators;
  }

  legislators = await fetchAllLegislators(sessionYear);
  await upsertLegislators(legislators);
  return legislators;
}

export async function POST(request: Request) {
  try {
    void env.googleCivicApiKey;

    const { address } = (await request.json()) as { address?: string };
    if (!address?.trim()) {
      return NextResponse.json({ error: "Address is required." }, { status: 400 });
    }

    const addressHash = hashAddress(address);
    const sessionYear = getSessionYear();
    const cached = await getDistrictLookup(addressHash);

    const lookup = cached
      ? {
          normalizedAddress: String(cached.normalized_address),
          senateDistrict: Number(cached.senate_district),
          assemblyDistrict: Number(cached.assembly_district),
          senateDivision: (cached.senate_division as string | null) ?? null,
          assemblyDivision: (cached.assembly_division as string | null) ?? null,
          civicPayload: (cached.civic_payload as Record<string, unknown>) ?? {}
        }
      : await lookupAddress(address);

    if (!cached) {
      await upsertDistrictLookup(addressHash, address, lookup);
    }

    const legislators = await ensureSessionLegislators(sessionYear);
    const senateLegislator = matchRepresentative(legislators, "SENATE", lookup.senateDistrict);
    const assemblyLegislator = matchRepresentative(legislators, "ASSEMBLY", lookup.assemblyDistrict);

    return NextResponse.json({
      normalizedAddress: lookup.normalizedAddress,
      senateDistrict: lookup.senateDistrict,
      assemblyDistrict: lookup.assemblyDistrict,
      representatives: {
        senate: {
          chamber: "SENATE",
          districtCode: lookup.senateDistrict,
          divisionId: lookup.senateDivision,
          officialName: senateLegislator?.fullName ?? null,
          phones: senateLegislator?.officePhone ? [senateLegislator.officePhone] : [],
          urls: senateLegislator?.website ? [senateLegislator.website] : [],
          emails: senateLegislator?.email ? [senateLegislator.email] : [],
          legislator: senateLegislator
        },
        assembly: {
          chamber: "ASSEMBLY",
          districtCode: lookup.assemblyDistrict,
          divisionId: lookup.assemblyDivision,
          officialName: assemblyLegislator?.fullName ?? null,
          phones: assemblyLegislator?.officePhone ? [assemblyLegislator.officePhone] : [],
          urls: assemblyLegislator?.website ? [assemblyLegislator.website] : [],
          emails: assemblyLegislator?.email ? [assemblyLegislator.email] : [],
          legislator: assemblyLegislator
        }
      },
      sessionYear
    });
  } catch (error) {
    console.error("resolve-address failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Address lookup failed." },
      { status: 500 }
    );
  }
}
