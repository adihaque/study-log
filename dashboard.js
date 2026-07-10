(function () {
  "use strict";
  const SL = window.StudyLog;
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  let state = {
    date: localStorage.getItem("studyLog.lastDate") || todayOrStart(),
    editingId: null,
  };

  function todayOrStart() {
    const t = SL.todayStr();
    return t < SL.START_DATE ? SL.START_DATE : t;
  }

  // ---------- render: subject grid (static once) ----------
  function buildSubjectGrid() {
    const grid = $("#subjectGrid");
    grid.innerHTML = SL.SUBJECTS.map(
      (s) => `
      <div class="subj-card" data-id="${s.id}" style="--sc:${s.color}">
        <div><span class="dot"></span><span class="name">${s.name}</span></div>
        <div class="nums"><b id="val-${s.id}">0.0</b><span>/ ${s.target}h</span></div>
        <div class="mini-track"><div class="mini-fill" id="fill-${s.id}" style="width:0%"></div></div>
      </div>`
    ).join("");
    grid.addEventListener("click", (e) => {
      const card = e.target.closest(".subj-card");
      if (!card) return;
      openModal({ subject: card.dataset.id });
    });
  }

  function fillSubjectSelect(sel) {
    sel.innerHTML = SL.SUBJECTS.map((s) => `<option value="${s.id}">${s.name} — target ${s.target}h</option>`).join("");
  }

  // ---------- render: date + hero ----------
  function renderDate() {
    $("#datePicker").value = state.date;
    $("#dateLabel").textContent = SL.niceDate(state.date);
    if ($("#dateLabel2")) $("#dateLabel2").textContent = SL.niceDate(state.date);
    localStorage.setItem("studyLog.lastDate", state.date);
    document.title = `Study Log — ${state.date}`;
  }

  function renderHero() {
    const total = SL.getDailyTotal(state.date);
    const pct = SL.getDailyCompletionPct(state.date);
    const target = SL.DAILY_TARGET;
    $("#pctText").textContent = Math.round(pct) + "%";
    $("#barFill").style.width = Math.min(100, pct) + "%";
    $("#hoursDone").textContent = total.toFixed(1);
    $("#hoursTarget").textContent = target.toFixed(1);

    const r = 62, circumference = 2 * Math.PI * r;
    const ring = $("#ringFill");
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference - (Math.min(100, pct) / 100) * circumference;

    let headline, desc;
    if (total <= 0) {
      headline = state.date === SL.todayStr() ? "No hours logged yet today" : "No hours logged this day";
      desc = "Pick a subject below to start your first session.";
    } else if (pct < 40) {
      headline = `<span class="h">${total.toFixed(1)}h</span> logged so far`;
      desc = "Early stretch — keep chipping away at the plan.";
    } else if (pct < 80) {
      headline = `<span class="h">${total.toFixed(1)}h</span> logged, good pace`;
      desc = "Past the halfway mark. A few more sessions to close it out.";
    } else if (pct < 100) {
      headline = `<span class="h">${total.toFixed(1)}h</span> — almost a full day`;
      desc = "So close to the full 10 hours. Finish strong.";
    } else {
      headline = `Full 10 hours complete 🎯`;
      desc = "Routine cleared for this day. Great discipline.";
    }
    $("#heroHeadline").innerHTML = headline;
    $("#heroDesc").textContent = desc;

    const streaks = SL.computeStreaks();
    $("#streakVal").textContent = streaks.current;
    $("#longestVal").textContent = streaks.longest;
  }

  function renderSubjectCards() {
    const bySubj = SL.getDailyBySubject(state.date);
    SL.SUBJECTS.forEach((s) => {
      const v = bySubj[s.id] || 0;
      const pct = Math.min(100, Math.round((v / s.target) * 100));
      $("#val-" + s.id).textContent = v.toFixed(1);
      $("#fill-" + s.id).style.width = pct + "%";
    });
  }

  function renderSessionList() {
    const list = $("#sessionList");
    const sessions = SL.getSessionsByDate(state.date);
    if (!sessions.length) {
      list.innerHTML = `<div class="empty-state"><div class="ic">🗒️</div><p>No sessions logged for this date yet.</p></div>`;
      return;
    }
    list.innerHTML = sessions
      .map((s) => {
        const subj = SL.subjectById(s.subject);
        const time = new Date(s.createdAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
        return `
        <div class="session-row" style="--sc:${subj.color}">
          <div class="tag-dot"></div>
          <div class="body">
            <div class="top-line">
              <span class="subj">${subj.name}</span>
              <span class="hrs">${s.hours.toFixed(2)}h</span>
              <span class="time">logged ${time}</span>
            </div>
            ${s.startNote ? `<div class="note"><b>Start:</b> ${escapeHtml(s.startNote)}</div>` : ""}
            ${s.endNote ? `<div class="note"><b>End:</b> ${escapeHtml(s.endNote)}</div>` : ""}
          </div>
          <div class="actions">
            <button data-edit="${s.id}" title="Edit">✎</button>
            <button data-del="${s.id}" title="Delete">🗑</button>
          </div>
        </div>`;
      })
      .join("");
  }

  function escapeHtml(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
  }

  function renderAll() {
    renderDate();
    renderHero();
    renderSubjectCards();
    renderSessionList();
  }

  // ---------- modal ----------
  function openModal({ subject, session, timerHours } = {}) {
    state.editingId = session ? session.id : null;
    $("#modalTitle").textContent = session ? "Edit session" : "Log a session";
    $("#f-date").value = state.date;
    $("#f-subject").value = subject || (session ? session.subject : SL.SUBJECTS[0].id);
    $("#f-hours").value = session ? session.hours : timerHours != null ? timerHours : "";
    $("#f-start").value = session ? session.startNote : "";
    $("#f-end").value = session ? session.endNote : "";
    $("#deleteBtn").classList.toggle("hidden", !session);
    $("#modalOverlay").classList.remove("hidden");
    if (timerHours != null) $("#f-start").focus(); else $("#f-hours").focus();
  }

  function closeModal() {
    $("#modalOverlay").classList.add("hidden");
    state.editingId = null;
  }

  function saveSession(e) {
    e.preventDefault();
    const date = $("#f-date").value || state.date;
    const subject = $("#f-subject").value;
    const hours = parseFloat($("#f-hours").value);
    const startNote = $("#f-start").value;
    const endNote = $("#f-end").value;
    if (!hours || hours <= 0) {
      toast("Enter a valid number of hours.");
      return;
    }
    if (state.editingId) {
      SL.updateSession(state.editingId, { date, subject, hours, startNote, endNote });
      toast("Session updated.");
    } else {
      SL.addSession({ date, subject, hours, startNote, endNote });
      toast("Session logged.");
    }
    state.date = date;
    closeModal();
    renderAll();
  }

  function deleteCurrentSession() {
    if (!state.editingId) return;
    if (!confirm("Delete this session? This can't be undone.")) return;
    SL.deleteSession(state.editingId);
    toast("Session deleted.");
    closeModal();
    renderAll();
  }

  // ---------- toast ----------
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  // ---------------- Live timer ----------------
  const TIMER_KEY = "studyLog.timer.v1";
  let timerInterval = null;

  function loadTimer() {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      if (!raw) return { subject: SL.SUBJECTS[0].id, startedAt: null, accumulatedMs: 0, running: false };
      return JSON.parse(raw);
    } catch (e) {
      return { subject: SL.SUBJECTS[0].id, startedAt: null, accumulatedMs: 0, running: false };
    }
  }
  function saveTimer(t) {
    localStorage.setItem(TIMER_KEY, JSON.stringify(t));
  }
  let timer = loadTimer();

  function timerElapsedMs() {
    let ms = timer.accumulatedMs;
    if (timer.running && timer.startedAt) ms += Date.now() - new Date(timer.startedAt).getTime();
    return ms;
  }

  function fmtElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(total / 3600)).padStart(2, "0");
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function renderTimer() {
    $("#timerDisplay").textContent = fmtElapsed(timerElapsedMs());
    $("#timerDisplay").classList.toggle("running", timer.running);
    $("#timerSubject").value = timer.subject;
    $("#timerSubject").disabled = timer.running || timer.accumulatedMs > 0;

    const idle = !timer.running && timer.accumulatedMs === 0;
    const paused = !timer.running && timer.accumulatedMs > 0;

    $("#timerStart").classList.toggle("hidden", !idle);
    $("#timerPause").classList.toggle("hidden", !timer.running);
    $("#timerResume").classList.toggle("hidden", !paused);
    $("#timerStop").classList.toggle("hidden", idle);
    $("#timerReset").classList.toggle("hidden", idle);
  }

  function timerTick() {
    if (timer.running) $("#timerDisplay").textContent = fmtElapsed(timerElapsedMs());
  }

  function startTimerLoop() {
    clearInterval(timerInterval);
    timerInterval = setInterval(timerTick, 1000);
  }

  function timerStart() {
    timer.subject = $("#timerSubject").value;
    timer.startedAt = new Date().toISOString();
    timer.running = true;
    saveTimer(timer);
    renderTimer();
    startTimerLoop();
  }
  function timerPause() {
    timer.accumulatedMs = timerElapsedMs();
    timer.startedAt = null;
    timer.running = false;
    saveTimer(timer);
    renderTimer();
    clearInterval(timerInterval);
  }
  function timerResume() {
    timer.startedAt = new Date().toISOString();
    timer.running = true;
    saveTimer(timer);
    renderTimer();
    startTimerLoop();
  }
  function timerReset(silent) {
    if (!silent && !confirm("Discard the running timer without logging it?")) return;
    timer = { subject: timer.subject, startedAt: null, accumulatedMs: 0, running: false };
    saveTimer(timer);
    renderTimer();
    clearInterval(timerInterval);
  }
  function timerStopAndLog() {
    if (timer.running) timerPause();
    const ms = timer.accumulatedMs;
    if (ms < 30000) {
      toast("Timer is under 30 seconds — keep going a bit longer.");
      return;
    }
    const hours = Math.round((ms / 3600000) * 100) / 100;
    openModal({ subject: timer.subject, timerHours: hours });
    timerReset(true);
  }

  function initTimer() {
    fillSubjectSelect($("#timerSubject"));
    renderTimer();
    if (timer.running) startTimerLoop();

    $("#timerStart").addEventListener("click", timerStart);
    $("#timerPause").addEventListener("click", timerPause);
    $("#timerResume").addEventListener("click", timerResume);
    $("#timerStop").addEventListener("click", timerStopAndLog);
    $("#timerReset").addEventListener("click", () => timerReset(false));
  }

  // ---------- wire up ----------
  function init() {
    buildSubjectGrid();
    fillSubjectSelect($("#f-subject"));

    $("#prevDay").addEventListener("click", () => { state.date = SL.addDays(state.date, -1); renderAll(); });
    $("#nextDay").addEventListener("click", () => { state.date = SL.addDays(state.date, 1); renderAll(); });
    $("#datePicker").addEventListener("change", (e) => { state.date = e.target.value; renderAll(); });
    $("#todayBtn").addEventListener("click", () => { state.date = todayOrStart(); renderAll(); });

    $("#logSessionBtn").addEventListener("click", () => openModal());
    $("#modalForm").addEventListener("submit", saveSession);
    $("#cancelBtn").addEventListener("click", closeModal);
    $("#deleteBtn").addEventListener("click", deleteCurrentSession);
    $("#modalOverlay").addEventListener("click", (e) => { if (e.target.id === "modalOverlay") closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

    $("#sessionList").addEventListener("click", (e) => {
      const editId = e.target.closest("[data-edit]")?.dataset.edit;
      const delId = e.target.closest("[data-del]")?.dataset.del;
      if (editId) {
        const session = SL.getSessionsByDate(state.date).find((s) => s.id === editId);
        if (session) openModal({ session });
      } else if (delId) {
        if (confirm("Delete this session?")) {
          SL.deleteSession(delId);
          toast("Session deleted.");
          renderAll();
        }
      }
    });

    window.addEventListener("studylog:change", renderAll);
    initTimer();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
