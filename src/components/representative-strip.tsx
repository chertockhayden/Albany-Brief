import type { RepresentativeResult } from "@/lib/types";
import { normalizeEmail } from "@/lib/utils";

type Props = {
  normalizedAddress: string;
  senateDistrict: number;
  assemblyDistrict: number;
  representatives: {
    senate: RepresentativeResult;
    assembly: RepresentativeResult;
  };
};

function OfficeCard({
  title,
  representative
}: {
  title: string;
  representative: RepresentativeResult;
}) {
  const legislator = representative.legislator;
  const fallbackEmail = normalizeEmail(representative.emails[0] ?? legislator?.email ?? "");
  const fallbackPhone = representative.phones[0] ?? legislator?.officePhone ?? "";

  return (
    <article className="office-card">
      <p className="eyebrow">{title}</p>
      <h3>{legislator?.fullName ?? representative.officialName ?? "District resolved"}</h3>
      <p className="office-meta">
        District {representative.districtCode}
        {legislator?.party ? ` • ${legislator.party}` : ""}
      </p>
      <div className="contact-stack">
        <span>{fallbackEmail || "Email not provided"}</span>
        <span>{fallbackPhone || "Phone not provided"}</span>
      </div>
      {fallbackEmail ? (
        <a className="office-link" href={`mailto:${encodeURIComponent(fallbackEmail).replace(/%40/g, "@")}`}>
          Email this office
        </a>
      ) : null}
      <div className="office-glow" />
    </article>
  );
}

export function RepresentativeStrip({ normalizedAddress, senateDistrict, assemblyDistrict, representatives }: Props) {
  return (
    <section className="strip-section">
      <div className="section-heading">
        <div>
          <p className="kicker">Your representation</p>
          <h2>{normalizedAddress}</h2>
          <p className="section-intro">
            This address falls within one State Senate district and one State Assembly district. Those offices shape the
            legislative agenda that follows below.
          </p>
        </div>
        <p className="district-badge">
          Senate {senateDistrict} / Assembly {assemblyDistrict}
        </p>
      </div>

      <div className="office-grid">
        <OfficeCard title="New York State Senator" representative={representatives.senate} />
        <OfficeCard title="New York Assemblymember" representative={representatives.assembly} />
      </div>
    </section>
  );
}
