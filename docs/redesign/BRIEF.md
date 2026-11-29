# StudyCore 3.0: Redesign Orchestration Brief

You are my dot, acting as **orchestrator** for a full UI/UX redesign of StudyCore. You plan, delegate to separate Codex tasks, check their evidence, and bring decisions to me. You do not write product code yourself. Talk to me in the language I write in.

- Repository: `ZpkDxGames/StudyCore`
- Live site: https://study-core-eight.vercel.app/
- Goal: a visibly new product experience with much better visual design, motion and accessibility, with no loss of function or user data.

## 1. Context and baseline

StudyCore is a local-first academic organizer with a pt-BR interface and 8 routes: `/`, `/disciplinas`, `/atividades`, `/avaliacoes`, `/calendario`, `/estudos`, `/desempenho`, `/configuracoes`. It uses Next.js (App Router), React, strict TypeScript, Tailwind CSS 4, Radix, Recharts, Lucide, Zod and Geist. It is also a Prompt Engineering coursework project, so the record of what was really done matters.

**Baseline branch:** `feature/desktop-depth` (v2.0.0 plus a desktop pass, audited at commit `00dc9f8`). `main` is still 1.0.0. The live site was matched to this branch by its interface text, not by a deployment record. Confirm the deployed commit before branching.

**History:** the repo already has a 1.1.0 UI revamp, a 2.0.0 "Caderno de Semestre" redesign and a "desktop depth" pass. Another round of new colors, gradients, shadows and radii does not meet the goal. The redesign must change hierarchy, layout, navigation between related tasks, and interaction behavior.

## 2. Audit (2026-11-29)

Method: local production build of `00dc9f8` with demo data, in headless Chromium on Node 22 (the project asks for Node 24 or later). Screenshots and axe covered all 8 routes at 1440×900 and 390×844 in light and dark, plus 320×700 in light (40 runs). Interaction checks were targeted, not exhaustive. No screen reader, real device, Safari, Firefox or performance test was run. Treat this as a starting point and re-verify it.

Tags: **[M]** measured or observed in the browser, **[C]** read in code, **[J]** design judgment, open to challenge.

### What works and must not regress
- [M] Build, lint and 75 tests in 21 files passed.
- [M] No horizontal page overflow and no console errors in the 40 runs; one `h1` per route.
- [M] The new-activity dialog, as opened, had no axe violations.
- [C][M] CSS motion respects `prefers-reduced-motion`. On `/desempenho`, chart bars were already fully drawn 100 ms into the wait after loading with reduced motion on.
- [C] Skip link, command palette (Ctrl/⌘ K) with arrow-key navigation, Radix dialogs with focus restoration, data tables beside the Recharts charts, light/dark/system themes.

### Accessibility
- **A1** [M] The only axe violation type in the route runs was `label-content-name-mismatch`, on 21 calendar day buttons: the accessible name omits visible text. It appeared in all 5 calendar runs.
- **A2** [M] axe could not decide color contrast for some elements in every run (4 to 52 per run). Zero reported violations does not prove contrast passes. Check these by hand, especially text over gradients and translucent surfaces.
- **A3** [C] The contrast test compares hardcoded hex pairs and only asserts that the two canvas colors still exist in the CSS. Other tokens can drift without failing it, and gradients are not covered.
- **A4** [M] All routes share one document title. Give each route a descriptive title (WCAG 2.4.2).
- **A5** [C] The calendar is a set of individual day buttons with no grid semantics or arrow-key navigation.
- **A6** [M][C] Completing an activity from the list kept focus on the toggle, but no live message reported the result. The only status region found was the unchanged count "Exibindo 5 de 5". The item then moved down the list.
- **A7** [M] Six text links on the desktop dashboard are 16 px tall. axe did not flag a target-size failure, so this is not a confirmed AA violation, but they are small targets. Many other controls are under 44 px (for example, 29 of 31 measured on desktop `/atividades`). 44 px is a comfort target above the AA minimum.
- **A8** [M] Text below 12 px is common (38 elements on the desktop dashboard, 60 on the mobile calendar). This is a legibility concern, not a WCAG failure in itself.

