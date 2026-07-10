# 📚 Study Log

A local, offline-first tracker for a 10-hour daily study routine — dashboard, live timer, heatmap, streaks, charts, and full data export, all running from a handful of static HTML files with zero backend.

![Dashboard](assets/dashboard.png)

## Features

- **Daily dashboard** — pick any date, log sessions per subject, see a live progress ring toward your 10-hour target
- **Live timer** — start/pause/stop a real-time stopwatch per subject; stopping it drops the elapsed hours straight into the log form
- **Start/end notes per session** — capture what you *planned* to study and what you *actually* covered, so progress is visible in hindsight
- **Consistency heatmap** — GitHub-style calendar, colored by how much of the day's target was hit
- **Streak counter** — current and longest streaks of ≥80% days
- **Weekly / monthly / all-time stats** — total hours, average per day, completion rate, session count
- **Charts** — hours per subject and per-subject target completion, plus a 30-day daily-hours trend line
- **Search** — filter all logged sessions by date, subject, or topic keyword
- **Edit / delete** any session, from either page
- **Export / import** as JSON or CSV, with merge or replace-all on import
- **Dark UI**, dense and data-forward, in the spirit of GitHub / Notion

## Screenshots

**Live timer** — times a session in real time and survives a page refresh:

![Live timer](assets/timer.png)

**Stop & log** — hours are pre-filled from the timer, you just add notes:

![Log a session](assets/log-session-modal.png)

**Analytics overview** — stats, heatmap, all in one scroll:

![Analytics overview](assets/analytics-overview.png)

**Heatmap close-up** — 🔴 under 40% · 🟡 40–79% · 🟢 80%+ of the daily target:

![Heatmap](assets/heatmap.png)

**Daily hours trend** and **subject breakdown**:

![Trend chart](assets/trend-chart.png)
![Subject breakdown](assets/subject-breakdown.png)

**Full session log**, searchable and editable:

![Sessions table](assets/sessions-table.png)

> Screenshots use sample data for illustration — a fresh install starts empty.

## Getting started

No install, no server, no build step.

1. Download all files, keeping them in **one folder** (they reference each other by relative path).
2. Double-click `index.html` to open it in your browser.
3. Log your first session — either through **+ Log a session**, or by starting the **Live timer** and hitting **Stop & log** when you're done.
4. Open `data.html` (or the *Data & Analytics* tab) any time to see trends, export a backup, or search old sessions.

Data is stored in the browser's `localStorage`, scoped to that folder. Because of that:

- Always keep the files together in the same folder.
- Use the same browser each time (storage isn't shared across browsers or profiles).
- Avoid private/incognito windows — that storage is wiped on close.
- Export a JSON backup from `data.html` every so often — it's the safety net if browser storage ever gets cleared.

## Project structure

```
study-log/
├── index.html      # Dashboard — date nav, live timer, progress ring, subject cards, session list
├── data.html        # Analytics — heatmap, stats, charts, search, table, export/import
├── style.css         # Shared dark theme
├── app.js            # Shared data layer (storage, CRUD, stats, streaks, export/import)
├── dashboard.js       # Dashboard page logic (incl. the live timer)
├── analytics.js       # Analytics page logic
└── assets/            # Screenshots used in this README
```

## Customizing your routine

Subjects and their daily targets live in one place — the `SUBJECTS` array near the top of `app.js`:

```js
const SUBJECTS = [
  { id: "mathchem",  name: "Math / Chemistry",        target: 3.0, color: "#f0a63e" },
  { id: "physics",   name: "Physics",                 target: 1.5, color: "#6c8eef" },
  { id: "botzoo",    name: "Botany / Zoology",         target: 0.5, color: "#3fb950" },
  { id: "revision",  name: "1st Paper Revision",       target: 2.0, color: "#e0668a" },
  { id: "language",  name: "Bangla / English / ICT",   target: 1.0, color: "#57c7c1" },
  { id: "ctfweb",    name: "CTF / Web Development",    target: 2.0, color: "#b98aef" },
];
```

Edit names, targets, or colors, add/remove subjects, or change `START_DATE` (also in `app.js`) if you want the heatmap to begin on a different day. Existing logged sessions are matched by `id`, so renaming a subject's `id` will orphan old sessions logged under the old id.

## Changelog

### v2 — Live timer
- **Added a live timer** on the dashboard: start/pause/resume/stop per subject, with elapsed time persisted across page refreshes (it stores the real start timestamp, not just a counter).
- **Stop & log** flow: stopping the timer opens the session form with hours pre-filled, so you only need to add your start/end notes.
- **Fixed an "All time" stats edge case**: the analytics page could clip data if the device clock ever fell behind the tracking start date. Ranges are now bounded by the latest of "today" or the newest logged session, so nothing gets silently excluded.

### v1 — Initial release
- Daily dashboard with 10-hour progress ring and per-subject cards
- Session logging with start/end notes
- Consistency heatmap, streak counter
- Weekly/monthly/all-time stats and subject charts
- Search, edit, delete
- JSON/CSV export and import

## Notes

- Fonts (Space Grotesk / Inter / JetBrains Mono) load from Google Fonts when online, with system-font fallbacks — the app still works fully offline.
- All charts and the heatmap are hand-built SVG/CSS, no charting library or CDN dependency required.
