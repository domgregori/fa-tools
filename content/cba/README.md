# Contract text (CBA)

The app's contract reader reads the files in this folder. One file holds one section or one
Letter of Agreement. Tools link to paragraphs by reference, for example `CBA 11.F.1`.

Edition: **2024 AA–APFA Collective Bargaining Agreement**, PDF dated 12/17/2024.
This is a copy for reading. The official text is the one APFA publishes.

## How to update the contract

### One section changed (LOA, amendment, correction)

1. Open the section's file, for example `11-hours-of-service.md`.
2. Change the text. Keep the labels (`A.`, `1.`, `a.`, `i.`) at the start of their paragraphs.
3. In the front matter, set `updated:` to the date the change takes effect, and add one line
   under `changes:` that says what changed, for example `- "2026-03-01: LOA 26-01 changed F.1"`.
4. Run `npm test`. The reference check fails if a tool cites a paragraph that no longer exists.
   Fix the tool (for example `src/apps/dutyday/rules.ts`) or the reference.
5. If a number changed that a tool uses (a duty limit, a release time), change it in the tool's
   rules file and in its test table too. The contract text and the tool rules are separate on purpose.

### A new PDF (a new contract or a new consolidated edition)

1. Put the PDF in `docs/` (that folder is not committed).
2. Run `npm run cba:import -- docs/<file>.pdf` for all sections, or add `--section 11`
   (or `--section L3`) for one section.
3. The import checks that every word of the PDF text is in the files, in order. It stops if not.
4. Read `git diff content/cba`: it shows exactly which contract words changed.
5. Files with tables marked `<!-- hand-built -->` (Sections 11 and 14) and files typed by hand
   (Section 40) are left unchanged. To import them again, add `--replace-hand-built`, compare
   the new text with `git diff`, and rebuild their tables by hand.
6. Run `npm test` and fix what the reference check reports.

## File format

File name: `<id>-<slug>.md`, for example `11-hours-of-service.md` or `L3-a321t-premium-pay.md`.

### Front matter

```
---
id: "11"
title: Hours of Service
source: "2024 CBA (12/17/2024), PDF pages 110–126, printed pages 11-1 to 11-17"
updated: 2024-12-17
changes: []
---
```

- `id`: `"1"` to `"40"` for sections, `"L1"` to `"L10"` for Letters of Agreement. Always quoted.
- `title`: the title in normal capitals, as in the table of contents.
- `source`: where the text came from.
- `updated`: `YYYY-MM-DD`, the date of the text in this file.
- `changes`: `[]`, or a list of quoted strings, one per change, newest last:
  ```
  changes:
    - "2026-03-01: LOA 26-01 changed F.1"
  ```

### Body

Blocks are separated by one or more empty lines. Lines inside a block are joined with a space
(so the text can wrap anywhere), except in fenced blocks.

- **Labeled paragraph**: the block starts with a label, a period and a space.
  The label sets the level and the paragraph's address:

  | Label                                                       | Level | Example address |
  | ----------------------------------------------------------- | ----- | --------------- |
  | `A.` to `Z.`, then `AA.`, `BB.` … `AAA.` (doubled capitals) | 1     | `11.F`, `2.JJ`  |
  | `1.` to `99.`                                               | 2     | `11.F.1`        |
  | `a.` to `z.` (one small letter)                             | 3     | `11.F.1.a`      |
  | `i.` to `xx.` (small roman numeral)                         | 4     | `14.D.1.b.i`    |

  A one-letter label `i`, `v` or `x` is a roman numeral (level 4) when the paragraph before it at
  level 3 or 4 makes that the next item: `i` is roman unless the last level-3 label was `h`;
  `v` is roman when the last level-4 label was `iv`; `x` is roman when the last level-4 label was `ix`.
  A new label closes every open label at its level and deeper.

  A numbered list that starts again at `1.` while a lettered paragraph is open is a nested list:
  its items are numbered under that paragraph (`10.D.13.d.1` … `10.D.13.d.53`), until a number
  that does not continue the list (for example `14.` after `53.`).

- **Plain paragraph**: a block with no label. It belongs to the last open label (or to the
  section when no label is open) and has no address of its own.
- **Table**: a fenced block that starts with ` ```table `. Inside is a Markdown pipe table
  (header row, `|---|` row, then rows). Mark tables you built by hand with
  `<!-- hand-built -->` on the line before the fence.
- **Preformatted**: a fenced block that starts with ` ```text `. Shown as is, with its spaces
  (for charts the import could not turn into a table).

Text in parentheses such as `(30)` at the start of a line is never a label: in the contract it is
the number after a written number ("thirty (30) minutes").
