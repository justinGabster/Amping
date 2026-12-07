"""Convert eda/EDA_Davao_Dengue.md to a Word document (python-docx).

Handles the Markdown used in the paper: headings, paragraphs, bullet and
numbered lists (with nesting), tables, images, block quotes, code blocks,
horizontal rules, and inline bold / italic / code / links.

Run from the repository root:
    python eda/md_to_docx.py
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

HERE = Path(__file__).resolve().parent
SRC = HERE / "EDA_Davao_Dengue.md"
DST = HERE / "EDA_Davao_Dengue.docx"

INLINE = re.compile(
    r"(\*\*(?P<bold>.+?)\*\*)"
    r"|(`(?P<code>[^`]+)`)"
    r"|(\[(?P<ltext>[^\]]+)\]\((?P<lurl>[^)]+)\))"
    r"|(\*(?P<ital>[^*]+)\*)"
)


def add_hyperlink(par, text: str, url: str) -> None:
    rel = par.part.relate_to(
        url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True)
    link = OxmlElement("w:hyperlink")
    link.set(qn("r:id"), rel)
    run = OxmlElement("w:r")
    rpr = OxmlElement("w:rPr")
    color = OxmlElement("w:color")
    color.set(qn("w:val"), "0563C1")
    under = OxmlElement("w:u")
    under.set(qn("w:val"), "single")
    rpr.extend([color, under])
    run.append(rpr)
    t = OxmlElement("w:t")
    t.text = text
    t.set(qn("xml:space"), "preserve")
    run.append(t)
    link.append(run)
    par._p.append(link)


def add_inline(par, text: str, bold=False, italic=False, size=None) -> None:
    """Add text with inline Markdown formatting to a paragraph."""
    pos = 0
    for m in INLINE.finditer(text):
        if m.start() > pos:
            _run(par, text[pos:m.start()], bold, italic, size)
        if m.group("bold") is not None:
            add_inline(par, m.group("bold"), True, italic, size)
        elif m.group("code") is not None:
            r = _run(par, m.group("code"), bold, italic, size)
            r.font.name = "Consolas"
            r.font.color.rgb = RGBColor(0x40, 0x40, 0x40)
        elif m.group("ltext") is not None:
            add_hyperlink(par, m.group("ltext"), m.group("lurl"))
        elif m.group("ital") is not None:
            add_inline(par, m.group("ital"), bold, True, size)
        pos = m.end()
    if pos < len(text):
        _run(par, text[pos:], bold, italic, size)


def _run(par, text, bold, italic, size):
    r = par.add_run(text)
    r.bold = bold or None
    r.italic = italic or None
    if size:
        r.font.size = Pt(size)
    return r


def split_row(line: str) -> list[str]:
    return [c.strip() for c in line.strip().strip("|").split("|")]


def add_table(doc, rows: list[str]) -> None:
    header = split_row(rows[0])
    body = [split_row(r) for r in rows[2:]]  # rows[1] is the --- separator
    ncol = len(header)
    table = doc.add_table(rows=1 + len(body), cols=ncol)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate([header] + body):
        for j in range(ncol):
            cell = table.cell(i, j)
            cell.text = ""
            par = cell.paragraphs[0]
            add_inline(par, row[j] if j < len(row) else "", bold=(i == 0), size=9)
            if i == 0:
                shd = OxmlElement("w:shd")
                shd.set(qn("w:val"), "clear")
                shd.set(qn("w:fill"), "D9E2F3")
                cell._tc.get_or_add_tcPr().append(shd)
    doc.add_paragraph()


def add_rule(doc) -> None:
    par = doc.add_paragraph()
    ppr = par._p.get_or_add_pPr()
    bdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    for k, v in {"w:val": "single", "w:sz": "6", "w:space": "1", "w:color": "999999"}.items():
        bottom.set(qn(k), v)
    bdr.append(bottom)
    ppr.append(bdr)


def convert(src: Path, dst: Path) -> None:
    doc = Document()
    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    for sec in doc.sections:
        sec.left_margin = sec.right_margin = Inches(1)

    lines = src.read_text(encoding="utf-8").splitlines()
    i = 0
    first_heading = True
    while i < len(lines):
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # Code block
        if stripped.startswith("```"):
            i += 1
            code = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            par = doc.add_paragraph()
            r = par.add_run("\n".join(code))
            r.font.name = "Consolas"
            r.font.size = Pt(9)
            i += 1
            continue

        # Table
        if stripped.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(lines[i])
                i += 1
            add_table(doc, rows)
            continue

        # Heading
        m = re.match(r"^(#{1,6})\s+(.*)", stripped)
        if m:
            level = len(m.group(1))
            text = m.group(2)
            if first_heading and level == 1:
                h = doc.add_heading(level=0)
                add_inline(h, text)
                h.alignment = WD_ALIGN_PARAGRAPH.CENTER
                first_heading = False
            else:
                h = doc.add_heading(level=min(level, 4))
                add_inline(h, text)
            i += 1
            continue

        # Horizontal rule
        if re.fullmatch(r"-{3,}", stripped):
            add_rule(doc)
            i += 1
            continue

        # Image
        m = re.fullmatch(r"!\[(.*?)\]\((.*?)\)", stripped)
        if m:
            path = (src.parent / m.group(2)).resolve()
            if path.exists():
                doc.add_picture(str(path), width=Inches(6.3))
                doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
                cap = doc.add_paragraph()
                add_inline(cap, f"*{m.group(1)}*", size=9)
                cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
            else:
                print(f"warning: image not found: {path}", file=sys.stderr)
            i += 1
            continue

        # Block quote
        if stripped.startswith(">"):
            quote = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                quote.append(lines[i].strip().lstrip(">").strip())
                i += 1
            par = doc.add_paragraph(style="Intense Quote")
            add_inline(par, " ".join(quote))
            continue

        # Bullet list item
        m = re.match(r"^(\s*)[-*]\s+(.*)", line)
        if m:
            depth = len(m.group(1).expandtabs(4)) // 2
            style = "List Bullet" if depth == 0 else ("List Bullet 2" if depth <= 2 else "List Bullet 3")
            par = doc.add_paragraph(style=style)
            add_inline(par, m.group(2))
            i += 1
            continue

        # Numbered list item (number kept as written so lists restart correctly)
        m = re.match(r"^(\s*)(\d+)\.\s+(.*)", line)
        if m:
            depth = len(m.group(1).expandtabs(4)) // 3
            par = doc.add_paragraph()
            par.paragraph_format.left_indent = Inches(0.35 + 0.3 * depth)
            par.paragraph_format.first_line_indent = Inches(-0.25)
            par.paragraph_format.space_after = Pt(3)
            par.add_run(f"{m.group(2)}.\t")
            add_inline(par, m.group(3))
            i += 1
            continue

        # Paragraph (join consecutive non-blank text lines)
        para = [stripped]
        i += 1
        while i < len(lines):
            nxt = lines[i].strip()
            if (not nxt or nxt.startswith(("#", "|", ">", "```", "![")) or
                    re.match(r"^\s*([-*]|\d+\.)\s+", lines[i]) or re.fullmatch(r"-{3,}", nxt)):
                break
            para.append(nxt)
            i += 1
        par = doc.add_paragraph()
        add_inline(par, " ".join(para))

    doc.save(dst)
    print(f"wrote {dst}")


if __name__ == "__main__":
    convert(SRC, DST)
