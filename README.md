# 🕒 10-Hour Daily Routine Tracker

A minimalist, high-fidelity local tracking dashboard designed to monitor and log structured study routines. Built entirely with vanilla HTML5, CSS3 variables, and JavaScript, it functions completely client-side—storing historical data directly in the browser via `localStorage`.

---

## 📸 Interface Preview

> **Tip for GitHub:** To display screenshots here, upload your images (e.g., `tracker.png` and `data.png`) to a folder named `screenshots` in this repository, then ensure the links below match.

| Dashboard & Timer (`tracker.html`) | Logged History Database (`data.html`) |
| :---: | :---: |
| ![Tracker Interface](screenshots/tracker.png) | ![Data View Interface](screenshots/data.png) |

---

## 🚀 Features

* **Live Stopwatch Timer:** Start, pause, and reset target focus sessions dynamically.
* **Pre-configured Target Slots:** Hardcoded routines tailored for exact execution:
  * Math / Chemistry — 3.0 Hrs
  * Physics — 1.5 Hrs
  * Botany / Zoology — 0.5 Hrs
  * 1st Paper Revision — 2.0 Hrs
  * Bangla / English / ICT — 1.0 Hr
  * CTF / Web Development — 2.0 Hrs
* **Dual-Stage Descriptions:** Input initial objectives before starting and record actual progress reached upon completion.
* **Manual Date Override:** Calibrated by default to track from **11 July** onward.
* **Notion-Style Dark Aesthetic:** Optimized high-contrast UI reducing eye strain during long nocturnal study or dev cycles.
* **Zero Dependencies:** No servers, no Node modules, no API keys. Fully functional offline.

---

## 🛠️ System Architecture & Data Flow

Because standard local HTML environments restrict background file generation due to sandboxed security protocols, this system communicates through a shared client database context: