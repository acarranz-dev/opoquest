import { readFile } from "node:fs/promises";
import path from "node:path";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

export type Kind = "pdf" | "docx" | "txt" | "md";

export type ExtractedChunk = {
  page: number | null;
  section: string | null;
  text: string;
};

export type Extraction = {
  pages: number | null;
  chunks: ExtractedChunk[];
  /** True when a PDF has (almost) no extractable text: probably a scan. */
  needsOcr: boolean;
};

/** Longest chunk we store; longer pages/sections are split on paragraph boundaries. */
const MAX_CHUNK_CHARS = 4000;
/** Average characters per page below which a PDF is considered a scan. */
const OCR_THRESHOLD_CHARS_PER_PAGE = 40;

const KINDS: Record<string, Kind> = {
  ".pdf": "pdf",
  ".docx": "docx",
  ".txt": "txt",
  ".md": "md",
  ".markdown": "md",
};

export function kindOf(file: string): Kind | null {
  return KINDS[path.extname(file).toLowerCase()] ?? null;
}

function clean(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function split(text: string): string[] {
  if (text.length <= MAX_CHUNK_CHARS) return [text];
  const parts: string[] = [];
  let current = "";
  for (const para of text.split(/\n\s*\n|\n/)) {
    if (current && current.length + para.length + 1 > MAX_CHUNK_CHARS) {
      parts.push(current);
      current = "";
    }
    // a single huge paragraph is hard-cut
    for (let i = 0; i < para.length; i += MAX_CHUNK_CHARS) {
      const piece = para.slice(i, i + MAX_CHUNK_CHARS);
      current = current ? `${current}\n${piece}` : piece;
      if (current.length >= MAX_CHUNK_CHARS) {
        parts.push(current);
        current = "";
      }
    }
  }
  if (current) parts.push(current);
  return parts;
}

async function extractPdf(buf: Buffer): Promise<Extraction> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const chunks: ExtractedChunk[] = [];
  let total = 0;
  text.forEach((raw, i) => {
    const t = clean(raw);
    total += t.length;
    for (const part of t ? split(t) : []) chunks.push({ page: i + 1, section: null, text: part });
  });
  return { pages: totalPages, chunks, needsOcr: total / Math.max(totalPages, 1) < OCR_THRESHOLD_CHARS_PER_PAGE };
}

/** Splits Markdown-ish text by headings; text before the first heading has no section. */
function splitBySections(text: string, headingRe: RegExp): ExtractedChunk[] {
  const chunks: ExtractedChunk[] = [];
  let section: string | null = null;
  let buffer: string[] = [];
  const flush = () => {
    const t = clean(buffer.join("\n"));
    for (const part of t ? split(t) : []) chunks.push({ page: null, section, text: part });
    buffer = [];
  };
  for (const line of text.split("\n")) {
    const m = line.match(headingRe);
    if (m) {
      flush();
      section = m[1].trim();
    }
    buffer.push(line);
  }
  flush();
  return chunks;
}

async function extractDocx(buf: Buffer): Promise<Extraction> {
  const { value: html } = await mammoth.convertToHtml({ buffer: buf });
  // Turn headings into Markdown headings and strip the rest of the HTML.
  const md = html
    .replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/g, (_, n, t) => `\n${"#".repeat(Number(n))} ${t}\n`)
    .replace(/<\/(p|li|tr)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  return { pages: null, chunks: splitBySections(md, /^#{1,6}\s+(.+)$/), needsOcr: false };
}

export async function extract(file: string, kind: Kind): Promise<Extraction> {
  const buf = await readFile(file);
  switch (kind) {
    case "pdf":
      return extractPdf(buf);
    case "docx":
      return extractDocx(buf);
    case "md":
      return { pages: null, chunks: splitBySections(buf.toString("utf8"), /^#{1,6}\s+(.+)$/), needsOcr: false };
    case "txt":
      return { pages: null, chunks: splitBySections(buf.toString("utf8"), /^(?!)$/), needsOcr: false };
  }
}
