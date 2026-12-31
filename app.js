const STORAGE_KEY = "admin_guru_v1";
const STATUS_LIST = ["H", "I", "S", "A"];

const todayISO = () => new Date().toISOString().slice(0, 10);
const currentMonth = () => todayISO().slice(0, 7);

const defaultState = () => ({
  students: [],
  attendance: {}, // { "YYYY-MM-DD": { [studentId]: "H"|"I"|"S"|"A" } }
  grades: {},     // { [studentId]: { tugas: 0, uts: 0, uas: 0 } }
  notes: []       // { id, studentId, date, text }
});

let state = loadState();
let deferredPrompt = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState(), ...JSON.parse(raw) } : defaultState();
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}

function avgGrade(studentId) {
  const g = state.grades[studentId] || { tugas: 0, uts: 0, uas: 0 };
  const vals = [Number(g.tugas) || 0, Number(g.uts) || 0, Number(g.uas) || 0];
  return (vals.reduce((a, b) => a + b, 0) / 3).toFixed(1);
}

function renderStats() {
  const dateVal = document.getElementById("datePicker").value || todayISO();
  const dayMap = state.attendance[dateVal] || {};
  const presentCount = Object.values(dayMap).filter((v) => v === "H").length;

  document.getElementById("statStudents").textContent = state.students.length;
  document.getElementById("statPresent").textContent = presentCount;

  if (!state.students.length) {
    document.getElementById("statAvg").textContent = "0.0";
    return;
  }
  const totalAvg = state.students.reduce((sum, s) => sum + Number(avgGrade(s.id)), 0);
  document.getElementById("statAvg").textContent = (totalAvg / state.students.length).toFixed(1);
}

function renderAttendance() {
  const dateVal = document.getElementById("datePicker").value || todayISO();
  const monthVal = document.getElementById("monthPicker").value || currentMonth();
  const dayMap = state.attendance[dateVal] || {};
  const container = document.getElementById("attendanceList");

  if (!state.students.length) {
    container.innerHTML = '<p class="muted">Belum ada siswa. Tambah siswa di tab Beranda.</p>';
  } else {
    container.innerHTML = state.students
      .map((s) => {
        const current = dayMap[s.id] || "H";
        const pills = STATUS_LIST
          .map(
            (st) =>
              `<button type="button" class="pill ${current === st ? "active" : ""}" data-sid="${s.id}" data-st="${st}">${st}</button>`
          )
          .join("");
        return `
          <div class="student-row">
            <div><strong>${escapeHtml(s.name)}</strong> <span class="muted">(${escapeHtml(s.className)})</span></div>
            <div class="status-pills">${pills}</div>
          </div>
        `;
      })
      .join("");
  }

  // Rekap bulanan
  const datesInMonth = Object.keys(state.attendance).filter((d) => d.startsWith(monthVal));
  const recapBody = document.getElementById("recapBody");
  recapBody.innerHTML = state.students
    .map((s) => {
      const counts = { H: 0, I: 0, S: 0, A: 0 };
      datesInMonth.forEach((d) => {
        const st = state.attendance[d]?.[s.id];
        if (counts[st] !== undefined) counts[st] += 1;
      });
      const total = counts.H + counts.I + counts.S + counts.A;
      const pct = total ? Math.round((counts.H / total) * 100) : 0;
      return `
        <tr>
          <td>${escapeHtml(s.name)}</td>
          <td>${counts.H}</td>
          <td>${counts.I}</td>
          <td>${counts.S}</td>
          <td>${counts.A}</td>
          <td>${pct}%</td>
        </tr>
      `;
    })
    .join("");
}

function renderGrades() {
  const container = document.getElementById("gradesList");
  if (!state.students.length) {
    container.innerHTML = '<p class="muted">Belum ada siswa.</p>';
    return;
  }
  container.innerHTML = state.students
    .map((s) => {
      const g = state.grades[s.id] || { tugas: "", uts: "", uas: "" };
      return `
        <div class="student-row">
          <div class="row-between">
            <strong>${escapeHtml(s.name)}</strong>
            <span>Rata-rata: <strong>${avgGrade(s.id)}</strong></span>
          </div>
          <div class="grade-inputs">
            <input type="number" min="0" max="100" placeholder="Tugas" value="${g.tugas}" data-gid="${s.id}" data-field="tugas" />
            <input type="number" min="0" max="100" placeholder="UTS" value="${g.uts}" data-gid="${s.id}" data-field="uts" />
            <input type="number" min="0" max="100" placeholder="UAS" value="${g.uas}" data-gid="${s.id}" data-field="uas" />
          </div>
        </div>
      `;
    })
    .join("");
}

function renderNotes() {
  const select = document.getElementById("noteStudentSelect");
  select.innerHTML = state.students.length
    ? state.students.map((s) => `<option value="${s.id}">${escapeHtml(s.name)} (${escapeHtml(s.className)})</option>`).join("")
    : '<option value="">Tambah siswa dulu</option>';

  const list = document.getElementById("notesList");
  if (!state.notes.length) {
    list.innerHTML = '<p class="muted">Belum ada catatan guru.</p>';
    return;
  }
  list.innerHTML = state.notes
    .slice()
    .reverse()
    .map((n) => {
      const student = state.students.find((s) => s.id === n.studentId);
      return `
        <div class="note-item">
          <div class="row-between">
            <strong>${escapeHtml(student ? student.name : "Siswa")}</strong>
            <span class="muted">${n.date}</span>
          </div>
          <div>${escapeHtml(n.text)}</div>
        </div>
      `;
    })
    .join("");
}

function renderAll() {
  renderStats();
  renderAttendance();
  renderGrades();
  renderNotes();
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// Event listeners
document.getElementById("datePicker").value = todayISO();
document.getElementById("monthPicker").value = currentMonth();

document.querySelectorAll(".nav-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

document.getElementById("addStudentForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("studentName").value.trim();
  const className = document.getElementById("studentClass").value.trim();
  if (!name || !className) return;
  state.students.push({ id: String(Date.now()), name, className });
  document.getElementById("addStudentForm").reset();
  saveState();
});

document.getElementById("attendanceList").addEventListener("click", (e) => {
  const pill = e.target.closest(".pill");
  if (!pill) return;
  const dateVal = document.getElementById("datePicker").value || todayISO();
  state.attendance[dateVal] = state.attendance[dateVal] || {};
  state.attendance[dateVal][pill.dataset.sid] = pill.dataset.st;
  saveState();
});

document.getElementById("datePicker").addEventListener("change", renderAll);
document.getElementById("monthPicker").addEventListener("change", renderAttendance);

document.getElementById("gradesList").addEventListener("input", (e) => {
  const input = e.target.closest("input[data-gid]");
  if (!input) return;
  const sid = input.dataset.gid;
  state.grades[sid] = state.grades[sid] || { tugas: 0, uts: 0, uas: 0 };
  state.grades[sid][input.dataset.field] = input.value === "" ? 0 : Number(input.value);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderStats();
});

document.getElementById("noteForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const studentId = document.getElementById("noteStudentSelect").value;
  const text = document.getElementById("noteText").value.trim();
  if (!studentId || !text) return;
  state.notes.push({ id: String(Date.now()), studentId, date: todayISO(), text });
  document.getElementById("noteText").value = "";
  saveState();
});

document.getElementById("exportJsonBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `administrasi-guru-${todayISO()}.json`;
  a.click();
});

document.getElementById("importJsonInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const parsed = JSON.parse(await file.text());
  state = { ...defaultState(), ...parsed };
  saveState();
});

document.getElementById("exportCsvBtn").addEventListener("click", () => {
  const monthVal = document.getElementById("monthPicker").value || currentMonth();
  const dates = Object.keys(state.attendance).filter((d) => d.startsWith(monthVal));
  const rows = [["Nama", "Kelas", "H", "I", "S", "A", "Rata-Rata"]];
  state.students.forEach((s) => {
    const c = { H: 0, I: 0, S: 0, A: 0 };
    dates.forEach((d) => {
      const st = state.attendance[d]?.[s.id];
      if (c[st] !== undefined) c[st] += 1;
    });
    rows.push([s.name, s.className, c.H, c.I, c.S, c.A, avgGrade(s.id)]);
  });
  const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `rekap-${monthVal}.csv`;
  a.click();
});

// PWA Install prompt
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  document.getElementById("installBtn").hidden = false;
});

document.getElementById("installBtn").addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  document.getElementById("installBtn").hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

renderAll();
