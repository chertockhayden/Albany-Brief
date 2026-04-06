"use client";

import { startTransition, useDeferredValue, useMemo, useState, useTransition } from "react";

import { BillFeed } from "@/components/bill-feed";
import { RepresentativeStrip } from "@/components/representative-strip";
import type { BillCardData, RepresentativeResult } from "@/lib/types";

type ResolveResponse = {
  normalizedAddress: string;
  senateDistrict: number;
  assemblyDistrict: number;
  representatives: {
    senate: RepresentativeResult;
    assembly: RepresentativeResult;
  };
  sessionYear: number;
};

type FeedResponse = {
  sessionYear: number;
  legislators: Array<{
    chamber: "SENATE" | "ASSEMBLY";
    legislator: RepresentativeResult["legislator"];
    bills: BillCardData[];
  }>;
};

const SAMPLE_ADDRESSES = [
  "350 5th Ave, New York, NY 10118",
  "1 Centre St, New York, NY 10007",
  "198 State St, Albany, NY 12210"
];

export function AddressSearch() {
  const [address, setAddress] = useState(SAMPLE_ADDRESSES[0]);
  const [lookup, setLookup] = useState<ResolveResponse | null>(null);
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startLookupTransition] = useTransition();
  const deferredAddress = useDeferredValue(address);

  const shortAddressHint = useMemo(() => deferredAddress.trim(), [deferredAddress]);

  async function handleLookup() {
    setError(null);

    startLookupTransition(async () => {
      try {
        const resolveResponse = await fetch("/api/resolve-address", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address })
        });
        const resolveJson = await resolveResponse.json();

        if (!resolveResponse.ok) {
          throw new Error(resolveJson.error ?? "Address lookup failed.");
        }

        setLookup(resolveJson);
        setFeed(null);

        try {
          const feedResponse = await fetch("/api/legislator-feed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              sessionYear: resolveJson.sessionYear,
              legislators: [
                resolveJson.representatives.senate.legislator,
                resolveJson.representatives.assembly.legislator
              ].filter(Boolean)
            })
          });
          const feedJson = await feedResponse.json();

          if (!feedResponse.ok) {
            throw new Error(feedJson.error ?? "Bill feed failed.");
          }

          startTransition(() => {
            setFeed(feedJson);
          });
        } catch (feedError) {
          setError(
            feedError instanceof Error
              ? `${feedError.message} The representative information loaded, but the bill briefing could not be displayed.`
              : "The representative information loaded, but the bill briefing could not be displayed."
          );
        }
      } catch (caughtError) {
        setFeed(null);
        setLookup(null);
        setError(caughtError instanceof Error ? caughtError.message : "Something went wrong.");
      }
    });
  }

  return (
    <div className="workspace">
      <header className="masthead">
        <div>
          <p className="wordmark">Albany Brief</p>
          <p className="masthead-copy">An independent public-policy briefing interface for New York residents</p>
        </div>
        <div className="masthead-badges">
          <span>New York State</span>
          <span>Legislative briefings</span>
          <span>Resident-focused</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="kicker">New York State legislative briefings</p>
          <h1>Demystify Albany. Understand Policy.</h1>
          <p className="lede">
            Albany Brief helps New York residents understand state legislation in clear language, beginning with the
            lawmakers who represent their own address.
          </p>

          <div className="hero-metrics">
            <article>
              <strong>2</strong>
              <span>state legislative districts identified</span>
            </article>
            <article>
              <strong>Clear</strong>
              <span>policy summaries written for the public</span>
            </article>
            <article>
              <strong>NY</strong>
              <span>focused exclusively on Albany and state law</span>
            </article>
          </div>

          <div className="lookup-panel">
            <label className="field-label" htmlFor="address-input">
              Enter a New York address
            </label>
            <div className="lookup-row">
              <input
                id="address-input"
                className="address-input"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="350 5th Ave, New York, NY 10118"
              />
              <button className="cta-button" type="button" onClick={handleLookup} disabled={isPending}>
                {isPending ? "Looking up districts..." : "View my district briefing"}
              </button>
            </div>

            <div className="sample-row">
              {SAMPLE_ADDRESSES.map((sample) => (
                <button key={sample} type="button" className="sample-chip" onClick={() => setAddress(sample)}>
                  {sample}
                </button>
              ))}
            </div>

            <p className="microcopy">
              Enter any New York address to identify your State Senator and Assemblymember and review recent legislation in
              language meant for ordinary residents, with direct paths to contact an office when public email information is available.
            </p>
          </div>
        </div>

        <div className="hero-aside">
          <div className="aside-poster">
            <p className="eyebrow">Why this matters</p>
            <h2 className="aside-title">Public decisions should not require insider fluency.</h2>
            <p className="aside-copy">
              The laws that shape housing, transit, education, and public life are often difficult to follow. This project
              is designed to make those decisions easier to find, read, and act on without requiring professional policy expertise.
            </p>
          </div>

          <div className="fact-rail">
            <article>
              <span className="fact-number">01</span>
              <p>Important decisions about housing, schools, transit, and public safety often move through Albany long before most residents hear about them.</p>
            </article>
            <article>
              <span className="fact-number">02</span>
              <p>Legislative text is often written for institutions and lawyers rather than for the people those laws affect.</p>
            </article>
            <article>
              <span className="fact-number">03</span>
              <p>A strong civic tool should help residents understand both who represents them and what those representatives are putting forward.</p>
            </article>
          </div>

          <div className="address-preview">
            <span className="preview-label">Selected address</span>
            <strong>{shortAddressHint || "Your address preview will appear here."}</strong>
          </div>
        </div>
      </section>

      <section className="government-explainer">
        <div className="section-heading">
          <div>
            <p className="kicker">How New York State government works</p>
            <h2>A quick guide to the two representatives shown above</h2>
          </div>
        </div>

        <div className="explainer-grid">
          <article className="explainer-card">
            <p className="eyebrow">State Senate</p>
            <h3>Your State Senator</h3>
            <p>
              New York State Senators serve in the upper chamber of the state legislature. They introduce bills, vote on
              statewide laws, and help shape the Senate agenda in Albany.
            </p>
          </article>

          <article className="explainer-card">
            <p className="eyebrow">State Assembly</p>
            <h3>Your Assemblymember</h3>
            <p>
              New York Assemblymembers serve in the lower chamber. They also introduce bills, vote on legislation, and
              represent the interests of residents in their district.
            </p>
          </article>

          <article className="explainer-card">
            <p className="eyebrow">Why both matter</p>
            <h3>Most state laws need both chambers</h3>
            <p>
              For a bill to move forward, it usually must pass both the Senate and the Assembly. That is why this briefing
              shows both of your state representatives together.
            </p>
          </article>
        </div>
      </section>

      {error ? <p className="error-banner">{error}</p> : null}

      {lookup ? (
        <RepresentativeStrip
          normalizedAddress={lookup.normalizedAddress}
          senateDistrict={lookup.senateDistrict}
          assemblyDistrict={lookup.assemblyDistrict}
          representatives={lookup.representatives}
        />
      ) : null}

      {feed ? <BillFeed feed={feed} /> : null}
    </div>
  );
}
