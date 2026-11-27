export type Circle = "Inner" | "Peripheral" | "New";
export type Kind = "Talk" | "Meetup" | "Message" | "Event" | "Favor" | "Conflict" | "Other";
export type Verdict = "nurture" | "keep" | "watch" | "protect" | "unknown";
export type Trend = "improving" | "declining" | "steady" | "unknown";

export interface ProfileScore {
  count: number;
  their: number;
  mine: number;
  energy: number;
  goodForMe: number | null;
  karma: number | null;
  balance: number;
  trend: Trend;
  verdict: Verdict;
  confidence: "none" | "low" | "medium" | "high";
  lastAt: string | null;
  daysSinceLast: number | null;
}

export interface PersonView {
  id: string;
  name: string;
  nickname: string | null;
  relation: string | null;
  circle: Circle;
  howWeMet: string | null;
  notes: string | null;
  cadenceDays: number | null;
  cadenceEffective: number;
  archived: boolean;
  createdAt: string;
  score: ProfileScore;
}

export interface InteractionView {
  id: string;
  personId: string;
  occurredAt: string;
  kind: Kind;
  theirTreatment: number;
  myTreatment: number;
  energy: number;
  note: string | null;
}

export interface PersonDetail {
  person: PersonView;
  interactions: InteractionView[];
}

export interface InsightItem {
  id: string;
  name: string;
  circle: Circle;
  verdict: Verdict;
  goodForMe: number | null;
  karma: number | null;
  daysSinceLast: number | null;
  cadenceDays: number;
  overdueDays: number | null;
  trend: Trend;
}

export interface Insights {
  nurture: InsightItem[];
  reconnect: InsightItem[];
  protect: InsightItem[];
  timeSplit: Record<Verdict, number>;
  timeSplitTotal: number;
  windowDays: number;
}

export interface PersonInput {
  name: string;
  nickname: string | null;
  relation: string | null;
  circle: Circle;
  howWeMet: string | null;
  notes: string | null;
  cadenceDays: number | null;
  archived?: boolean;
}

export interface InteractionInput {
  occurredAt: string;
  kind: Kind;
  theirTreatment: number;
  myTreatment: number;
  energy: number;
  note: string | null;
}
