/* =========================================================
   Study Log — core data layer (shared by index.html & data.html)
   Storage: localStorage, key STORAGE_KEY, plain JSON.
   ========================================================= */
(function (global) {
  "use strict";

  const STORAGE_KEY = "studyLog.sessions.v1";
  const START_DATE = "2026-07-11"; // tracking begins here

  const SUBJECTS = [
    { id: "mathchem",  name: "Math / Chemistry",        target: 3.0, color: "#f0a63e" },
    { id: "physics",   name: "Physics",                 target: 1.5, color: "#6c8eef" },
    { id: "botzoo",    name: "Botany / Zoology",         target: 0.5, color: "#3fb950" },
    { id: "revision",  name: "1st Paper Revision",       target: 2.0, color: "#e0668a" },
    { id: "language",  name: "Bangla / English / ICT",   target: 1.0, color: "#57c7c1" },
    { id: "ctfweb",    name: "CTF / Web Development",    target: 2.0, color: "#b98aef" },
  ];
  const DAILY_TARGET = SUBJECTS.reduce((s, x) => s + x.target, 0); // 10.0

  // ---------- low level storage ----------
  function loadAll() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error("StudyLog: failed to parse storage", e);
      return [];
    }
  }

  function saveAll(sessions) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    global.dispatchEvent(new CustomEvent("studylog:change"));
  }

  function uid() {
    return "s_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  // ---------- CRUD ----------
  function addSession({ date, subject, hours, startNote, endNote }) {
    const sessions = loadAll();
    const now = new Date().toISOString();
    const s = {
      id: uid(),
      date,
      subject,
      hours: Math.round(Number(hours) * 100) / 100,
      startNote: (startNote || "").trim(),
      endNote: (endNote || "").trim(),
      createdAt: now,
      updatedAt: now,
    };
    sessions.push(s);
    saveAll(sessions);
    return s;
  }

  function updateSession(id, patch) {
    const sessions = loadAll();
    const idx = sessions.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const merged = { ...sessions[idx], ...patch, updatedAt: new Date().toISOString() };
    if (patch.hours !== undefined) merged.hours = Math.round(Number(patch.hours) * 100) / 100;
    sessions[idx] = merged;
    saveAll(sessions);
    return merged;
  }

  function deleteSession(id) {
    const sessions = loadAll().filter((s) => s.id !== id);
    saveAll(sessions);
  }

  function getSessions() {
    return loadAll().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || "").localeCompare(a.createdAt || "")));
  }

  function getSessionsByDate(date) {
    return loadAll()
      .filter((s) => s.date === date)
      .sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
  }

  // ---------- derived stats ----------
  function subjectById(id) {
    return SUBJECTS.find((s) => s.id === id) || { id, name: id, target: 0, color: "#888" };
  }

  function getDailyTotal(date) {
    return getSessionsByDate(date).reduce((sum, s) => sum + s.hours, 0);
  }

  function getDailyBySubject(date) {
    const map = {};
    SUBJECTS.forEach((s) => (map[s.id] = 0));
    getSessionsByDate(date).forEach((s) => {
      map[s.subject] = (map[s.subject] || 0) + s.hours;
    });
    return map;
  }

  function getDailyCompletionPct(date) {
    const total = getDailyTotal(date);
    return Math.min(100, Math.round((total / DAILY_TARGET) * 1000) / 10);
  }

  // status bucket used for heatmap coloring
  function getDayStatus(date) {
    const pct = getDailyCompletionPct(date);
    if (pct <= 0) return "none";
    if (pct < 40) return "low";
    if (pct < 80) return "mid";
    return "high";
  }

  function dateRange(start, end) {
    const out = [];
    let d = new Date(start + "T00:00:00");
    const e = new Date(end + "T00:00:00");
    while (d <= e) {
      out.push(fmtDate(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  function fmtDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function todayStr() {
    return fmtDate(new Date());
  }

  // latest day that matters for "all time" views: the newest logged session,
  // or today, whichever is later — never clipped by START_DATE or an
  // out-of-sync system clock.
  function lastTrackedDate() {
    const sessions = loadAll();
    const latest = sessions.length ? sessions.reduce((a, s) => (s.date > a ? s.date : a), START_DATE) : START_DATE;
    const today = todayStr();
    return today > latest ? today : latest;
  }

  function addDays(dateStr, n) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + n);
    return fmtDate(d);
  }

  function niceDate(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric" });
  }

  // aggregate stats over an inclusive date range
  function getRangeStats(startDate, endDate) {
    const sessions = loadAll().filter((s) => s.date >= startDate && s.date <= endDate);
    const days = dateRange(startDate, endDate);
    const totalHours = sessions.reduce((s, x) => s + x.hours, 0);
    const bySubject = {};
    SUBJECTS.forEach((s) => (bySubject[s.id] = 0));
    sessions.forEach((s) => (bySubject[s.subject] = (bySubject[s.subject] || 0) + s.hours));

    const daysWithData = new Set(sessions.map((s) => s.date)).size;
    const completedDays = days.filter((d) => getDailyCompletionPct(d) >= 80).length;
    const targetTotal = DAILY_TARGET * days.length;

    return {
      startDate, endDate,
      days: days.length,
      totalHours: round1(totalHours),
      avgHoursPerDay: round1(totalHours / days.length),
      avgHoursPerActiveDay: daysWithData ? round1(totalHours / daysWithData) : 0,
      completionRate: targetTotal ? Math.round((totalHours / targetTotal) * 1000) / 10 : 0,
      completedDays,
      daysWithData,
      bySubject,
      sessionCount: sessions.length,
    };
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  // streaks: consecutive days (ending today, going backward) with completion >= 80%
  function computeStreaks(threshold = 80) {
    const sessions = loadAll();
    if (!sessions.length) return { current: 0, longest: 0 };
    const allDates = Array.from(new Set(sessions.map((s) => s.date))).sort();
    const first = allDates[0];
    const last = todayStr() > allDates[allDates.length - 1] ? todayStr() : allDates[allDates.length - 1];
    const full = dateRange(first < START_DATE ? first : START_DATE, last);

    let longest = 0, run = 0;
    const hits = full.map((d) => getDailyCompletionPct(d) >= threshold);
    hits.forEach((h) => {
      run = h ? run + 1 : 0;
      if (run > longest) longest = run;
    });

    // current streak: walk backward from today (or last tracked day) while hit
    let current = 0;
    for (let i = full.length - 1; i >= 0; i--) {
      const d = full[i];
      if (d > todayStr()) continue;
      if (getDailyCompletionPct(d) >= threshold) current++;
      else break;
    }
    return { current, longest };
  }

  // ---------- export / import ----------
  function exportJSON() {
    const data = { exportedAt: new Date().toISOString(), subjects: SUBJECTS, sessions: loadAll() };
    downloadBlob(JSON.stringify(data, null, 2), `study-log-${todayStr()}.json`, "application/json");
  }

  function exportCSV() {
    const rows = [["id", "date", "subject", "subject_name", "hours", "start_note", "end_note", "created_at", "updated_at"]];
    getSessions().forEach((s) => {
      rows.push([
        s.id, s.date, s.subject, subjectById(s.subject).name, s.hours,
        csvEscape(s.startNote), csvEscape(s.endNote), s.createdAt, s.updatedAt,
      ]);
    });
    const csv = rows.map((r) => r.join(",")).join("\n");
    downloadBlob(csv, `study-log-${todayStr()}.csv`, "text/csv");
  }

  function csvEscape(v) {
    if (v == null) return "";
    const s = String(v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importJSONFile(file, mode = "merge") {
    return file.text().then((text) => {
      const data = JSON.parse(text);
      const incoming = Array.isArray(data) ? data : Array.isArray(data.sessions) ? data.sessions : [];
      if (!incoming.length) throw new Error("No sessions found in file.");
      let sessions = mode === "replace" ? [] : loadAll();
      const existingIds = new Set(sessions.map((s) => s.id));
      incoming.forEach((s) => {
        if (!s.id || existingIds.has(s.id)) s = { ...s, id: uid() };
        sessions.push({
          id: s.id,
          date: s.date,
          subject: s.subject,
          hours: Number(s.hours) || 0,
          startNote: s.startNote || "",
          endNote: s.endNote || "",
          createdAt: s.createdAt || new Date().toISOString(),
          updatedAt: s.updatedAt || new Date().toISOString(),
        });
      });
      saveAll(sessions);
      return incoming.length;
    });
  }

  function importCSVFile(file, mode = "merge") {
    return file.text().then((text) => {
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length);
      if (lines.length < 2) throw new Error("CSV appears empty.");
      const header = parseCSVLine(lines[0]).map((h) => h.trim().toLowerCase());
      const idx = (name) => header.indexOf(name);
      let sessions = mode === "replace" ? [] : loadAll();
      const existingIds = new Set(sessions.map((s) => s.id));
      let count = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCSVLine(lines[i]);
        if (!cols.length) continue;
        let id = idx("id") >= 0 ? cols[idx("id")] : "";
        if (!id || existingIds.has(id)) id = uid();
        existingIds.add(id);
        sessions.push({
          id,
          date: cols[idx("date")] || todayStr(),
          subject: cols[idx("subject")] || SUBJECTS[0].id,
          hours: Number(cols[idx("hours")]) || 0,
          startNote: idx("start_note") >= 0 ? cols[idx("start_note")] : "",
          endNote: idx("end_note") >= 0 ? cols[idx("end_note")] : "",
          createdAt: idx("created_at") >= 0 && cols[idx("created_at")] ? cols[idx("created_at")] : new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
        count++;
      }
      saveAll(sessions);
      return count;
    });
  }

  function parseCSVLine(line) {
    const out = [];
    let cur = "", inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (inQuotes) {
        if (c === '"') {
          if (line[i + 1] === '"') { cur += '"'; i++; } else { inQuotes = false; }
        } else cur += c;
      } else {
        if (c === '"') inQuotes = true;
        else if (c === ",") { out.push(cur); cur = ""; }
        else cur += c;
      }
    }
    out.push(cur);
    return out;
  }

  global.StudyLog = {
    STORAGE_KEY, START_DATE, SUBJECTS, DAILY_TARGET,
    addSession, updateSession, deleteSession,
    getSessions, getSessionsByDate,
    subjectById, getDailyTotal, getDailyBySubject, getDailyCompletionPct, getDayStatus,
    dateRange, fmtDate, todayStr, addDays, niceDate, lastTrackedDate,
    getRangeStats, computeStreaks,
    exportJSON, exportCSV, importJSONFile, importCSVFile,
  };
})(window);
