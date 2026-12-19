#!/usr/bin/env python3
"""Import the 2024 AA-APFA CBA PDF into per-section Markdown files.

Usage:
    python3 scripts/cba/import.py <pdf> [--section ID] [--out content/cba] [--replace-hand-built]
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

PDFTOTEXT = "pdftotext"

# A printed page label used as a footer, e.g. "11-4", "L6-3", "Table of Contents-1".
FOOTER_RE = re.compile(r"^(?P<label>\d+-\d+|L\d+-\d+|Table of Contents-\d+|INDEX-\d+)$")

# "SECTION 11 - HOURS OF SERVICE" / "SECTION 9 – SICK LEAVE" / a wrapped title.
SECTION_HEAD_RE = re.compile(r"^SECTION\s+(\d+)\s*[-–]\s*")

# A label at the start of a paragraph: "A. ", "11. ", "a. ", "iv. " ...
LABEL_RE = re.compile(r"^((?:[A-Z]|[0-9]{1,2}|[a-z]|[ivx]{1,2})\.)\s+")

# Table of contents entries.
TOC_SECTION_RE = re.compile(r"^Section\s+(\d+)\s+(.+?)[\s.\u2026]+(\d+-\d+)$")
TOC_LETTER_RE = re.compile(r"^Letter\s+(\d+)\s+(.+?)[\s.\u2026]+(L\d+-\d+)$")

# A footer page label that belongs to a section/letter.
PAGE_LABEL_RE = re.compile(r"^(\d+|L\d+)-\d+$")

DATE_LINE_RE = re.compile(
    r"^(January|February|March|April|May|June|July|August|September|October|November|December)"
    r" \d{1,2}, \d{4}$"
)

MAX_GAP_SEP = 5  # max lines between two gap lines in one chart/table region


def run_pdftotext(pdf: str) -> str:
    proc = subprocess.run(
        [PDFTOTEXT, "-layout", pdf, "-"],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if proc.returncode != 0:
        sys.exit(f"pdftotext failed: {proc.stderr.decode('utf-8', 'replace').strip()}")
    return proc.stdout.decode("utf-8")


def slugify(title: str) -> str:
    lower = title.lower()
    pieces = re.split(r"[^a-z0-9]+", lower)
    return "-".join(p for p in pieces if p)


def is_label_line(line: str) -> bool:
    return bool(LABEL_RE.match(line.strip()))


def has_wide_gap(line: str) -> bool:
    """True when the line has 4+ spaces in the middle, not just after a label."""
    s = line.strip()
    if not s:
        return False
    m = LABEL_RE.match(s)
    rest = s[m.end():] if m else s
    return bool(re.search(r"\S {4,}\S", rest))


def join_hyphenated(lines):
    """Join a line ending in a letter + hyphen with the next line (no space)."""
    out = []
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]
        if re.search(r"[A-Za-z]-$", line.rstrip()) and i + 1 < n and lines[i + 1].strip():
            out.append(line.rstrip() + lines[i + 1].lstrip())
            i += 2
        else:
            out.append(line)
            i += 1
    return out


def analyze_page(raw_lines):
    """Return (footer_label_or_None, content_lines) for one page.

    The footer is the last non-empty line when it is a page label. Trailing blank
    lines around the footer are dropped so page boundaries do not split paragraphs.
    """
    last_idx = None
    for idx in range(len(raw_lines) - 1, -1, -1):
        if raw_lines[idx].strip():
            last_idx = idx
            break
    if last_idx is None:
        return None, []

    last = raw_lines[last_idx].strip()
    footer = None
    if FOOTER_RE.match(last):
        footer = last
        content = raw_lines[:last_idx]
    else:
        content = raw_lines

    while content and content[-1].strip() == "":
        content.pop()
    return footer, [l.rstrip() for l in content]


def parse_toc(pages):
    """Return an ordered list of (id, title, start_label)."""
    entries = []
    seen = set()
    for _idx, footer, _content in pages:
        if not footer or not footer.startswith("Table of Contents-"):
            continue
        # Re-read the raw page lines: we need the TOC text, not footer-stripped content.
        for line in _content:
            s = line.strip()
            m = TOC_SECTION_RE.match(s)
            if m:
                ident, title = m.group(1), m.group(2).strip()
                if ident not in seen:
                    entries.append((ident, title, m.group(3)))
                    seen.add(ident)
                continue
            m = TOC_LETTER_RE.match(s)
            if m:
                ident, title = "L" + m.group(1), m.group(2).strip()
                if ident not in seen:
                    entries.append((ident, title, m.group(3)))
                    seen.add(ident)
    return entries


def indent(line: str) -> int:
    return len(line) - len(line.lstrip())


def is_wrapped_label(para, line) -> bool:
    """A line like 'G. Flight Attendants holding…' inside a paragraph is a wrapped line, not a label,
    when it has the continuation indent of the line before and that line does not end a sentence
    (for example '…specified in Paragraph' then 'G. Flight Attendants …')."""
    prev = para[-1]
    if len(para) < 2 and indent(prev) >= indent(line):
        return False  # a one-line heading such as 'A. GENERAL' then '1. …' at the same indent
    return indent(line) == indent(prev) and not re.search(r"[.:;)”\"]\s*$", prev.rstrip())


def find_table_regions(lines):
    """Return a list of (start, end) line spans to render as ```text fences."""
    n = len(lines)
    gap = [False] * n
    for i, line in enumerate(lines):
        if line.strip():
            gap[i] = has_wide_gap(line)

    clusters = []
    cur = []
    for i in range(n):
        if gap[i]:
            if cur and i - cur[-1] - 1 > MAX_GAP_SEP:
                clusters.append(cur)
                cur = []
            cur.append(i)
    if cur:
        clusters.append(cur)

    regions = []
    for cl in clusters:
        if len(cl) < 2:
            continue
        first, last = cl[0], cl[-1]
        # Grow to the chart's edges, but never over a paragraph that starts with a label
        # ("D. PREFERENTIAL BID SYSTEM (PBS)" right after a chart is a heading, not a row).
        def stops(j):
            return lines[j].strip() == "" or (is_label_line(lines[j]) and not gap[j])
        while first > 0 and not stops(first - 1):
            first -= 1
        while last < n - 1 and not stops(last + 1):
            last += 1
        regions.append((first, last))
    return regions


def dedent(lines):
    if not lines:
        return lines
    nonblank = [l for l in lines if l.strip()]
    if not nonblank:
        return lines
    common = min(len(l) - len(l.lstrip()) for l in nonblank)
    if common == 0:
        return lines
    return [l[common:] if l.strip() else l for l in lines]


def render_table(lines):
    body = "\n".join(dedent(lines))
    return "```text\n" + body + "\n```"


def render_paragraph(lines):
    parts = []
    for i, line in enumerate(lines):
        s = line.strip()
        if i == 0:
            m = LABEL_RE.match(s)
            if m:
                s = m.group(1) + " " + s[m.end():].lstrip()
        parts.append(s)
    return " ".join(parts)


def render_blocks(lines, regions):
    in_region = [False] * len(lines)
    for a, b in regions:
        for i in range(a, b + 1):
            in_region[i] = True

    blocks = []
    i = 0
    while i < len(lines):
        if in_region[i]:
            a = i
            while i < len(lines) and in_region[i]:
                i += 1
            blocks.append(("table", a, i - 1))
        elif lines[i].strip() == "":
            i += 1
        else:
            para = []
            while i < len(lines) and not in_region[i]:
                s = lines[i].strip()
                if s == "":
                    break
                if para and is_label_line(lines[i]) and not is_wrapped_label(para, lines[i]):
                    break
                para.append(lines[i])
                i += 1
            blocks.append(("para", para))

    out = []
    for item in blocks:
        kind = item[0]
        if kind == "table":
            _k, a, b = item
            out.append(render_table(lines[a:b + 1]))
        else:
            _k, para = item
            out.append(render_paragraph(para))
    return "\n\n".join(out)


def remove_section_heading(lines):
    if not lines:
        return lines
    first = lines[0].strip()
    if not SECTION_HEAD_RE.match(first):
        return lines
    out = lines[1:]
    # A long title may wrap to a second line (Section 33). That continuation is not
    # a label, so consume it too.
    if out and out[0].strip() and not is_label_line(out[0]):
        out = out[1:]
    return out


def build_body(ident, content_lines):
    """Return (body, processed_lines) where processed_lines is the word source."""
    lines = list(content_lines)
    if re.match(r"^\d+$", ident):
        lines = remove_section_heading(lines)
    lines = join_hyphenated(lines)
    regions = find_table_regions(lines)
    return render_blocks(lines, regions), lines


def body_words(body):
    kept = []
    for line in body.split("\n"):
        if re.match(r"^\s*```", line):
            continue
        kept.append(line)
    return " ".join(join_hyphenated(kept)).split()


