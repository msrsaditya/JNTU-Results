# JNTU Results — Modern Web Dashboard

A standalone Next.js 16 dashboard for the JNTU-GV B.Tech Information Technology (R20) cohort. It shares the repository's `Results.db` with the root Streamlit dashboard and provides the core views with a redesigned responsive interface plus Average/Median Measure switching, shared table row limits, and Hardest Subjects Failure Score ranking.

Everything for this site lives in `web/`. The root Streamlit dashboard (`app.py` + `analytics.py`) and this Next.js app can run side by side against the same `Results.db`; the Next.js app opens the database read-only.

## Requirements

- Node.js 22 LTS (or a current Node.js release supported by Next.js 16)
- npm (uses the committed `package-lock.json`)
- A populated `Results.db` containing the JNTU results schema. By default the app reads `../Results.db` relative to `web/`.

## Quick start

```bash
cd web
npm install
npm run dev
```

Open <http://localhost:3000>.

### Production build

```bash
cd web
npm run build
npm run start
```

Use a different port with `PORT=3100 npm run start`.

### Choosing the database

The server resolves the database in this order:

1. `RESULTS_DB_PATH` environment variable (absolute or relative to the working directory), if set
2. `../Results.db` (repository root)
3. `./Results.db`
4. `../../Results.db`

Example:

```bash
RESULTS_DB_PATH=/path/to/Results.db PORT=3000 npm run start
```

The database is opened with `readonly: true`. Before opening, the server verifies the file exists, is not a Git LFS pointer, and starts with the SQLite header. If the database is missing, malformed, or an LFS pointer, pages render a friendly “Results unavailable” state with a retry action and the photo API responds with `503`.

If cloning the repository fresh, make sure Git LFS content is present:

```bash
git lfs install
git lfs pull
```

## Deploy for free on Render (no VPS, no credit card)

The repository includes a multi-stage `Dockerfile`, a `.dockerignore`, and a Render Blueprint (`render.yaml`) configured as a **free Docker web service** in the Singapore region. The image builds the Next.js app on Node.js 22, verifies that `Results.db` is a real SQLite database (not an LFS pointer), and runs the read-only server. Render's free plan provides a `https://<service>.onrender.com` URL with HTTPS, 512 MB RAM, 0.1 CPU, 750 instance hours per month, and 500 build minutes per month. Free services spin down after 15 minutes without traffic and take about a minute to wake.

### Option A: Blueprint (recommended)

1. Sign up at <https://dashboard.render.com/register> using GitHub (no payment method required).
2. Click **New → Blueprint**.
3. Connect the `msrsaditya/JNTU-Results` repository, keep branch `main`, and click **Deploy Blueprint**.
4. Render reads `render.yaml` and creates the `jntugv-results` free Docker web service.
5. When the build finishes, open `https://jntugv-results.onrender.com`.

### Option B: Manual web service

1. Click **New → Web Service** and connect `msrsaditya/JNTU-Results`.
2. Set **Language** to `Docker`, **Branch** to `main`, **Dockerfile Path** to `./Dockerfile`, **Docker Build Context Directory** to `.`, **Region** to `Singapore`, **Instance Type** to `Free`, **Health Check Path** to `/`, and **Auto-Deploy** to `Yes`.
3. Add the environment variable `RESULTS_DB_PATH=/app/Results.db` (also set in the image).
4. Click **Create Web Service**.

### Notes and troubleshooting

- Each push to `main` rebuilds and redeploys automatically. `Results.db` is baked into the image and opened read-only, so no disk, volume, or database add-on is needed.
- Render normally fetches Git LFS content during checkout. If it does not, the Docker build stops at `Results.db is a Git LFS pointer...`. As a fallback, build and push the image from a machine with Docker and `git lfs pull` already run, then deploy it with **New → Web Service → Existing Image**:

  ```bash
  docker build -t <dockerhub-user>/jntu-results-dashboard:latest .
  docker push <dockerhub-user>/jntu-results-dashboard:latest
  ```

  Use `docker.io/<dockerhub-user>/jntu-results-dashboard:latest` as the image URL, the **Free** instance type, health check path `/`, and `RESULTS_DB_PATH=/app/Results.db`.
- To avoid the one-minute cold start, create a free HTTP monitor (for example UptimeRobot) that requests `https://jntugv-results.onrender.com/` every 5 minutes. Keep only one free service awake; a 31-day month is 744 hours, just under the 750-hour monthly allowance.

