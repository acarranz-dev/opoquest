import {
  index,
  integer,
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
