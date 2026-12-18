---
title: JNTU Results Dashboard
emoji: 🎓
colorFrom: blue
colorTo: indigo
sdk: streamlit
sdk_version: 1.52.2
app_file: app.py
pinned: false
---

# JNTU Dashboard

This is a full-stack data pipeline designed to scrape student results from the JNTU web portal, extract personal data from administrative PDFs, store structured data in SQLite, and visualize academic performance via an interactive Streamlit dashboard and a standalone Next.js web dashboard.

## Live Dashboards

| Dashboard | URL | Description |
| --- | --- | --- |
| **Next.js Dashboard** (new) | <https://jntugv-results.onrender.com> | Standalone Next.js 16 dashboard (`web/`) hosted on Render's free tier |
| **Next.js Short Link** | <https://is.gd/jntugv> | Short URL that redirects to the Render Next.js dashboard above |
| **Streamlit Dashboard** (original) | <https://msrsaditya-jntu-results.hf.space/> | Original Streamlit dashboard (`app.py`) hosted on Hugging Face Spaces |
| **Streamlit Short Link** | <https://is.gd/jnturesults> | Short URL that redirects to the Hugging Face Streamlit dashboard above |

## Overview

This system automates the processing of JNTU (R20 Regulation) results. It handles the complexity of "Regular", "Honors", and "Minors" degree classifications, tracks backlogs across supplementary exams, and generates deep insights into student and batch performance.

## Key Features

* **Automated Web Scraping**: Iterates through semester URLs to fetch Regular and Supplementary results using **Playwright**.

* **Intelligent SGPA/CGPA Calculation**: Automatically separates Honors/Minors credits from Regular credits to prevent GPA inflation.

* **PDF Data Extraction**: Parses administrative PDFs to extract student photos, phone numbers, and addresses using **pdfplumber** and **PyMuPDF**.

* **Interactive Dashboards**: A **Streamlit** dashboard (`app.py`) and a standalone **Next.js 16** dashboard (`web/`) offering views for cohort analysis, subject analytics (including Hardest Subjects and Failure Score), student history, backlog tracking, and topper lists.

* **Backlog Tracking**: Visualizes active vs. cleared backlogs and identifies detained students.

## Tech Stack

* **Language**: Python 3.12+
* **Web Scraping**: Playwright, BeautifulSoup4
* **Data Extraction**: pdfplumber, PyMuPDF
* **Database**: SQLite3
* **Visualization**: Streamlit 1.52+, Plotly Express
* **Web Dashboard (`web/`)**: Node.js 22+, Next.js 16, React 19, TypeScript, ECharts
* **Data Manipulation**: Pandas

## Project Structure

```text
.
├── app.py                 # Streamlit dashboard application
├── analytics.py           # Pure analytics helpers (subject stats, SGPA trend)
├── extract.py             # PDF extraction script (Personal data & Photos)
├── scrape.py              # Main scraping logic & Database management
├── Results.db             # SQLite database storing all student data
├── JNTU IT.pdf            # Input PDF for personal data extraction
├── Extraction_Output/     # Generated output directory
│   ├── Results.csv        # Extracted personal details
│   └── Student_Photos/    # Extracted student images
├── tests/                 # Pytest unit and integration tests
├── web/                   # Standalone Next.js 16 dashboard (see web/README.md)
├── requirements.txt       # Runtime Python dependencies
└── pyproject.toml         # Project metadata, dependencies, and dev group

```

## Database Schema

The system uses a normalized SQLite database (`Results.db`) with the following tables:

* **`students`**: Personal details (Name, Hall Ticket, Phone, Address, Photo).
* **`semester_results`**: SGPA, Credits, and Status per semester.
* **`marks`**: Subject-wise grades and credits (linked to `semester_results`).
* **`exam_history`**: A comprehensive, idempotent log of every exam attempt (Regular & Supply), keyed by `exam_ref` so reruns do not duplicate attempts.
* **`overall_cgpa`**: Calculated Cumulative GPA, Degree Class, and Honors/Minors status.

Missing values are stored as SQL `NULL` rather than sentinel strings.

## Installation

1. **Clone the repository**:
```bash
git clone "https://github.com/msrsaditya/JNTU-Results"
cd JNTU-Results

```

2. **Install Python dependencies** (Python 3.12+; either pip or uv):
```bash
pip install -r requirements.txt
# or: uv sync

```

3. **Install Playwright browsers**:
```bash
playwright install chromium

```