## Routes and features

| Route | Purpose |
| --- | --- |
| `/` | Overview: key statistics, degree-class distribution, overall grade distribution, CGPA distribution |
| `/toppers` | Top-N student table, semester toppers, consistent performers |
| `/semesters` | Semester selector with averages/median/std, grade distribution, full semester ranking table |
| `/subjects` | Hardest and easiest subjects, Failure Score details, pure-subject statistics charts and tables |
| `/cohorts` | Entry cohort statistics, Honors & Minors metrics, Honors vs Regular comparison, and CGPA correlation scatter chart |
| `/students` | Redirects (`307`) to the first active student |
| `/students/[hallTicket]` | Student record: identity and photo, academic summary with expandable details, performance trend, backlog history, and expandable semester-wise marks |
| `/api/students/[hallTicket]/photo` | Read-only student photo JPEG; `404` when missing, `503` when the database is unavailable |

The app shell has a persistent sidebar on desktop that starts open, collapses to an icon rail, and opens as a drawer on small screens. A student picker (type to filter, arrow keys/Enter to navigate, `/` to focus, Escape to close, clear button) searches active records, and the site defaults to dark mode with a light/dark theme toggle that persists across visits without a flash on load.

### Measure switcher and table controls

- **Measure**: A top-bar `Measure` dropdown appears on every page with **Average** (default) and **Median** options. The choice persists in `sessionStorage` only. Every mean-derived number, label, header, ranking, sort, filter, threshold, chart title/axis/legend/reference line, and tooltip follows the switcher; official figures such as regular CGPA, percentage, credits, and degree class stay unchanged.
- **Medians**: Median values are computed from the same full result lists paired with their averages—never only from visible rows—and use the middle value (or the average of the two middle values for an even count). Missing values use the same `-` placeholder as averages, and missing medians sort last in median rankings. The info tooltip reads: “The median is the middle result when all results are sorted from lowest to highest.”
- **Table limits**: Every table has its own toolbar with a `Show [10] entries` number input, a `Show all` button, and a `Showing X of Y` caption. The default limit is 10; limits apply after sorting/ranking/filtering, commit on Enter or blur, invalid input restores the last valid value, values above the row count show all rows, and empty tables show “No entries to show.” with disabled controls. Limits persist per table in `sessionStorage`.
- **Charts and limits**: Charts that mirror a table use the same limited visible rows; non-mirroring descriptive charts and statistics use the full dataset.

### Parity with the Streamlit dashboard

- Only `ACTIVE` students are included; detained/unknown students and unknown routes return `404`.
- Missing numeric values become `0`; decimals use Python-style `ROUND_HALF_UP`; optional decimals display `-` for zero/missing values.
- Subject analytics use each student's best recorded attempt, exclude non-pure subjects (labs, laboratory, project, internship, seminar, workshop, mini, term paper, comprehensive) and `CMP` rows, and require at least 5 students. Hardest/Easiest views split qualifying groups by `subjectName` + `subjectType` so Regular and Honors cohorts remain separate.
- **Hardest Subjects Failure Score**: A failed attempt is grade `F`, `AB`, or `ABSENT`, or zero grade points. For each active student with a recorded attempt, `k` counts failed attempts before the first pass (or all failed attempts if never cleared); attempts after a first pass are excluded. With `T` students, Failure Score = `Σ k(k+1)/2 ÷ T`, weighting repeated pre-pass failures progressively more per student. The table shows Students (`T`), Failed Students count and percentage, Failure Score, and Average/Median CGPA; the disclosure shows `F` failed attempts before first pass, `R` students with 2+ failed attempts, `M` the most failed attempts by one student, and `U` students who never cleared. Hardest ordering is Failure Score desc, Failed Students desc, average CGPA asc, subject name/type A–Z; Failure Score never changes with Measure.
- Consistent performers take every recorded semester SGPA per student, including gap semesters as 0. Qualification and displayed value follow Measure: the selected statistic is compared to the 7.50 threshold and shown in the column (`Avg Sem. CGPA` or `Median Sem. CGPA`), while ordering uses the lowest sample standard deviation with measure-based tie-breaks. SGPA trends use only valid SGPAs above 0 and skip zero gaps.
- Grouped means use compensated (Kahan) summation to match pandas' grouped aggregation output (for example `8.775` displays as `8.78`).
- Statuses, degree classes, phone numbers, credit display, ties, and cohort definitions follow `app.py` / `analytics.py`.
- Where the original Streamlit app leaves tied rows in unstable pandas sort order, this site uses deterministic roll-number, alphabetical, or subject-type tie-breaks; Hardest Subjects use the documented Failure Score, failed-student, average-CGPA, name, and type order.
- All charts use escaped tooltip content; tables become stacked labeled cards at narrow widths.