def pdf_words(processed_lines):
    return " ".join(list(processed_lines)).split()


def verify_file(ident, body, content_lines):
    """Return None when equal, else a human-readable first difference."""
    a = body_words(body)
    b = pdf_words(content_lines)
    if a == b:
        return None
    # Locate the first differing word index.
    idx = 0
    while idx < len(a) and idx < len(b) and a[idx] == b[idx]:
        idx += 1
    lo = max(0, idx - 10)
    return (
        f"{ident}: first difference at word index {idx}\n"
        f"  body: ... {' '.join(a[lo:idx + 10])} ...\n"
        f"  pdf : ... {' '.join(b[lo:idx + 10])} ..."
    )


def front_matter(ident, title, source):
    return (
        "---\n"
        f'id: "{ident}"\n'
        f"title: {title}\n"
        f'source: "{source}"\n'
        "updated: 2024-12-17\n"
        "changes: []\n"
        "---\n"
    )


def count_text_blocks(body):
    return sum(1 for line in body.split("\n") if re.match(r"^\s*```text\s*$", line))


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--section", default=None)
    ap.add_argument("--out", default="content/cba")
    ap.add_argument("--replace-hand-built", action="store_true")
    args = ap.parse_args(argv)

    text = run_pdftotext(args.pdf)
    raw_pages = text.split("\f")

    pages = []
    for idx, p in enumerate(raw_pages):
        footer, content = analyze_page(p.split("\n"))
        pages.append((idx, footer, content))

    entries = parse_toc(pages)
    if not entries:
        sys.exit("could not find table of contents entries")

    # Assign pages to sections/letters by footer.
    assignment = {ident: [] for ident, _t, _s in entries}
    prev_ident = None
    for idx, footer, content in pages:
        ident = None
        if footer:
            m = PAGE_LABEL_RE.match(footer)
            if m:
                candidate = m.group(1)
                if candidate in assignment:
                    ident = candidate
        else:
            # No footer: use the SECTION heading on the page, else the previous page.
            for line in content:
                if SECTION_HEAD_RE.match(line.strip()):
                    m2 = re.match(r"^SECTION\s+(\d+)\s*[-–]", line.strip())
                    ident = m2.group(1)
                    break
            if ident is None:
                ident = prev_ident
        if ident and ident in assignment:
            assignment[ident].append((idx, footer, content))
            prev_ident = ident

    # Select the subset requested by --section.
    if args.section:
        wanted = {args.section}
    else:
        wanted = set(assignment)

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    titles = {ident: title for ident, title, _s in entries}

    # Build and verify everything before writing anything.
    results = []
    errors = []
    for ident, _title, _start in entries:
        if ident not in wanted:
            continue
        pages_list = assignment.get(ident, [])
        if not pages_list:
            errors.append(f"{ident}: no pages assigned")
            continue
        content_lines = []
        letter_header = None
        for page_no, (_idx, _footer, content) in enumerate(pages_list):
            content = list(content)
            top = next((l.strip() for l in content if l.strip()), "")
            if ident.startswith("L"):
                # A Letter's date line repeats at the top of each of its pages (a running
                # header, like the footer): keep it on the first page only.
                if page_no == 0 and DATE_LINE_RE.match(top):
                    letter_header = top
                elif letter_header and top == letter_header:
                    while content and not content[0].strip():
                        content.pop(0)
                    content.pop(0)
            content_lines.extend(content)
        body, processed_lines = build_body(ident, content_lines)

        first_idx = pages_list[0][0]
        last_idx = pages_list[-1][0]
        first_label = pages_list[0][1]
        last_label = pages_list[-1][1]
        source = (
            f"2024 CBA (12/17/2024), PDF pages {first_idx + 1}\u2013{last_idx + 1}, "
            f"printed pages {first_label} to {last_label}"
        )

        err = verify_file(ident, body, processed_lines)
        if err:
            errors.append(err)
            continue

        title = titles[ident]
        slug = slugify(title)
        filename = f"{ident}-{slug}.md"
        results.append((ident, filename, body, title, source, out_dir / filename))

    if errors:
        for e in errors:
            print(e, file=sys.stderr)
        sys.exit(1)

    for ident, filename, body, title, source, target in results:
        text_out = front_matter(ident, title, source)
        if body:
            text_out += "\n" + body + "\n"
        # A page with no text layer (Section 40 is a scanned image) is typed by hand; never overwrite it.
        if target.exists() and "typed by hand" in target.read_text().split("---")[1]:
            print(f"note: {target} is typed by hand; leaving it unchanged")
            continue
        if (
            not args.replace_hand_built
            and target.exists()
            and "<!-- hand-built -->" in target.read_text()
        ):
            print(f"note: {target} has hand-built tables; leaving it unchanged (--replace-hand-built to overwrite)")
            continue
        target.write_text(text_out)
        print(f"{filename}: {len(body_words(body))} words, {count_text_blocks(body)} text blocks")

    print(f"total: {len(results)} files")


if __name__ == "__main__":
    main()