4. **Fetch Git LFS assets** (if `Results.db` or `JNTU IT.pdf` are still pointer files):
```bash
git lfs install
git lfs pull

```

## Usage Pipeline

Execute the scripts in the following order to build the dataset and launch the dashboard.

### 1. Data Extraction (Optional)

If you have the student list PDF (e.g., `JNTU IT.pdf`), run this first to extract photos and personal info (setup Python virtual environment first using uv).

```bash
python extract.py

```

* *Input:* `JNTU IT.pdf`
* *Output:* `Extraction_Output/Results.csv` and `Extraction_Output/Student_Photos/`.

### 2. Result Scraping & Processing

Runs the main scraper. This initializes the database, scrapes results from JNTU, fills lateral entry gaps, recalculates CGPA, and merges the extraction data from Step 1.

```bash
python scrape.py

```

* *Note:* Ensure the URL constants (`REGULAR_URLS`, `SUPPLY_URLS`) inside `scrape.py` are up to date.

### 3. Launch Dashboard

Start the Streamlit visualization interface.

```bash
streamlit run app.py

```

* Access the dashboard in your browser at `http://localhost:8501`.

## Web Dashboard (Next.js)

A standalone Next.js 16 version of the dashboard lives in `web/`. It reads the same `Results.db` (read-only) and includes Average/Median Measure switching, shared per-table row limits, and Hardest Subjects Failure Score ranking.

**Requirements:** Node.js 22 LTS (or a current Node.js release supported by Next.js 16), npm, and a populated `Results.db`.

### Development

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:3000`.

### Production

```bash
cd web
npm run build
npm run start
```

Use `PORT=3100 npm run start` to choose a different port. Set `RESULTS_DB_PATH` to override the database location (the app resolves `../Results.db`, `./Results.db`, and `../../Results.db` by default). See [`web/README.md`](web/README.md) for routes, features, architecture, and detailed test instructions.

### Free Deployment (Render)

The repository includes a `Dockerfile`, `.dockerignore`, and `render.yaml` for hosting the Next.js dashboard as a **free Render Docker web service** (no VPS, no credit card). After connecting the repo in Render, either click **New → Blueprint** to apply `render.yaml`, or create a Docker web service manually with Dockerfile `./Dockerfile`, build context `.`, instance type `Free`, region `Singapore`, health check path `/`, and auto-deploy enabled. The SQLite database is baked into the image and opened read-only, so no persistent disk is required. Full steps, cold-start behavior, and the prebuilt-image fallback are in [`web/README.md`](web/README.md#deploy-for-free-on-render-no-vps-no-credit-card).

## Configuration

* **Result Links**: Update the `REGULAR_URLS`, `SUPPLY_URLS`, `MINORS_URLS`, and `HONORS_URLS` dictionaries in `scrape.py` with the specific result URLs for the current batch.

* **PDF Source**: Update `INPUT_PDF_FILE` in `extract.py` if your source file has a different name.

* **Roll Number Ranges**: Modify the `regular_rolls` and `lateral_rolls` ranges in the `__main__` block of `scrape.py` to match the target batch.

* **Scraping Behavior**: Tune retry/backoff/rate-limit constants at the top of `scrape.py` (`MAX_FETCH_RETRIES`, `RETRY_BACKOFF_SECONDS`, `REQUEST_DELAY_SECONDS`). Failed fetches are logged and never misclassified as detained students.

* **Academic Rules**: Credit and degree-class thresholds are named constants at the top of `scrape.py` (for example `REGULAR_CREDIT_THRESHOLD`, `LATERAL_CREDIT_THRESHOLD`, `TRACK_CREDITS_REQUIRED`, `DISTINCTION_MIN_CGPA`).

* **Testing**: Run the Python suite from the repository root with `pytest` (install `pytest` first with `pip install pytest`, or use `uv run pytest`). Web checks are documented in [`web/README.md`](web/README.md) and run from `web/` with `npm test`, `npm run typecheck`, `npm run build`, and `npm run test:e2e`.

## Disclaimer

This tool is for educational and analytical purposes only. Ensure you have the necessary permissions to scrape and store student data. The "Failure Score" and other statistical metrics shown in the dashboards are derived from recorded results and do not reflect official university difficulty ratings.

### Lines of Code
![Lines of Code](https://github.com/msrsaditya/JNTU-Results/blob/main/Lines%20of%20Code.png)