### UX and visual design
- **U1** [M] In the new-activity dialog at 1440×900, the date field cuts off the year ("29/11/202": 74 px of content in a 65 px input; no overflow at 390 px). Check every date field at every width.
- **U2** [M] On the populated desktop dashboard, the decorative hero reaches about halfway down the first 900 px screen and pushes real work lower. [J] Its two buttons only open other pages.
- **U3** [M] Weekly study time and a per-day chart repeat across Dashboard, Estudos and Desempenho. [J] The three pages need distinct jobs: what to do now, logging and reviewing study, and understanding trends.
- **U4** [M] Pages stack a top-bar title, a small uppercase label and a second large heading. [J] This spends space and weakens hierarchy.
- **U5** [J] Pastel gradients, a faded robot mascot, rows of similar stat cards and similar rounded panels make it read like a template. Identity should come from academic work itself: deadlines, weeks, the semester, grades and weights.
- **U6** [M] The mobile calendar reduces events to counts. List screens repeat Editar and Excluir on every row. [J] Put the day's agenda and the main action first, and demote secondary actions while keeping them reachable by keyboard and touch.
- **U7** [J] The main daily actions (add an activity, complete it, log study) should be reachable from anywhere. The command palette currently searches pages only.

### Motion and structure
- **S1** [C] Motion is CSS only: route entry, dialogs, menus, drawer, chart bars, press and hover. No animation library is installed. [J] It is mostly entrance polish and does little to explain state changes such as a completed item moving.
- **S2** [C] `globals.css` has 548 lines and several feature views have roughly 450 to 630. This is a merge-conflict risk for parallel work.

## 3. Non-negotiables

1. Keep requirements R01–R10 from `PROJECT.md`.
2. Keep user data compatible: key `studycore:v1`, `schemaVersion: 1`, JSON backup import and export, corrupted-storage protection and cross-tab sync. No schema change, so no new stored preferences.
3. Do not change `src/lib/domain`, `src/lib/storage`, `src/lib/validation`, `src/state` or `src/types`. If the UX truly needs a change there, stop and ask me.
4. UI in pt-BR; code, identifiers and technical comments in English. Dates and numbers in pt-BR.
5. No backend, login, telemetry, external runtime requests or new product scope.
6. No invented data, fake buttons, fabricated screenshots, or claims about tests that did not run. Demo data stays opt-in and labeled.
7. Tests may change when the UI legitimately changes. Never delete, skip or loosen a test just to pass; list and justify every changed assertion.
8. Follow `AGENTS.md` and the `studycore-development` skill, including phase approvals and truthful logs. This brief maps their phases to the gates below. If a repo instruction conflicts with this brief, show me the conflict. One expected conflict: the visual identity in `PROJECT.md` (graphite/navy, restrained indigo, no excessive effects). It stays in force until I approve a new direction at Gate 1; then update that section.
9. **Git permission:** you may create and push `redesign/*` branches and open pull requests into `redesign/3.0`. You may not push to or merge into `main` or `feature/desktop-depth`, force-push, delete branches, or change Vercel settings. No production deploy without my explicit approval. Before the first push, find out whether pushes create Vercel deployments and which branch is production, and tell me. If a push could reach production, stop.

## 4. Quality bar

### Design
- Design desktop and mobile separately and on purpose. Verify 320, 390, 768, 1024, 1440 and 1920 px, light and dark.
- One coherent system: semantic color tokens, type scale, spacing, elevation, radius and component states (default, hover, focus, active, disabled, loading, empty, error, success).
- Subject colors are user data. Never rely on color alone, and keep them legible in both themes.
- Design the hard states: first use, a heavy semester, long subject names, many overdue items, one record, archived subjects, corrupted or unavailable storage.
- No generic AI-template look: no gradient or glass effect without a job, no interchangeable card grid as the default layout, no decorative hero above daily work, no ornament standing in for hierarchy.

