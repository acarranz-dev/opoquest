/**
 * Fixed skeleton of the syllabus: blocks, topics and which documents each topic
 * is built from. The AI fills in titles, summaries, subtopics and concepts; the
 * skeleton itself is decided here so a bad AI pass can't scramble the topics.
 *
 * Paths are relative to the material root (see scripts/ingest.ts).
 */

export type SourceRole = "primary" | "extra";

export type TopicDef = {
  code: string;
  /** Provisional title; the AI proposes the final one from the content. */
  title: string;
  /** Decides whether a document belongs to this topic, and in which role. */
  source: (path: string) => SourceRole | null;
};

export type SubjectDef = { slug: string; title: string; topics: TopicDef[] };

const pad = (n: number) => String(n).padStart(2, "0");

/** Official guide extract is primary; academy notes and slides are extra material. */
function folderTopic(part: "PART_GENERAL" | "PART_ESPECIFICA", folder: string) {
  const base = `01_TEMARI/${part}/${folder}/`;
  return (path: string): SourceRole | null => {
    if (!path.startsWith(base)) return null;
    return path.startsWith(`${base}oficial/`) ? "primary" : "extra";
  };
}

/** For topics without an official extract, every document of the folder is primary. */
function wholeFolder(prefix: string) {
  return (path: string): SourceRole | null => (path.startsWith(prefix) ? "primary" : null);
}

/** ACTIC: manuals and notes are split by "Tema N" (and "C3"); Llurba files by competence "C N". */
function acticTopic(n: number) {
  const tema = new RegExp(`Tema (C)?${n}\\b`, "i");
  const llurba = new RegExp(`_C${n}_`);
  return (path: string): SourceRole | null => {
    if (!path.startsWith("01_TEMARI/ACTIC/")) return null;
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (path.includes("/llurba_MIG/")) return llurba.test(name) ? "extra" : null;
    return tema.test(name) ? "primary" : null;
  };
}

export const SYLLABUS: SubjectDef[] = [
  {
    slug: "part-general",
    title: "Part general",
    topics: [
      { code: "PG-T00", title: "Introducció al dret", source: wholeFolder("01_TEMARI/PART_GENERAL/T00_INTRODUCCIO_AL_DRET/") },
      ...[1, 2, 3, 4].map((n) => ({
        code: `PG-T${pad(n)}`,
        title: `Tema ${n} (part general)`,
        source: folderTopic("PART_GENERAL", `T${pad(n)}`),
      })),
    ],
  },
  {
    slug: "part-especifica",
    title: "Part específica",
    topics: Array.from({ length: 21 }, (_, i) => i + 1).map((n) => ({
      code: `PE-T${pad(n)}`,
      title: `Tema ${n} (part específica)`,
      source: folderTopic("PART_ESPECIFICA", `T${pad(n)}`),
    })),
  },
  {
    slug: "actic",
    title: "ACTIC (competències digitals)",
    topics: Array.from({ length: 8 }, (_, i) => i + 1).map((n) => ({
      code: `ACTIC-${n}`,
      title: `ACTIC — Tema ${n}`,
      source: acticTopic(n),
    })),
  },
  {
    slug: "psicotecnics",
    title: "Psicotècnics",
    topics: [
      ["01_VERBALS", "Aptitud verbal"],
      ["02_NUMERIQUES", "Aptitud numèrica"],
      ["03_MEMORIA", "Aptitud de memòria"],
      ["04_RAONAMENT_I_MECANICA", "Raonament i aptitud mecànica"],
      ["05_ADMINISTRATIVES", "Aptitud administrativa i perceptiva"],
    ].map(([folder, title], i) => ({
      code: `PSI-${i + 1}`,
      title,
      source: (path: string): SourceRole | null => {
        const base = `01_TEMARI/PSICOTECNICS/${folder}/`;
        if (!path.startsWith(base)) return null;
        // theory (and numeric modules) drive the structure; exercises and solutions are extra
        return /\/(exercicis|solucions)\//.test(path) ? "extra" : "primary";
      },
    })),
  },
];

/**
 * Among several primary documents that are versions of the same official text
 * (e.g. "... 2023.pdf" and "... 2025 NOU.pdf"), keep only the newest year.
 */
export function newestOfficial(paths: string[]): string[] {
  const year = (p: string) => Number(p.match(/20(2\d)/)?.[0] ?? 0);
  const official = paths.filter((p) => p.includes("/oficial/"));
  if (official.length < 2) return paths;
  const newest = Math.max(...official.map(year));
  return paths.filter((p) => !p.includes("/oficial/") || year(p) === newest);
}
