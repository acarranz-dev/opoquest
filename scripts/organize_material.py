#!/usr/bin/env python3
"""Classify the raw study material into a hierarchical folder tree.

Usage:
  python3 scripts/organize_material.py            # dry run: writes plan, moves nothing
  python3 scripts/organize_material.py --apply    # copies files into material/ and _PERSONAL/

Files are COPIED (never moved/deleted) from the source folder, so the
original stays intact as a backup. Exact duplicates (same md5) keep one
canonical copy; the rest go to material/_DUPLICATS/ with their original path.
"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

import pypdf

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "OPOS AGENT RURAL"  # one-off: raw copy was removed after 2026-12-11 run; original lives on the Windows desktop
DST = ROOT / "material"
PERSONAL = ROOT / "_PERSONAL"

PSICO_MAP = {
    "APTITUTS VERBALS": "01_VERBALS",
    "APTITUTS NUMÈRIQUES": "02_NUMERIQUES",
    "APTITUTS DE MEMÒRIA": "03_MEMORIA",
    "APTITUTS RAONAMENT I MECÀNICA": "04_RAONAMENT_I_MECANICA",
    "APTITUTS ADMINISTRATIVES": "05_ADMINISTRATIVES",
}


def first_page_text(p: Path) -> str:
    try:
        return (pypdf.PdfReader(str(p)).pages[0].extract_text() or "")[:400]
    except Exception:
        return ""


def topic_kind(p: Path) -> str:
    """Official guide extract, academy notes, or slides/summary."""
    name = p.name.upper()
    txt = first_page_text(p)
    if "PRESENTACI" in name or "RESUM" in name:
        return "presentacions"
    if re.search(r"20(23|25|26)", name) or "BOOO" in name and "PART GENERAL" in name:
        return "oficial"
    if "Guia d’estudi dels temaris" in txt or "Guia d'estudi dels temaris" in txt:
        return "oficial"
    if "Aquest material és vàlid" in txt or "T R A N S V E R S A L" in txt:
        return "apunts"
    if "A G E N T S" in txt:
        return "presentacions"
    return "apunts"


def classify(rel: Path) -> Path | None:
    parts = rel.parts
    top = parts[0]
    name = rel.name
    up = name.upper()

    # --- Root files: convocatoria
    if len(parts) == 1:
        if up.startswith("ANNEX"):
            return Path("material/00_CONVOCATORIA/annexos") / name
        if up.startswith("GUIA_ESTUDI"):
            return Path("material/01_TEMARI/00_GUIA_OFICIAL_COMPLETA") / name
        return Path("material/00_CONVOCATORIA") / name

    if top == "Papers":
        return Path("_PERSONAL/Papers") / name

    if top == "EXAMENS":
        if "01-20" in name:
            return Path("material/02_EXAMENS/convocatoria_01-20_agent_escala_basica") / name
        if "02-09" in name:
            sub = "suposits_practics" if "suposit" in name else "questionaris"
            return Path("material/02_EXAMENS/convocatoria_02-09_agent_major") / sub / name
        return Path("material/02_EXAMENS/convocatoria_01-24_agent_escala_basica") / name

    if top in ("PART GENERAL 2023", "PART ESPECÍFICA 2023"):
        part = "PART_GENERAL" if "GENERAL" in top else "PART_ESPECIFICA"
        if "Llista-provisional" in name:
            return Path("material/00_CONVOCATORIA/annexos") / name
        if len(parts) == 2:  # loose files in the part folder
            if "SIMULACRE" in up:
                return Path("material/03_DERIVATS/simulacres") / name
            if "REPÀS" in up:
                return Path("material/03_DERIVATS/repassos") / part / name
            return Path("material/01_TEMARI") / part / "_sense_tema" / name
        folder = parts[1]
        if folder == "INTRODUCCIÓ AL DRET":
            return Path("material/01_TEMARI") / part / "T00_INTRODUCCIO_AL_DRET" / name
        m = re.match(r"TEMA (\d+)", folder)
        if m:
            t = f"T{int(m.group(1)):02d}"
            return Path("material/01_TEMARI") / part / t / topic_kind(SRC / rel) / name

    if top == "ACTIC":
        if "ACTIC LLURBA" in parts:
            return Path("material/01_TEMARI/ACTIC/llurba_MIG") / name
        if up.startswith("QÜESTIONARI"):
            return Path("material/03_DERIVATS/tests_ACTIC") / name
        if up.startswith("APUNTS"):
            return Path("material/01_TEMARI/ACTIC/apunts") / name
        return Path("material/01_TEMARI/ACTIC/manuals") / name

    if top == "PSICOTÈCNICS":
        base = Path("material/01_TEMARI/PSICOTECNICS")
        if len(parts) == 2:
            return base / "00_ORIENTACIONS" / name
        apt = PSICO_MAP[parts[1]]
        if len(parts) == 4:  # numeric modules keep their own folder
            mod = parts[2].replace(" ", "_")
            return base / apt / mod / name
        if up.startswith("SOLUCIONS") or "FULL DE RESPOSTES" in up:
            kind = "solucions"
        elif up.startswith("QÜESTIONARI") or up.startswith("EXERCICI"):
            kind = "exercicis"
        else:
            kind = "teoria"
        return base / apt / kind / name

    if top == "mates":
        if len(parts) > 2 or name.endswith(".html"):
            return Path("material/03_DERIVATS/tests_mates") / Path(*parts[1:])
        return Path("material/01_TEMARI/PSICOTECNICS/02_NUMERIQUES/teoria") / name

    return None


def md5(p: Path) -> str:
    return hashlib.md5(p.read_bytes()).hexdigest()


def canonical_rank(rel: Path):
    """Lower is better: prefer names without copy/noise markers."""
    n = rel.name.upper()
    noise = sum(k in n for k in ("(1)", "(2)", "NOU", "BOOO", "COMPRESSED", "CUUU"))
    return (rel.parts[0] == "mates", noise, len(n))


def main():
    apply = "--apply" in sys.argv
    files = sorted(p for p in SRC.rglob("*") if p.is_file())
    plan, unmapped = [], []

    # duplicate detection (PDFs only; html assets are tiny and folder-bound)
    groups = {}
    for p in files:
        if p.suffix.lower() == ".pdf":
            groups.setdefault(md5(p), []).append(p.relative_to(SRC))
    dup_of = {}
    for rels in groups.values():
        if len(rels) > 1:
            keep = min(rels, key=canonical_rank)
            for r in rels:
                if r != keep:
                    dup_of[r] = keep

    for p in files:
        rel = p.relative_to(SRC)
        if rel in dup_of:
            dst = Path("material/_DUPLICATS") / rel
            plan.append({"src": str(rel), "dst": str(dst), "duplicat_de": str(dup_of[rel])})
            continue
        dst = classify(rel)
        if dst is None:
            unmapped.append(str(rel))
            continue
        plan.append({"src": str(rel), "dst": str(dst)})

    dsts = [e["dst"] for e in plan]
    collisions = {d for d in dsts if dsts.count(d) > 1}

    out = ROOT / "scripts" / "plan_organitzacio.json"
    out.write_text(json.dumps(plan, ensure_ascii=False, indent=1))
    print(f"total fitxers: {len(files)} | assignats: {len(plan)} | sense destí: {len(unmapped)} "
          f"| duplicats: {len(dup_of)} | col·lisions: {len(collisions)}")
    for u in unmapped:
        print("  SENSE DESTÍ:", u)
    for c in collisions:
        print("  COL·LISIÓ:", c)

    if apply and not unmapped and not collisions:
        for e in plan:
            d = ROOT / e["dst"]
            d.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(SRC / e["src"], d)
        print("copiat.")


if __name__ == "__main__":
    main()
