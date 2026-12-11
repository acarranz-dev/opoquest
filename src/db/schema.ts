import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const documentKind = pgEnum("document_kind", ["pdf", "docx", "txt", "md"]);
export const documentStatus = pgEnum("document_status", ["ok", "needs_ocr", "error"]);

/** One source file found under the material root. */
export const documents = pgTable(
  "documents",
  {
    id: serial("id").primaryKey(),
    /** Path relative to the material root, e.g. "01_TEMARI/PART_ESPECIFICA/T09/oficial/x.pdf". */
    path: text("path").notNull(),
    kind: documentKind("kind").notNull(),
    sha256: text("sha256").notNull(),
    bytes: integer("bytes").notNull(),
    /** Pages for PDFs; null for other kinds. */
    pages: integer("pages"),
    status: documentStatus("status").notNull(),
    error: text("error"),
    ingestedAt: timestamp("ingested_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("documents_path_idx").on(t.path), index("documents_sha_idx").on(t.sha256)],
);

/** A piece of text from a document, with the page or section it came from (for citations). */
export const chunks = pgTable(
  "chunks",
  {
    id: serial("id").primaryKey(),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    /** 1-based page number (PDF). */
    page: integer("page"),
    /** Heading the text belongs to (DOCX/MD/TXT). */
    section: text("section"),
    ordinal: integer("ordinal").notNull(),
    text: text("text").notNull(),
    charCount: integer("char_count").notNull(),
  },
  (t) => [index("chunks_document_idx").on(t.documentId, t.ordinal)],
);

/** App-wide key/value settings (e.g. the encrypted Claude API key and chosen models). */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const topicStatus = pgEnum("topic_status", ["pending", "proposed", "reviewed"]);

/** Big block of the syllabus: Part general, Part específica, ACTIC, Psicotècnics. */
export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  ordinal: integer("ordinal").notNull(),
});

/** A topic (parentId null) or a subtopic (parentId = its topic). */
export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    parentId: integer("parent_id"),
    /** Stable code for top-level topics, e.g. "PE-T09". Null for subtopics. */
    code: text("code").unique(),
    title: text("title").notNull(),
    summary: text("summary"),
    ordinal: integer("ordinal").notNull(),
    status: topicStatus("status").notNull().default("pending"),
    generatedWith: text("generated_with"),
    generatedAt: timestamp("generated_at", { withTimezone: true }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [index("topics_parent_idx").on(t.parentId), index("topics_subject_idx").on(t.subjectId)],
);

/** Documents a top-level topic is built from. */
export const topicSources = pgTable(
  "topic_sources",
  {
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    documentId: integer("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    /** primary = official guide text used for generation; extra = academy notes, slides… */
    role: text("role").notNull(),
  },
  (t) => [uniqueIndex("topic_sources_pk").on(t.topicId, t.documentId)],
);

/** Atomic, testable idea of a (sub)topic. Exercises will be tagged with these. */
export const concepts = pgTable(
  "concepts",
  {
    id: serial("id").primaryKey(),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    ordinal: integer("ordinal").notNull(),
    sourceChunkIds: integer("source_chunk_ids").array().notNull().default([]),
  },
  (t) => [index("concepts_topic_idx").on(t.topicId)],
);

/** AI review of a study plan: topic order, priorities and advice. */
export type PlanAdvice = {
  overview: string;
  tips: string[];
  topics: { code: string; priority: "alta" | "normal" | "baixa"; reason: string }[];
};

/** The student's study plan (single user for now: the latest row is the active plan). */
export const studyPlans = pgTable("study_plans", {
  id: serial("id").primaryKey(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  examDate: date("exam_date", { mode: "string" }).notNull(),
  hoursPerWeek: integer("hours_per_week").notNull(),
  /** ISO weekdays the student studies (1 = Monday … 7 = Sunday). */
  studyDays: integer("study_days").array().notNull(),
  /** Topic codes in study order (AI order when available, syllabus order otherwise). */
  topicOrder: text("topic_order").array().notNull().default([]),
  advice: jsonb("advice").$type<PlanAdvice>(),
  aiModel: text("ai_model"),
  aiGeneratedAt: timestamp("ai_generated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessionKind = pgEnum("session_kind", ["study", "review", "mock"]);

/** One block of a study day: a topic to study or review, or a mock exam. */
export const planSessions = pgTable(
  "plan_sessions",
  {
    id: serial("id").primaryKey(),
    planId: integer("plan_id")
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    kind: sessionKind("kind").notNull(),
    /** Null for mock exams. */
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    minutes: integer("minutes").notNull(),
    ordinal: integer("ordinal").notNull(),
    done: boolean("done").notNull().default(false),
  },
  (t) => [index("plan_sessions_plan_day_idx").on(t.planId, t.day)],
);

/** Multiple-choice question of a top-level topic, generated by the AI from the topic material. */
export const exercises = pgTable(
  "exercises",
  {
    id: serial("id").primaryKey(),
    /** Top-level topic (the one with a code). */
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    /** Concepts it tests (empty when the topic has no structure yet). */
    conceptIds: integer("concept_ids").array().notNull().default([]),
    question: text("question").notNull(),
    options: text("options").array().notNull(),
    /** Index of the right option in `options`. */
    answer: integer("answer").notNull(),
    explanation: text("explanation").notNull(),
    /** Fragment of the material that justifies the answer (for the citation). */
    sourceChunkId: integer("source_chunk_id").references(() => chunks.id, { onDelete: "set null" }),
    generatedWith: text("generated_with"),
    /** Marked by the student as wrong or ambiguous: never asked again. */
    reported: boolean("reported").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("exercises_topic_idx").on(t.topicId)],
);

/** One answer of the student to an exercise. */
export const attempts = pgTable(
  "attempts",
  {
    id: serial("id").primaryKey(),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    /** Index of the chosen option in `exercises.options`. */
    chosen: integer("chosen").notNull(),
    correct: boolean("correct").notNull(),
    timeMs: integer("time_ms"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attempts_exercise_idx").on(t.exerciseId), index("attempts_topic_idx").on(t.topicId)],
);
