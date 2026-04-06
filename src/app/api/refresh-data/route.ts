import { NextResponse } from "next/server";

import { env, getSessionYear } from "@/lib/env";
import { fetchAllLegislators } from "@/lib/open-legislation";
import { upsertLegislators } from "@/lib/repository";

export async function POST(request: Request) {
  try {
    const providedSecret = request.headers.get("x-refresh-secret");
    if (!env.refreshSecret || providedSecret !== env.refreshSecret) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const sessionYear = getSessionYear();
    const legislators = await fetchAllLegislators(sessionYear);
    await upsertLegislators(legislators);

    return NextResponse.json({
      ok: true,
      sessionYear,
      count: legislators.length
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Refresh failed." },
      { status: 500 }
    );
  }
}
