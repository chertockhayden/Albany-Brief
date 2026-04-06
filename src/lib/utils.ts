export function cleanText(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeEmail(value: string | null | undefined) {
  const text = cleanText(value);
  if (!text) {
    return null;
  }

  const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : null;
}

export function toArray<T>(value: T | T[] | null | undefined) {
  if (Array.isArray(value)) {
    return value;
  }
  if (value === null || value === undefined) {
    return [];
  }
  return [value];
}

export function districtFromDivisionId(divisionId: string | null, chamber: "SENATE" | "ASSEMBLY") {
  if (!divisionId) {
    return null;
  }

  const pattern = chamber === "SENATE" ? /sldu:(\d+)/i : /sldl:(\d+)/i;
  const match = divisionId.match(pattern);
  if (!match) {
    return null;
  }
  return Number(match[1]);
}

export function buildMailtoLink(email: string, subject: string, body: string) {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) {
    throw new Error("A valid legislator email address was not available.");
  }

  const query = new URLSearchParams({ subject, body });
  return `mailto:${normalizedEmail}?${query.toString()}`;
}

export function formatDisplayDate(value: string | null) {
  if (!value) {
    return "Recent";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(value));
}
