export type Chamber = "SENATE" | "ASSEMBLY";

export type Legislator = {
  sessionYear: number;
  chamber: Chamber;
  memberId: number;
  districtCode: number;
  fullName: string;
  shortName: string | null;
  party: string | null;
  email: string | null;
  imageUrl: string | null;
  officePhone: string | null;
  website: string | null;
  payload: Record<string, unknown>;
};

export type DistrictLookup = {
  normalizedAddress: string;
  senateDistrict: number;
  assemblyDistrict: number;
  senateDivision: string | null;
  assemblyDivision: string | null;
  civicPayload: Record<string, unknown>;
};

export type BillSummaryRecord = {
  sessionYear: number;
  printNo: string;
  basePrintNo: string;
  chamber: Chamber;
  memberId: number | null;
  title: string;
  statusLabel: string | null;
  statusDate: string | null;
  sponsorMemo: string | null;
  summary: string | null;
  impactText: string | null;
  subjectTags: string[];
  sourcePayload: Record<string, unknown>;
};

export type RepresentativeResult = {
  chamber: Chamber;
  districtCode: number;
  divisionId: string | null;
  legislator: Legislator | null;
  officialName: string | null;
  phones: string[];
  urls: string[];
  emails: string[];
};

export type BillCardData = {
  sessionYear: number;
  printNo: string;
  title: string;
  chamber: Chamber;
  statusLabel: string | null;
  statusDate: string | null;
  summary: string | null;
  impactText: string | null;
  sponsorMemo: string | null;
  subjectTags: string[];
};
