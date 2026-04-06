import { env } from "@/lib/env";
import { cleanText } from "@/lib/utils";

type SummaryInput = {
  title: string;
  chamber: string;
  statusLabel: string | null;
  sponsorMemo: string | null;
};

type SummaryResult = {
  summary: string;
  impactText: string;
  subjectTags: string[];
};

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
};

function inferFallbackTags(input: SummaryInput) {
  const source = `${input.title} ${cleanText(input.sponsorMemo)}`.toLowerCase();
  const tags: string[] = [];

  if (/(housing|tenant|rent|landlord|zoning|eviction|home)/.test(source)) tags.push("Housing");
  if (/(health|hospital|medicaid|mental health|care|insurance|patient)/.test(source)) tags.push("Health");
  if (/(school|student|teacher|education|college|university|classroom)/.test(source)) tags.push("Education");
  if (/(police|court|crime|criminal|prison|justice|public safety)/.test(source)) tags.push("Public Safety");
  if (/(climate|energy|environment|emissions|water|waste|solar)/.test(source)) tags.push("Environment");
  if (/(tax|budget|funding|finance|grant|appropriation|bond)/.test(source)) tags.push("Budget");
  if (/(labor|worker|wage|union|employment|leave)/.test(source)) tags.push("Labor");
  if (/(transportation|transit|mta|subway|bus|rail|traffic|road)/.test(source)) tags.push("Transit");
  if (/(voting|election|ballot|campaign|ethics|government)/.test(source)) tags.push("Government");

  if (!tags.length) {
    tags.push(input.chamber === "ASSEMBLY" ? "Assembly Bill" : "Senate Bill");
  }

  return tags.slice(0, 3);
}

function inferFallbackImpact(input: SummaryInput) {
  const source = `${input.title} ${cleanText(input.sponsorMemo)}`.toLowerCase();

  if (/(housing|tenant|rent|landlord|zoning|eviction|home)/.test(source)) {
    return "This could change housing costs, tenant protections, or how homes are regulated in New York.";
  }
  if (/(health|hospital|medicaid|mental health|care|insurance|patient)/.test(source)) {
    return "This could affect access to care, insurance rules, or how health services are delivered in New York.";
  }
  if (/(school|student|teacher|education|college|university|classroom)/.test(source)) {
    return "This could shape how schools are funded, how students are supported, or how education rules work across the state.";
  }
  if (/(police|court|crime|criminal|prison|justice|public safety)/.test(source)) {
    return "This could affect policing, courts, sentencing, or broader public safety policy in New York.";
  }
  if (/(climate|energy|environment|emissions|water|waste|solar)/.test(source)) {
    return "This could influence environmental protections, utility rules, or how New York responds to climate and energy issues.";
  }
  if (/(tax|budget|funding|finance|grant|appropriation|bond)/.test(source)) {
    return "This could affect how public money is collected, distributed, or spent in New York.";
  }
  if (/(labor|worker|wage|union|employment|leave)/.test(source)) {
    return "This could change workplace rules, wages, benefits, or protections for workers in New York.";
  }
  if (/(transportation|transit|mta|subway|bus|rail|traffic|road)/.test(source)) {
    return "This could affect how people move around New York, including transit service, roads, or transportation funding.";
  }

  return "This could change how New York law works in practice, whether through public services, costs, or residents' rights.";
}

function parseTags(value: string) {
  return value
    .split(",")
    .map((tag) => cleanText(tag))
    .filter(Boolean)
    .filter((tag, index, array) => array.findIndex((entry) => entry.toLowerCase() === tag.toLowerCase()) === index)
    .slice(0, 4);
}

export async function summarizeBill(input: SummaryInput): Promise<SummaryResult> {
  const memo = cleanText(input.sponsorMemo) || "No sponsor memo was available.";
  const prompt = [
    "You summarize New York State legislation for ordinary residents.",
    "Return exactly three lines.",
    "SUMMARY: a plain-language summary in 2 sentences maximum.",
    "IMPACT: one sentence explaining why a New York resident might care.",
    "TAGS: 2 to 4 short subject tags, separated by commas.",
    "Avoid generic wording. Be specific about the policy area.",
    "",
    `Title: ${input.title}`,
    `Chamber: ${input.chamber}`,
    `Status: ${input.statusLabel ?? "Recent activity"}`,
    `Sponsor memo: ${memo}`
  ].join("\n");

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": env.geminiApiKey
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 220
      }
    })
  });

  if (!response.ok) {
    // Fallback so the app still works when Gemini free-tier limits are unavailable.
    return {
      summary:
        cleanText(input.sponsorMemo) ||
        `${input.title} is a New York ${input.chamber.toLowerCase()} bill currently marked as ${input.statusLabel ?? "active"}.`,
      impactText: inferFallbackImpact(input),
      subjectTags: inferFallbackTags(input)
    };
  }

  const data = (await response.json()) as GeminiResponse;
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("\n") ?? "";
  const summaryLine = text
    .split("\n")
    .find((line) => line.trim().startsWith("SUMMARY:"));
  const impactLine = text
    .split("\n")
    .find((line) => line.trim().startsWith("IMPACT:"));
  const tagsLine = text
    .split("\n")
    .find((line) => line.trim().startsWith("TAGS:"));

  const summary = cleanText(summaryLine?.replace(/^SUMMARY:\s*/i, "") ?? text);
  const impactText = cleanText(impactLine?.replace(/^IMPACT:\s*/i, "")) || inferFallbackImpact(input);
  const subjectTags = parseTags(tagsLine?.replace(/^TAGS:\s*/i, "") ?? "");

  return {
    summary,
    impactText,
    subjectTags: subjectTags.length ? subjectTags : inferFallbackTags(input)
  };
}
