/**
 * Rule-based scheduler (no AI, no cost): spreads topics over the study days left
 * until the exam, keeping the last stretch for review and mock exams.
 * Dates are plain "YYYY-MM-DD" strings in the student's calendar.
 */

export type ScheduleTopic = { id: number; code: string; weight: number };

export type ScheduledSession = {
  day: string;
  kind: "study" | "review" | "mock";
  topicId: number | null;
  minutes: number;
};

export type ScheduleInput = {
  /** First day that may be scheduled (inclusive). */
  from: string;
  /** Exam day (exclusive: nothing is scheduled on it). */
  examDate: string;
  /** ISO weekdays, 1 = Monday … 7 = Sunday. */
  studyDays: number[];
  hoursPerWeek: number;
  /** In study order. */
  topics: ScheduleTopic[];
};

export type Schedule = {
  sessions: ScheduledSession[];
  studyDayCount: number;
  reviewDayCount: number;
  minutesPerDay: number;
  warnings: string[];
};

/** Share of the remaining study days kept for review and mock exams at the end. */
const REVIEW_SHARE = 0.2;
/** A mock exam every N review days (the last review day is always one). */
const MOCK_EVERY = 6;

export function buildSchedule(input: ScheduleInput): Schedule {
  const days = studyDates(input.from, input.examDate, input.studyDays);
  const minutesPerDay = Math.round((input.hoursPerWeek * 60) / Math.max(1, input.studyDays.length));
  const warnings: string[] = [];

  if (!days.length || !input.topics.length) {
    if (!days.length) warnings.push("No queda cap dia d'estudi abans de l'examen.");
    return { sessions: [], studyDayCount: 0, reviewDayCount: 0, minutesPerDay, warnings };
  }

  const reviewCount = days.length >= 5 ? Math.max(1, Math.round(days.length * REVIEW_SHARE)) : 0;
  const studyList = days.slice(0, days.length - reviewCount);
  const reviewList = days.slice(days.length - reviewCount);

  const sessions = [...fillStudy(studyList, minutesPerDay, input.topics), ...fillReview(reviewList, minutesPerDay, input.topics)];

  const perTopic = (studyList.length * minutesPerDay) / input.topics.length;
  if (perTopic < 60) {
    warnings.push(
      `Amb aquest temps toca menys d'1 hora per tema (${Math.round(perTopic)} min de mitjana). Pots afegir hores o dies.`,
    );
  }
  return { sessions, studyDayCount: studyList.length, reviewDayCount: reviewList.length, minutesPerDay, warnings };
}

/** Each topic gets study time proportional to its weight, filled day by day in order. */
function fillStudy(days: string[], perDay: number, topics: ScheduleTopic[]): ScheduledSession[] {
  if (!days.length) return [];
  const total = topics.reduce((s, t) => s + t.weight, 0) || 1;
  const budget = days.length * perDay;
  const queue = topics.map((t) => ({ id: t.id, left: (t.weight / total) * budget }));
  const out: ScheduledSession[] = [];

  let q = 0;
  for (const day of days) {
    let capacity = perDay;
    while (capacity > 0.5 && q < queue.length) {
      const item = queue[q];
      const take = Math.min(capacity, item.left);
      out.push({ day, kind: "study", topicId: item.id, minutes: take });
      capacity -= take;
      item.left -= take;
      // Leftovers under 10 minutes are folded into the session just added.
      if (item.left < 10) {
        out[out.length - 1].minutes += item.left;
        capacity -= item.left;
        q++;
      }
    }
  }
  return mergeAndRound(out);
}

/** Review days cycle through every topic; some days are full mock exams. */
function fillReview(days: string[], perDay: number, topics: ScheduleTopic[]): ScheduledSession[] {
  if (!days.length) return [];
  const isMock = (i: number) => (days.length - 1 - i) % MOCK_EVERY === 0;
  const reviewDays = days.filter((_, i) => !isMock(i));
  const perReviewDay = reviewDays.length ? Math.ceil(topics.length / reviewDays.length) : 0;
  const out: ScheduledSession[] = [];

  let t = 0;
  days.forEach((day, i) => {
    if (isMock(i)) {
      out.push({ day, kind: "mock", topicId: null, minutes: perDay });
      return;
    }
    // At least 15 minutes per topic, so short days review fewer topics instead of overflowing.
    const n = Math.max(1, Math.min(perReviewDay, topics.length, Math.floor(perDay / 15)));
    const each = Math.floor(perDay / n / 5) * 5 || perDay;
    for (let k = 0; k < n; k++) {
      out.push({ day, kind: "review", topicId: topics[t % topics.length].id, minutes: each });
      t++;
    }
  });
  return mergeAndRound(out);
}

/** Joins consecutive blocks of the same topic on the same day and rounds to 5 minutes. */
function mergeAndRound(list: ScheduledSession[]): ScheduledSession[] {
  const merged: ScheduledSession[] = [];
  for (const s of list) {
    const last = merged[merged.length - 1];
    if (last && last.day === s.day && last.topicId === s.topicId && last.kind === s.kind) last.minutes += s.minutes;
    else merged.push({ ...s });
  }
  return merged.map((s) => ({ ...s, minutes: Math.max(5, Math.round(s.minutes / 5) * 5) }));
}

/** Dates from `from` (inclusive) to `until` (exclusive) that fall on the given ISO weekdays. */
export function studyDates(from: string, until: string, weekdays: number[]): string[] {
  const out: string[] = [];
  const end = toUtc(until);
  for (let d = toUtc(from); d < end; d += 86_400_000) {
    const wd = new Date(d).getUTCDay() || 7;
    if (weekdays.includes(wd)) out.push(new Date(d).toISOString().slice(0, 10));
  }
  return out;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

function toUtc(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Today in Catalonia, as "YYYY-MM-DD". */
export function todayInCatalonia(): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}