## Verification and tests

Run from `web/`:

```bash
npm run typecheck   # TypeScript checking
npm test            # Vitest: formatting, analytics, Measure, table limits, DB safety, parity
npm run build       # Production build
npm run test:e2e    # Playwright end-to-end browser tests
```

`npm run test:e2e` launches production servers on ports `3210` (live database) and `3211` (missing database), so run `npm run build` first and ensure Playwright Chromium is installed (`npx playwright install chromium`). The Vitest suite covers formatting, Measure helpers, table-limit parsing/captioning, failure-attempt classification, Hardest Subjects formula and worked examples, database safety, and real-database parity across all 71 active students, 8 semesters, 53 subject rows (43 meeting the 5-student threshold), 63 photo records, backlog histories, and all dashboard metrics/tables. Playwright covers navigation and titles, security headers, 404/redirect behavior, photo API, sidebar defaults and collapse, default-dark theme switching and persistence, expandable disclosures and on-demand charts, student picker keyboard interactions, Measure switching, per-table limits and Show all, responsive layouts at desktop/tablet/mobile widths, mobile navigation focus handling, and results-unavailable states.

## Architecture

```text
web/
├── app/                      Next.js App Router pages, layout, global CSS, local fonts
│   ├── api/students/[hallTicket]/photo/route.ts
│   ├── students/[hallTicket]/page.tsx
│   ├── toppers/ semesters/ subjects/ cohorts/ ...
│   ├── fonts/                Self-hosted Archivo + JetBrains Mono (no network font requests)
│   └── globals.css           Design tokens and responsive styles
├── components/               AppShell, StudentPicker, MeasureProvider, TableControls, StudentBacklogSection,
│                             StudentSemesterDetails, StudentTrendSection, ThemeProvider/ThemeToggle,
│                             Disclosure, InfoTip, EChart, charts, shared UI
├── lib/
│   ├── db.ts                 Read-only SQLite connection, LFS/header checks, RESULTS_DB_PATH
│   ├── queries.ts            SQL queries and page data assembly
│   ├── analytics.ts          Subject Failure Score/statistics, trends, performers, cohorts, backlogs
│   ├── measure.ts            Average/Median types, labels, storage key, paired value selector
│   ├── tableLimit.ts         Per-table limit parsing, clamping, captions, session storage
│   ├── format.ts             Formatting/status/phone helpers matching app.py
│   ├── chartTheme.ts         Shared light/dark ECharts palettes and HTML escaping
│   ├── safe.ts               Error boundary helpers
│   └── types.ts
├── tests/                    Vitest unit, DB safety, Measure, table-limit, and parity tests
├── e2e/                      Playwright browser tests
├── next.config.ts            Security headers and server external package config
└── playwright.config.ts      Two-server E2E setup
```

Data pages are rendered dynamically (`force-dynamic`) so database contents are read at request time rather than baked in at build time. Charts use modular ECharts imports through `components/EChart.tsx`; fonts are loaded locally through `next/font/local`.

## Security headers

`next.config.ts` applies the following headers to every route:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

`poweredByHeader` is disabled. The photo route validates the hall ticket and serves only image bytes from the database with no caching of missing records as valid images.

## Design

The interface follows an “academic registrar's ledger workspace” direction: a derived dark palette is the default, with a light sage paper variant available via the theme toggle; evergreen navigation sidebar, teal primary actions, ochre/madder/slate data accents, ruled strips rather than generic card grids, self-hosted Archivo for UI and JetBrains Mono for data, and restrained motion. Theme switching updates tables, charts, tooltips, and surfaces together; secondary details and some charts live behind accessible disclosures so dense tables stay primary. It was built using the `impeccable` skill guidance for hierarchy, typography, accessibility, responsive behavior, and state design.
