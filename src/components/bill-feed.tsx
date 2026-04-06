"use client";

import { useState } from "react";

import { formatDisplayDate, normalizeEmail } from "@/lib/utils";

type FeedData = {
  sessionYear: number;
  legislators: Array<{
    chamber: "SENATE" | "ASSEMBLY";
    legislator: {
      fullName: string;
      memberId: number;
      email: string | null;
    } | null;
    bills: Array<{
      sessionYear: number;
      printNo: string;
      title: string;
      chamber: "SENATE" | "ASSEMBLY";
      statusLabel: string | null;
      statusDate: string | null;
      summary: string | null;
      impactText: string | null;
      sponsorMemo: string | null;
      subjectTags: string[];
    }>;
  }>;
};

async function requestContactDraft(legislatorName: string, legislatorEmail: string, billTitle: string) {
  const response = await fetch("/api/contact-rep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ legislatorName, legislatorEmail, billTitle })
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error ?? "Could not create contact draft.");
  }

  return data as {
    subject: string;
    body: string;
    mailto: string;
  };
}

function plainSpeechSummary(summary: string | null, title: string) {
  const text = String(summary ?? "").trim();
  if (!text) {
    return `This bill would ${title.charAt(0).toLowerCase()}${title.slice(1)}.`;
  }

  return text
    .replace(/^Relates to\s+/i, "This bill deals with ")
    .replace(/^Authorizes\s+/i, "This bill would allow ")
    .replace(/^Provides that\s+/i, "This bill says that ")
    .replace(/^Prohibits\s+/i, "This bill would stop ")
    .replace(/^Requires\s+/i, "This bill would require ")
    .replace(/^Establishes\s+/i, "This bill would create ")
    .replace(/^Creates\s+/i, "This bill would create ")
    .replace(/^Specifies that\s+/i, "This bill says that ")
    .replace(/^Allows\s+/i, "This bill would allow ")
    .replace(/\bthereof\b/gi, "of it")
    .replace(/\bpursuant to\b/gi, "under")
    .replace(/\bmunicipality\b/gi, "local government")
    .replace(/\butility corporation\b/gi, "utility company");
}

function plainSpeechImpact(impactText: string | null, summary: string | null) {
  const normalizedImpact = String(impactText ?? "").trim();
  const lowerImpact = normalizedImpact.toLowerCase();

  if (
    normalizedImpact &&
    !lowerImpact.startsWith("this could matter to new york residents") &&
    !lowerImpact.startsWith("this could affect how new york residents")
  ) {
    return impactText;
  }

  const text = String(summary ?? "").toLowerCase();
  if (text.includes("housing") || text.includes("rent")) {
    return "This could affect housing costs, tenant protections, or how homes are managed in New York.";
  }
  if (text.includes("health") || text.includes("care") || text.includes("hospital")) {
    return "This could affect access to health care, medical privacy, or how treatment is regulated in New York.";
  }
  if (text.includes("school") || text.includes("education")) {
    return "This could affect schools, students, or education policy in New York.";
  }
  if (text.includes("police") || text.includes("criminal") || text.includes("court")) {
    return "This could affect policing, courts, public safety, or criminal justice policy in New York.";
  }

  return "This bill could change how state policy is applied in everyday life, from rules and costs to public services.";
}

function inferTagsFromBill(bill: FeedData["legislators"][number]["bills"][number]) {
  const source = `${bill.title} ${bill.summary ?? ""} ${bill.sponsorMemo ?? ""}`.toLowerCase();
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

  return tags.slice(0, 3);
}

export function BillFeed({ feed }: { feed: FeedData }) {
  const [contactState, setContactState] = useState<{
    subject: string;
    body: string;
    mailto: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleContact(legislatorName: string, legislatorEmail: string, billTitle: string, mode: "preview" | "send") {
    try {
      const draft = await requestContactDraft(legislatorName, legislatorEmail, billTitle);
      setError(null);
      setContactState(draft);
      if (mode === "send") {
        window.location.href = draft.mailto;
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Could not create draft.");
    }
  }

  return (
    <section className="feed-section">
      <div className="section-heading">
        <div>
          <p className="kicker">Recent legislation</p>
          <h2>Recent bills in the {feed.sessionYear} New York session, explained clearly</h2>
          <p className="feed-intro">
            A district-level reading of current legislation, designed to make policy legible to the people it governs.
          </p>
        </div>
      </div>

      {error ? <p className="error-banner">{error}</p> : null}

      <div className="feed-grid">
        {feed.legislators.map((entry) => {
          const validEmail = normalizeEmail(entry.legislator?.email ?? "");

          return (
          <article className="feed-column" key={`${entry.chamber}-${entry.legislator?.memberId ?? entry.chamber}`}>
            <div className="column-header">
              <p className="eyebrow">{entry.chamber === "SENATE" ? "Senate" : "Assembly"}</p>
              <h3>{entry.legislator?.fullName ?? "Current member"}</h3>
              <p className="column-subcopy">
                Bills associated with this office, presented in a format that is easier to scan and understand.
              </p>
            </div>

            <div className="bill-stack">
              {entry.bills.map((bill) => (
                (() => {
                  const tags = bill.subjectTags.length ? bill.subjectTags : inferTagsFromBill(bill);

                  return (
                <article className="bill-card" key={bill.printNo}>
                  <div className="bill-frame">
                    <div className="bill-topline">
                      <span className="print-badge">{bill.printNo}</span>
                      <span className="status-chip">{formatDisplayDate(bill.statusDate)}</span>
                    </div>
                    <div className="bill-kicker-row">
                      <span className="bill-chamber-label">{bill.chamber === "SENATE" ? "State Senate" : "State Assembly"}</span>
                      <span className="bill-status-line">{bill.statusLabel ?? "Recent legislative activity"}</span>
                    </div>
                  </div>
                  <h4>{bill.title}</h4>
                  <p className="summary-copy">{plainSpeechSummary(bill.summary ?? bill.sponsorMemo, bill.title)}</p>
                  <p className="impact-copy">{plainSpeechImpact(bill.impactText, bill.summary ?? bill.sponsorMemo)}</p>
                  <div className="tag-row">
                    {tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                  <div className="bill-actions">
                    <span className="status-note">Public action</span>
                    {validEmail ? (
                      <div className="bill-action-group">
                        <button
                          type="button"
                          className="bill-email-button"
                          onClick={() => handleContact(entry.legislator!.fullName, validEmail, bill.title, "send")}
                        >
                          Email about this bill
                        </button>
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => handleContact(entry.legislator!.fullName, validEmail, bill.title, "preview")}
                        >
                          Review draft
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div className="bill-accent" />
                </article>
                  );
                })()
              ))}
            </div>
          </article>
          );
        })}
      </div>

      {contactState ? (
        <article className="contact-draft">
          <div className="section-heading">
            <div>
              <p className="kicker">Contact office</p>
              <h3>Prepared message</h3>
            </div>
            <a className="cta-button secondary" href={contactState.mailto}>
              Open in Mail
            </a>
          </div>
          <p>
            <strong>Subject:</strong> {contactState.subject}
          </p>
          <pre>{contactState.body}</pre>
        </article>
      ) : null}
    </section>
  );
}