### Motion
- Every animation has a stated job: show cause and effect, keep spatial continuity, or confirm a result.
- Define duration and easing tokens. Starting point: feedback 100–160 ms, component transitions 180–280 ms, rare larger transitions up to 450 ms.
- Design these moments: completing and undoing an activity (including reordering), changing calendar month in the right direction, selecting a day, switching filters, create/edit/delete, moving between routes, and the command palette.
- Motion never delays input or blocks focus and can be interrupted. Prefer transform and opacity.
- Specify a reduced-motion version of each pattern, covering CSS, JavaScript and charts. Keep the information; remove travel, scaling and parallax. No flashing, autoplaying loops or scroll hijacking.
- Try CSS and native browser APIs first, with fallbacks. A motion library needs my approval with a short comparison of need and bundle cost.

### Accessibility: target WCAG 2.2 AA
- Fix A1–A6 and review A7–A8. Controls meet at least the AA 24×24 rule (or a documented exception); aim for 44×44 for primary touch controls.
- Text contrast 4.5:1 (3:1 for large text); 3:1 for meaningful UI boundaries, states and focus indicators.
- Everything works by keyboard, with visible focus that sticky bars do not hide.
- Calendar follows the WAI-ARIA APG grid keyboard pattern, adapted and documented.
- Announce results of create, complete, delete, filter, import and error actions without stealing focus. Offer undo only if it works within the rules in section 3; otherwise keep confirmation.
- Check 200% zoom, 320 px reflow, text spacing overrides, forced colors and reduced motion.
- Run axe in a real browser on every route, theme and key open state. Target zero violations, with every "incomplete" item reviewed.
- Automation is not certification. Give me a short manual NVDA and mobile screen-reader script. Mark those checks "pending" until I report results. Never claim full conformance from automated checks.

### Performance
Measure before changing anything, with the same setup before and after. Proposed targets: LCP ≤ 2.5 s and CLS ≤ 0.1 in a stated lab profile, no interaction in the test script slower than 200 ms, and no unexplained JavaScript or CSS growth over 15%. Label lab numbers as lab numbers. Bring any missed target to me.

## 5. How to run the sessions

Use **separate visible Codex cloud tasks** in the cloud environment for `ZpkDxGames/StudyCore`. First check that the environment exists, runs Node 24 or later, completes `npm ci`, can run a browser for screenshots, and can push. If anything is missing, tell me exactly what I must set up. Do not silently substitute your own work or claim a session started when it did not.

A new task does not automatically receive this conversation. **Every task brief must be self-contained**: paste the relevant parts of this document, or point to committed files and the exact commit that contains them. Once `redesign/3.0` exists, have S0 commit this brief unedited as `docs/redesign/BRIEF.md` on it.

Run at most 3 tasks at once (my cap). Tasks use my Codex limits, so tell me before starting extra tasks or repeat rounds.

### Waves and gates
At every **Gate**, stop and wait for my explicit approval. Silence is not approval.

**Wave 0: S0 Baseline** (one task; no product code changes)
Confirm the deployed commit and Vercel behavior; run lint, typecheck, tests and build; capture the screenshot matrix and baseline accessibility and performance results; confirm or correct each audit item; inventory every flow and state. Once the push and deployment check in section 3, item 9 shows it is safe, create `redesign/3.0` from the confirmed commit.
→ **Gate 0:** approve baseline, corrections and plan.

**Wave 1: Direction** (up to 3 tasks)
- S1 UX architecture runs first: jobs per route, navigation, quick actions, desktop and mobile wireframes, state inventory.
- Then S2a and S2b, plus S2c when a slot is free. Each independently builds one direction without seeing the others. Assign three different organizing ideas based on S1, not three palettes. Each prototypes the Dashboard, Calendar and one create/complete flow, with desktop, mobile, both themes, working motion, reduced motion, tradeoffs and risks. Prototypes stay isolated from production code.
Show me them side by side under the same data and viewports, with preview instructions and short recordings if the environment can make them. Recommend one and say why. If two look like reskins of each other, send one back.
→ **Gate 1:** I choose a direction, or a mix.

