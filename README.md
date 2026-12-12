# CAST Studio

A web app that guides safety engineers through a **CAST** accident analysis
(Causal Analysis based on System Theory, Leveson 2019). It keeps the control structure
diagram and the analysis connected, checks for gaps and blame wording, and saves the
whole analysis as one file.

TUM System Safety Bachelor Practical Course, WS 2026/27.

[![CI and website](https://github.com/OzanCuhadar/cast-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/OzanCuhadar/cast-studio/actions/workflows/ci.yml)

## Use it online

Open **https://ozancuhadar.github.io/cast-studio/**. Nothing to install.

- Your work is saved **in your own browser**, on your computer. Nobody else sees it.
- To share an analysis, use **Save file** (a `.cast.json` file) and send the file; the other
  person opens it with **Open file…**.
- The website updates by itself a few minutes after each push to `main`.

## Run it on your computer (for developers)

You need [Node.js](https://nodejs.org) (LTS) and Git.

```bash
npm install      # once, after cloning
npm run dev      # opens on http://localhost:5173
```

| Command             | What it does                           |
| ------------------- | -------------------------------------- |
| `npm run dev`       | Development server with instant reload |
| `npm test`          | Unit tests (Vitest)                    |
| `npm run lint`      | ESLint                                 |
| `npm run typecheck` | TypeScript check                       |
| `npm run format`    | Format all files with Prettier         |
| `npm run build`     | Production build into `dist/`          |

## What works now

- The **five CAST steps**, each with its own screen:
  1. System and boundary, losses, hazards, safety constraints, timeline
  2. Control structure editor (boxes, control actions, feedback)
  3. Component analysis (responsibilities, contributions, process model flaws, context)
  4. Systemic factors linked to findings
  5. Recommendations linked to what they fix
- **Gap checks** on every step and a Review page (`!` Missing / `?` Check). The → button on a
  gap opens the step, scrolls to the item and lets it glow; a bar at the top says what to fix
  and turns green once it is fixed.
- **Blame-language hints** under text fields ("failed to", "should have", "human error" …)
- **Save as file / Open file** (JSON); work is also kept in the browser automatically
- The **water tank example** from our pitch, and the **Tempe crash example**: the real NTSB
  report HAR-19/03 (2018 Uber self-driving test crash) with the CAST draft Claude made from it
  through the copy & paste prompt. Recorded in `src/examples/tempe/`, so it opens without
  internet or Claude usage (readiness 94 %). NTSB reports are US government works and so in
  the public domain.
- **Report import** (PDF, Word .docx, text): read in the browser, split into numbered
  sentences (`2.3.1`, or `A1.2` with several files). Nothing is uploaded. Page headers and
  footers, page numbers and the table of contents are removed, and every sentence keeps its
  page number.
- **The report as a document**: a PDF is shown as the real PDF (pdf.js) in the "Show in
  report" panel, on the Report page and on the check page, with whole sentences highlighted
  in their colour (relevance, or covered / check / missing). Click a sentence to work with it.
  The PDF is kept in the browser (IndexedDB) and inside the saved analysis file.
- **Draft the CAST from a report** (after import, or on the check page):
  - _Draft offline_ (free, nothing leaves the computer): rules for official accident reports
    (NTSB style) find the organisations, people, automation, process and environment boxes,
    draw the control structure, and take losses, events, findings, systemic factors
    ("Contributing to the crash were …") and the report's recommendations from the report.
    A finding about a box marks that box's control action as inadequate (or missing, when the
    finding says "no / lack of / without") and explains it, so the accident path shows the
    controls that did not work. "Failed to" is rewritten as "did not".
  - _Draft with Claude_ (Pro): Claude Opus 5.5 reads the whole report with the engineer's own
    Anthropic API key (kept in the browser only). The price is shown before anything is sent.
  - _Test with Claude Pro_ (copy & paste, for testing): no API key needed. Download or copy
    the prompt, send it in a claude.ai chat, paste Claude's two answers back, and the
    analysis is built from them. Same rules, schema and result as _Draft with Claude_; the
    API path is one call with guaranteed-valid JSON instead of two pastes.
  - All three link every item to the report sentences it comes from and turn single-cause and
    blame wording into questions on the check page. Everything is a draft to check.
  - Arrows and fixes are joined to findings: Claude names the arrows (A1 …) each finding
    explains. Where a draft does not, a broken arrow is explained by a finding of its box, and a
    finding no recommendation fixes goes to the recommendation addressed to its box (or to the
    box that controls it). Gaps that stay are real questions for the engineer.
- **Show in report** (free): right-click a box in Step 2, or use the 📄 button on any item.
  Our own search engine (`src/engine/relevance.ts`) ranks every sentence as Important /
  Maybe / Mentioned. Marking a sentence important teaches it: similar sentences move up.
  Any sentence can become a new item.
- **Start CAST** (home page): create a CAST manually, import the report and work on it
  yourself (free, with an optional rules draft), or import it and draft it with AI.
- **Highlight and link the report yourself** (free), in the **Report panel** (sidebar button or
  the **R** key, on every step), on the Report page and on the check page, also for AI drafts:
  click a sentence or select text across sentences (the selection snaps to whole sentences;
  the selected words are kept as a quote), then **Link to…** any box, arrow, loss, hazard,
  finding … or **+ New item…** (a box is named after the selected words). Select a box or arrow
  in Step 2 and it becomes the target: "✓ Link to C-1" in one click. A green line marks
  sentences the analysis uses; chips show the links (**AI** = linked by the draft; linking it
  yourself confirms it), × unlinks.
- **Highlighter** (one bar above the report): **Sentence** takes whole sentences with a
  click or drag; **Marker** colours exactly the words you drag over. Pick Important, Medium or
  Not important (or None, or the Eraser). Whatever you highlight is picked right away, so you
  can **Link to…** a box or make a new item; a marker link keeps the marked words. The colours
  are saved with the analysis.
- **Why each AI link**: every sentence the draft links says why it supports the item (in the
  sentence "i", the check page's "Why?", the link chips and "Related sentences"). The rules
  draft says which rule picked it.
- **Draft again…** (check page): add only what's new (your work stays, removed links stay
  removed) or replace the analysis; nothing is copied twice.
- **Scanned PDFs** (photos of paper pages) have no text inside, so there are no sentences to
  link. Reading them would need OCR (text recognition), which is not built yet.
- **Check against report**: the drafted analysis on the left, the report on the right, with
  "Why?" reasoning. Sentences linked to what you point at turn purple; their **i** shows which boxes (human,
  controlled process …), arrows, findings and questions they are about. "+ Add to CAST"
  creates the item (a question for report-wording checks), "Not related" unlinks a sentence
  (items stay; "Reopen" undoes it), and deleting an item makes its sentence ask again.
  "Run check again" brings the check up to date and lists items no sentence supports any more.
  On the sample report it is a scripted demo; the Free/Pro switch in the sidebar is a demo too.
- **Questions** (Step 1): each event can raise questions the analysis must answer; findings in
  Step 3 answer them, and unanswered ones show as gaps.
- **Deeper findings** (Step 3): "It believed… / But actually…" for process model flaws, and
  links from a finding to the arrows and events it is about. The form fits the box type:
  controlled processes get "Physical failures and missing barriers" instead of process model
  flaws, and contributions of controllers can be tagged with the type of unsafe control action
  (not provided, provided unsafely, wrong timing or order, wrong duration).
- **Arrow types** (Step 2): control action, feedback, coordination (sideways between peers,
  both ways) and disturbance (from an Environment box into a process). Arrow labels are placed
  where they don't cover other arrows.
- **Diagram tools**: ⇅ Arrange (controllers above what they control; control loops are
  handled, environment boxes sit beside what they disturb), ⬇ PNG, undo/redo
  (Ctrl+Z / Ctrl+Y), "Are you sure?" before deleting, and Step 4 shows where each systemic
  flaw is in the control structure. Arrows bend around boxes in their way, and two-way
  arrows run side by side.
- **Show relations** (Step 2): hover or click a box to see only its arrows and neighbours;
  the Labels switch shows arrow labels in full, as codes only, or not at all.
- **At the time of the accident** (Step 2): mark each control action or feedback as worked,
  inadequate or missing. Broken arrows turn red, show up in all exports, and need a finding
  that explains them.
- **Accident path** (Step 2): highlights in amber the boxes and arrows the findings say played
  a part in the accident, and dims the rest.
- **Belief gaps** (Step 3): one table of what each controller believed vs. what was actually
  true, and the feedback that should have told it; also in all exports.
- **Make safety constraint** (Step 5): turns a recommendation into a new safety constraint in
  Step 1, linked to the hazards it prevents. Each recommendation also gets a leading
  indicator ("How will we know it works?").
- **Report critique** (Report page): marks blame, hindsight, single-cause ("the direct cause
  was…") and weak-fix ("retrain the operator") wording in the imported accident report, as
  the MIT CAST tutorial does with official reports. Agency boilerplate ("does not assign
  fault or blame"), headings and reference lists are skipped.
- **More CAST checks**: "root cause" / "probable cause" and "obviously" wording, two controllers
  of one box with nothing coordinating them, no management/company/regulator box, and
  recommendations that only fix the sharp end.
- **Hint words** (Steps 3 and 4): click a prompt such as "Feedback delayed" or "Time
  pressure" to start a finding or systemic factor.
- **Templates**: start from an industrial process, aviation operations, software incident or
  automated vehicle control structure, on the home page or in an empty Step 2.
- **Violated safety constraint** (Step 3): each flaw says which safety constraint was not
  enforced; a gap reminds you when it doesn't. Drafts fill it in when the hazard has only one
  constraint.
- **Loss chain** (Traceability → Loss chain): every path as one row, loss → hazard → violated
  constraint → box → finding → systemic flaw → fix, with the first break marked. Also as CSV
  and in the Word report.
- **Assumptions that turned out false** (Step 4): what was assumed, what showed it was false,
  what to watch; linked to boxes, flaws and report sentences.
- **CAST Handbook questions** (Step 3): questions to ask about each box, by kind (person,
  automation, organisation, equipment). "Ask" keeps one as an open question, "+ Finding"
  starts the matching finding.
- **Several reports**: the check page switches between the imported reports.
- **Readiness**: Review & export shows a % score with a checklist per step (also in the
  sidebar), and blaming words show up as gaps.
- **Follow-up and traceability**: status and due date on recommendations, their strength
  (hierarchy of controls: eliminate › engineering › procedure › training, with a hint when all
  fixes are weak) and "Could this change create new hazards?"; the Traceability
  page follows each loss down to its fixes and marks breaks in the chain.
- **Export**: Review & export → Markdown (with a Mermaid diagram GitHub can draw), Word
  (.docx, with the diagram), Print / Save as PDF, and the recommendations as CSV for Excel or
  Jira.
- **Review comments**: the speech-bubble button on any item opens a comment thread (resolve,
  reopen, delete). Comments are saved in the analysis file, so the team can share them via
  GitHub; open ones are listed on Review & export.
- **Free and Pro**: the home page and the Pro card list what each plan includes. Pro is only
  the AI part (the Claude draft and the scripted demo); the offline draft is free.
- **Layout**: the sidebar closes to a slim rail; panels on the right (the report on the check
  page, "Show in report", the Step 2 help panel) get wider by dragging their left edge (sizes
  are remembered in the browser). Diagrams have a faint grid.
  Focusing a flaw or a mark moves the diagram so the focused boxes are in the middle, without
  zooming.
- **Dark mode**: Light / System / Dark in the sidebar. Printing, PDF and PNG exports always
  stay light.

Next: violated safety constraint per finding and the loss chain view.

## Code structure

```
src/
  model/       schema.ts (zod data model), operations.ts (pure add/update/remove), ids.ts, labels.ts
  store/       projectStore.ts (Zustand; the one place that holds the open project)
  rules/       completeness.ts (gap checks), blameLinter.ts   ← pure, unit-tested
  import/      read PDF/Word/text, clean pages, split into sentences, pdfStore.ts, pdfAnchors.ts
  engine/      relevance.ts, offlineDraft.ts and applyDraft.ts (report → CAST draft)
  ai/          apiDraft.ts (Pro draft with Claude), chatDraft.ts (copy & paste), draftPrompt.ts, draftSchema.ts, apiKey.ts
  export/      jsonIO.ts (save/open files), download.ts
  examples/    waterTank.ts, templates.ts, tempeExample.ts (+ tempe/: the NTSB PDF and Claude draft)
  components/  shared UI (Layout, ui.tsx, LinkChips, GapList, BlameHint)
  features/    one folder per screen: home, step1-basics … step5-recommendations, review
```

More detail in [docs/architecture.md](docs/architecture.md).

## Rules for the team

- Work on a feature branch and open a pull request; a teammate reviews it.
- Report bugs and ideas as GitHub Issues.
- CI must be green (lint, format, types, tests, build) before merging.
- Keep logic in `model/` and `rules/` free of React, and add a test for every rule.
