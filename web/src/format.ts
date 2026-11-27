import type { Circle, Kind, ProfileScore, Trend, Verdict } from "./types";

export const VERDICT_ORDER: Verdict[] = ["nurture", "keep", "watch", "protect", "unknown"];

export const VERDICTS: Record<Verdict, { label: string; color: string; blurb: string }> = {
  nurture: {
    label: "Nurture",
    color: "var(--v-nurture)",
    blurb: "They treat you well, you feel better afterwards, and it goes both ways. Put time here.",
  },
  keep: {
    label: "Keep steady",
    color: "var(--v-keep)",
    blurb: "Healthy enough. Keep the rhythm you have.",
  },
  watch: {
    label: "Watch",
    color: "var(--v-watch)",
    blurb: "This leans negative. Notice the pattern before you invest more.",
  },
  protect: {
    label: "Step back",
    color: "var(--v-protect)",
    blurb: "This costs you more than it gives. Limit your time and expectations.",
  },
  unknown: {
    label: "Not enough data",
    color: "var(--v-unknown)",
    blurb: "Log at least 3 interactions to get a verdict.",
  },
};

export const CIRCLES: Record<Circle, { label: string; hint: string }> = {
  Inner: { label: "Inner circle", hint: "Your personal life: the people closest to you" },
  Peripheral: { label: "Peripheral", hint: "Friends, colleagues, family you see now and then" },
  New: { label: "New", hint: "People you've recently met" },
};
export const CIRCLE_ORDER: Circle[] = ["Inner", "Peripheral", "New"];

export const KINDS: Kind[] = ["Talk", "Meetup", "Message", "Event", "Favor", "Conflict", "Other"];

export const THEIR_LABELS = ["Badly", "Poorly", "Neutral", "Well", "Very well"];
export const MINE_LABELS = ["Badly", "Poorly", "Neutral", "Well", "Very well"];
export const ENERGY_LABELS = ["Drained", "Tired", "Neutral", "Good", "Energised"];

export const TREND_TEXT: Record<Trend, string> = {
  improving: "Getting better lately",
  declining: "Getting worse lately",
  steady: "Steady lately",
  unknown: "Not enough recent entries to see a trend",
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]![0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]![0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

export function lastContactText(s: ProfileScore): string {
  if (s.daysSinceLast === null) return "No entries yet";
  if (s.daysSinceLast === 0) return "Today";
  if (s.daysSinceLast === 1) return "Yesterday";
  if (s.daysSinceLast < 60) return `${s.daysSinceLast} days ago`;
  const months = Math.round(s.daysSinceLast / 30);
  return months < 24 ? `${months} months ago` : `${Math.round(months / 12)} years ago`;
}

export function balanceText(balance: number, count: number): string {
  if (count === 0) return "No entries yet";
  if (balance >= 0.75) return "You give more than you get";
  if (balance <= -0.75) return "They give more than you do";
  return "Fairly even";
}

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));

/** yyyy-mm-dd in the user's local time, for <input type="date">. */
export function toDateInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A date picked in the form becomes noon that day, or "now" if it's today. */
export function dateInputToIso(value: string): string {
  const today = toDateInput(new Date());
  if (value === today) return new Date().toISOString();
  return new Date(`${value}T12:00:00`).toISOString();
}

export function pct(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}