**Wave 2: Foundation** (S3, one task, no parallel feature work)
Tokens, split global styles by purpose, primitives, app shell, navigation, command palette and quick actions, motion system, announcement system, route titles. Publish the component contracts and a state gallery. Port the Dashboard as the proof.
→ **Gate 2:** I approve the look and feel on the real app. Record the foundation commit.

**Wave 3: Features** (branch from the approved foundation commit)

| Task | Exclusive ownership |
|---|---|
| F1 Daily work | `src/features/dashboard`, `assignments` |
| F2 Time | `src/features/calendar`, `study-sessions` |
| F3 Academic records | `src/features/subjects`, `assessments`, `performance` |
| F4 System | `src/features/settings`, including backup and recovery flows |

Start F1–F3, then F4 when a slot opens. Each owns its matching route files and adds its own test files. Shared files are locked: `components/ui`, `components/layout`, global styles and tokens, `app/layout.tsx`, `app/template.tsx`, `package.json`, the lockfile, existing shared tests and root docs. A feature task that needs a shared change files a request with you. Send requests one at a time to a foundation task, integrate the result, then tell affected tasks to update. No two active tasks edit the same file.

**Wave 4: Integration and independent review**
- S4 Integration merges one pull request at a time and runs all checks after each. It solely updates `DEVELOPMENT_LOG.md`, `CHANGELOG.md`, `README.md` and `docs/redesign/STATUS.md`. Before this wave, you keep status in your task record and each task writes its own `docs/redesign/reports/<task-id>.md`. S4 also logs each earlier phase from those reports before its gate (a short S4 run is fine), keeping dates and facts accurate.
- S5 QA is a fresh task that wrote none of the code. It tests the integrated build against this brief, R01–R10 and the baseline, without relying on other reports. It reports defects by severity; it does not fix them.
Route fixes to the owning area, reintegrate, and have QA retest. After two failed rounds on one issue, bring it to me with options.
→ **Final gate:** preview or local run instructions, before/after evidence, test results, open issues, manual checks still pending, and rollback plan. Release is my decision.

## 6. Task brief template

```
TASK ID / TITLE:
OBJECTIVE (one outcome):
REPO, BASE BRANCH, BASE COMMIT, WORK BRANCH:
READ FIRST:
CONTEXT AND APPROVED DECISIONS:
AUDIT ITEMS ADDRESSED:
FILES YOU MAY EDIT / MUST NOT EDIT:
NON-NEGOTIABLES AND GIT PERMISSIONS (paste section 3):
ACCEPTANCE CRITERIA (testable, including relevant parts of section 4):
REQUIRED CHECKS: npm ci, lint, typecheck, test, build, browser checks
DEPENDENCIES AND CURRENT BLOCKERS:
STOP AND ASK IF:
RETURN: the report below
```

## 7. Required task report

1. Status: complete, partial or blocked
2. Branch, base commit, final commit, PR link
3. Files changed and why
4. Each acceptance criterion: pass, fail or not tested, with evidence
5. Commands run and their actual results
6. Screenshots or recordings with path, route, viewport, theme and motion setting
7. Changed test assertions and dependencies
8. Risks, open defects, shared-change requests

## 8. How you supervise

- A task marked "completed" is not proof of success. Open the diff, check ownership, verify the commit exists, and inspect the evidence. If something was not verified, say so.
- Look at the screenshots yourself against section 4. Passing tests do not prove good design.
- Keep a status board: task, state, branch, commit, dependencies, blocker, evidence, next action.
- Send corrections to the same task with the exact failed criterion and how to reproduce it.
- If a base commit goes stale or two tasks collide, pause the affected work and reconcile first.
- Stopping a task does not undo what it already did, so check the repo afterward.
- Update me at each gate and on real blockers: decision needed, your recommendation, evidence. Skip routine narration.

## 9. Start now

1. Read this brief and the repo instructions.
2. Check repository access, the Codex cloud environment and your ability to create and follow tasks.
3. Reply with blockers, conflicts you found, the Wave 0 task brief and your status board.
4. If nothing blocks it, start **S0 only**. Do not start Wave 1 before I approve Gate 0.
