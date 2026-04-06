import { NextResponse } from "next/server";

import { buildMailtoLink, normalizeEmail } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const { legislatorName, legislatorEmail, billTitle } = (await request.json()) as {
      legislatorName?: string;
      legislatorEmail?: string;
      billTitle?: string;
    };

    const normalizedEmail = normalizeEmail(legislatorEmail);

    if (!legislatorName || !normalizedEmail || !billTitle) {
      return NextResponse.json({ error: "Missing contact fields." }, { status: 400 });
    }

    const subject = `Constituent question about ${billTitle}`;
    const body = [
      `Dear ${legislatorName},`,
      "",
      `I live in New York and I am following ${billTitle}. I would like to better understand your position on this bill and how it could affect residents in your district.`,
      "",
      "Could your office share any current guidance, public statements, or upcoming hearings related to it?",
      "",
      "Thank you for your time and public service.",
      "",
      "Sincerely,",
      "[Your name]",
      "[Your address]"
    ].join("\n");

    return NextResponse.json({
      subject,
      body,
      mailto: buildMailtoLink(normalizedEmail, subject, body)
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not build draft." },
      { status: 500 }
    );
  }
}
