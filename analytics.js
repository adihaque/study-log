(function () {
  "use strict";
  const SL = window.StudyLog;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  let scope = "all"; // week | month | all
  let searchTerm = "";
  let editingId = null;

  function startOfWeek(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() - d.getDay());
    return SL.fmtDate(d);
  }
  function endOfWeek(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + (6 - d.getDay()));
    return SL.fmtDate(d);
  }
  function startOfMonth(dateStr) {
    const d = new Date(dateStr + "T00:00:00");
    return SL.fmtDate(new Date(d.getFullYear(), d.getMonth(), 1));
  }

  // ---------------- Heatmap ----------------
  function buildHeatmap() {
    const sessions = SL.getSessions();
    const lastData = sessions.length ? sessions.reduce((a, s) => (s.date > a ? s.date : a), SL.START_DATE) : SL.START_DATE;
    const today = SL.todayStr();
    const rangeEnd = today > lastData ? today : lastData;

    const gridStart = startOfWeek(SL.START_DATE);
    const gridEnd = endOfWeek(rangeEnd);
    const allDays = SL.dateRange(gridStart, gridEnd);

    const weeks = [];
    for (let i = 0; i < allDays.length; i += 7) weeks.push(allDays.slice(i, i + 7));

    // month labels
    const months = $("#heatmapMonths");
    let monthsHtml = "";
    let lastMonth = "";
    weeks.forEach((w) => {
      const d = new Date(w[0] + "T00:00:00");
      const label = d.toLocaleDateString(undefined, { month: "short" });
      const monthKey = d.getFullYear() + "-" + d.getMonth();
      const show = monthKey !== lastMonth && d.getDate() <= 7;
      lastMonth = show ? monthKey : lastMonth;
      monthsHtml += `<div style="width:15px;font-size:10px;color:var(--text-faint);font-family:var(--font-mono)">${show ? label : ""}</div>`;
    });
    months.innerHTML = monthsHtml;

    const el = $("#heatmap");
    el.innerHTML = weeks
      .map((week) => {
        const cells = week
          .map((date) => {
            if (date < SL.START_DATE) return `<div class="cell" style="opacity:.15;cursor:default"></div>`;
            const future = date > today;
            const status = future ? "none" : SL.getDayStatus(date);
            const colors = { none: "var(--bg-elevated)", low: "var(--red)", mid: "var(--yellow)", high: "var(--green)" };
            const bg = status === "none" ? "var(--bg-elevated)" : colors[status];
            return `<div class="cell${future ? " future" : ""}" data-date="${date}" style="background:${bg};${status !== "none" ? "border-color:transparent" : ""}"></div>`;
          })
          .join("");
        return `<div class="col">${cells}</div>`;
      })
      .join("");

    // tooltip
    const tip = $("#heatTooltip");
    el.addEventListener("mousemove", (e) => {
      const cell = e.target.closest(".cell[data-date]");
      if (!cell) { tip.style.display = "none"; return; }
      const date = cell.dataset.date;
      const total = SL.getDailyTotal(date);
      const pct = SL.getDailyCompletionPct(date);
      tip.innerHTML = `<b>${SL.niceDate(date)}</b><br>${total.toFixed(1)}h logged · ${Math.round(pct)}%`;
      tip.style.display = "block";
      tip.style.left = e.clientX + 14 + "px";
      tip.style.top = e.clientY + 14 + "px";
    });
    el.addEventListener("mouseleave", () => (tip.style.display = "none"));
    el.addEventListener("click", (e) => {
      const cell = e.target.closest(".cell[data-date]");
      if (!cell) return;
      searchTerm = cell.dataset.date;
      $("#searchInput").value = searchTerm;
      renderTable();
      $("#sessionsCard").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // ---------------- Stats ----------------
  function scopeRange() {
    const today = SL.todayStr();
    if (scope === "week") return [startOfWeek(today), today];
    if (scope === "month") return [startOfMonth(today), today];
    return [SL.START_DATE, today > SL.START_DATE ? today : SL.START_DATE];
  }

  function renderStats() {
    const [start, end] = scopeRange();
    const stats = SL.getRangeStats(start, end);
    $("#statTotal").textContent = stats.totalHours.toFixed(1) + "h";
    $("#statAvg").textContent = stats.avgHoursPerDay.toFixed(1) + "h";
    $("#statRate").textContent = Math.round(stats.completionRate) + "%";
    $("#statSessions").textContent = stats.sessionCount;
    $("#statDaysNote").textContent = `${stats.completedDays}/${stats.days} days ≥80% complete`;

    const streaks = SL.computeStreaks();
    $("#streakCurrent").textContent = streaks.current;
    $("#streakLongest").textContent = streaks.longest;

    renderSubjectBars(stats.bySubject, stats.totalHours);
    renderSubjectCompletion(stats);
  }

  function renderSubjectBars(bySubject, totalHours) {
    const maxHrs = Math.max(1, ...SL.SUBJECTS.map((s) => bySubject[s.id] || 0));
    $("#subjectBars").innerHTML = SL.SUBJECTS.map((s) => {
      const v = bySubject[s.id] || 0;
      const w = Math.round((v / maxHrs) * 100);
      return `
      <div class="hbar-row">
        <div class="hbar-label"><span class="dot" style="background:${s.color}"></span>${s.name}</div>
        <div class="hbar-track"><div class="hbar-fill" style="width:${w}%;background:${s.color}"></div></div>
        <div class="hbar-val">${v.toFixed(1)}h</div>
      </div>`;
    }).join("");
  }

  function renderSubjectCompletion(stats) {
    const days = stats.days || 1;
    $("#subjectCompletion").innerHTML = SL.SUBJECTS.map((s) => {
      const target = s.target * days;
      const actual = stats.bySubject[s.id] || 0;
      const pct = target ? Math.min(100, Math.round((actual / target) * 100)) : 0;
      return `
      <div class="hbar-row">
        <div class="hbar-label"><span class="dot" style="background:${s.color}"></span>${s.name}</div>
        <div class="hbar-track"><div class="hbar-fill" style="width:${pct}%;background:${s.color}"></div></div>
        <div class="hbar-val">${pct}%</div>
      </div>`;
    }).join("");
  }

  // ---------------- Trend chart (daily hours, last 30 days) ----------------
  function renderTrend() {
    const today = SL.todayStr();
    const start = SL.addDays(today, -29);
    const first = start < SL.START_DATE ? SL.START_DATE : start;
    const days = SL.dateRange(first, today);
    const w = 700, h = 130, pad = 6;
    const stepX = (w - pad * 2) / Math.max(1, days.length - 1);
    const maxY = SL.DAILY_TARGET;
    const pts = days.map((d, i) => {
      const v = Math.min(maxY, SL.getDailyTotal(d));
      const x = pad + i * stepX;
      const y = h - pad - (v / maxY) * (h - pad * 2);
      return [x, y, d, v];
    });
    const linePath = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(" ");
    const areaPath = `${linePath} L${pts[pts.length - 1][0]},${h - pad} L${pts[0][0]},${h - pad} Z`;
    const targetY = h - pad - (10 / maxY) * (h - pad * 2);

    const svg = `
    <svg viewBox="0 0 ${w} ${h}" width="100%" height="140" preserveAspectRatio="none">
      <defs>
        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f0a63e" stop-opacity=".35"/>
          <stop offset="100%" stop-color="#f0a63e" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <line x1="${pad}" y1="${targetY}" x2="${w - pad}" y2="${targetY}" stroke="#333c56" stroke-dasharray="4 4"/>
      <path d="${areaPath}" fill="url(#trendGrad)" />
      <path d="${linePath}" fill="none" stroke="#f0a63e" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="2.4" fill="#0b0e14" stroke="#f0a63e" stroke-width="1.4"><title>${p[2]}: ${p[3].toFixed(1)}h</title></circle>`).join("")}
    </svg>`;
    $("#trendChart").innerHTML = svg;
    $("#trendRangeLabel").textContent = `${SL.niceDate(first)} — ${SL.niceDate(today)}`;
  }

  // ---------------- Table ----------------
  function renderTable() {
    let sessions = SL.getSessions();
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      sessions = sessions.filter((s) => {
        const subj = SL.subjectById(s.subject).name.toLowerCase();
        return (
          s.date.includes(term) ||
          subj.includes(term) ||
          (s.startNote || "").toLowerCase().includes(term) ||
          (s.endNote || "").toLowerCase().includes(term)
        );
      });
    }
    $("#tableCount").textContent = `${sessions.length} session${sessions.length === 1 ? "" : "s"}`;
    if (!sessions.length) {
      $("#tableBody").innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="ic">🔍</div><p>No sessions match.</p></div></td></tr>`;
      return;
    }
    $("#tableBody").innerHTML = sessions
      .map((s) => {
        const subj = SL.subjectById(s.subject);
        return `<tr>
          <td style="white-space:nowrap;font-family:var(--font-mono);font-size:12px">${s.date}</td>
          <td><span class="pill"><span class="dot" style="background:${subj.color}"></span>${subj.name}</span></td>
          <td style="font-family:var(--font-mono)">${s.hours.toFixed(2)}h</td>
          <td class="note-clip">${escapeHtml(s.startNote) || "—"}</td>
          <td class="note-clip">${escapeHtml(s.endNote) || "—"}</td>
          <td>
            <div class="actions" style="display:flex;gap:6px">
              <button class="btn btn-sm" data-edit="${s.id}" style="width:28px;padding:0">✎</button>
              <button class="btn btn-sm btn-danger" data-del="${s.id}" style="width:28px;padding:0">🗑</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  function escapeHtml(str) {
    if (!str) return "";
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  // ---------------- Edit modal ----------------
  function fillSubjectSelect(sel) {
    sel.innerHTML = SL.SUBJECTS.map((s) => `<option value="${s.id}">${s.name}</option>`).join("");
  }

  function openEdit(session) {
    editingId = session.id;
    $("#e-date").value = session.date;
    $("#e-subject").value = session.subject;
    $("#e-hours").value = session.hours;
    $("#e-start").value = session.startNote;
    $("#e-end").value = session.endNote;
    $("#editOverlay").classList.remove("hidden");
  }
  function closeEdit() {
    $("#editOverlay").classList.add("hidden");
    editingId = null;
  }
  function saveEdit(e) {
    e.preventDefault();
    if (!editingId) return;
    SL.updateSession(editingId, {
      date: $("#e-date").value,
      subject: $("#e-subject").value,
      hours: parseFloat($("#e-hours").value) || 0,
      startNote: $("#e-start").value,
      endNote: $("#e-end").value,
    });
    closeEdit();
    refreshAll();
    toast("Session updated.");
  }

  // ---------------- Import / Export ----------------
  function handleImport(file) {
    if (!file) return;
    const mode = $("#importMode").value;
    const isCSV = /\.csv$/i.test(file.name);
    const p = isCSV ? SL.importCSVFile(file, mode) : SL.importJSONFile(file, mode);
    p.then((n) => { toast(`Imported ${n} session${n === 1 ? "" : "s"}.`); refreshAll(); })
     .catch((err) => toast("Import failed: " + err.message));
  }

  // ---------------- toast ----------------
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function refreshAll() {
    buildHeatmap();
    renderStats();
    renderTrend();
    renderTable();
  }

  function init() {
    fillSubjectSelect($("#e-subject"));

    $$(".chip[data-scope]").forEach((chip) => {
      chip.addEventListener("click", () => {
        $$(".chip[data-scope]").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        scope = chip.dataset.scope;
        renderStats();
      });
    });

    $("#searchInput").addEventListener("input", (e) => {
      searchTerm = e.target.value;
      renderTable();
    });

    $("#tableBody").addEventListener("click", (e) => {
      const editId = e.target.closest("[data-edit]")?.dataset.edit;
      const delId = e.target.closest("[data-del]")?.dataset.del;
      if (editId) {
        const s = SL.getSessions().find((x) => x.id === editId);
        if (s) openEdit(s);
      } else if (delId) {
        if (confirm("Delete this session?")) {
          SL.deleteSession(delId);
          refreshAll();
          toast("Session deleted.");
        }
      }
    });

    $("#editForm").addEventListener("submit", saveEdit);
    $("#editCancel").addEventListener("click", closeEdit);
    $("#editOverlay").addEventListener("click", (e) => { if (e.target.id === "editOverlay") closeEdit(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeEdit(); });

    $("#exportJSON").addEventListener("click", () => SL.exportJSON());
    $("#exportCSV").addEventListener("click", () => SL.exportCSV());
    $("#importFile").addEventListener("change", (e) => {
      handleImport(e.target.files[0]);
      e.target.value = "";
    });

    window.addEventListener("studylog:change", refreshAll);
    refreshAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
