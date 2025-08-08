// Utilities
const $ = (q) => document.querySelector(q);
const $$ = (q) => document.querySelectorAll(q);

// Elements
const form = $("#todo-form");
const titleInput = $("#title");
const descInput = $("#description");
const prioritySelect = $("#priority");
const deadlineMode = $("#deadline-mode");
const deadlineDate = $("#deadline-date");
const timeSelect = $("#time-select");
const taskList = $("#task-list");
const detailArea = $("#detail-area");
const datetimeElem = $("#datetime");
const filterEl = $("#filter");
const sortEl = $("#sort");
const clearAllBtn = $("#clearAll");

let tasks = JSON.parse(localStorage.getItem("tasks_v2") || "[]");
let selectedTaskId = null;

// Date/time display
function updateDateTime() {
  const now = new Date();
  datetimeElem.textContent = now.toLocaleString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
setInterval(updateDateTime, 1000);
updateDateTime();

// deadline mode toggle
deadlineMode.addEventListener("change", () => {
  const m = deadlineMode.value;
  deadlineDate.style.display =
    m === "date" || m === "date_time" ? "inline-block" : "none";
  timeSelect.style.display = m === "date_time" ? "inline-block" : "none";
});

// Save & load
function save() {
  localStorage.setItem("tasks_v2", JSON.stringify(tasks));
}

// Create DOM for task
function render() {
  taskList.innerHTML = "";
  const mode = filterEl.value;
  let out = tasks.slice();

  if (mode === "pending") out = out.filter((t) => !t.done);
  if (mode === "done") out = out.filter((t) => t.done);

  if (sortEl.value === "priority") {
    const order = { high: 0, medium: 1, low: 2 };
    out.sort((a, b) => order[a.priority] - order[b.priority]);
  } else {
    out.sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline) : new Date(8640000000000000);
      const db = b.deadline ? new Date(b.deadline) : new Date(8640000000000000);
      return da - db;
    });
  }
  // pastikan yang done di bawah
  out.sort((a, b) => Number(a.done) - Number(b.done));

  out.forEach((t) => {
    const li = document.createElement("li");
    li.className = "task-item enter";
    li.dataset.id = t.id;

    const left = document.createElement("div");
    left.className = "left";
    left.innerHTML = `
      <h3 class="task-title" style="${
        t.done ? "text-decoration: line-through; opacity: 0.6;" : ""
      }">
    ${escapeHtml(t.title)}</h3>
  <p class="task-desc" style="${t.done ? "opacity: 0.6;" : ""}">${escapeHtml(
      t.description || ""
    )}</p>
      <div class="meta">
        <span class="chip ${t.priority}">${t.priority}</span>
        ${
          t.deadline
            ? `<span class="deadline ${
                new Date(t.deadline) < new Date() && !t.done ? "overdue" : ""
              }">${formatDateTime(t.deadline)}</span>`
            : ""
        }
      </div>
    `;
    li.appendChild(left);

    const actions = document.createElement("div");
    actions.className = "actions";
    const doneBtn = document.createElement("button");
    doneBtn.textContent = t.done ? "↺" : "✔";
    doneBtn.title = t.done ? "Mark as not done" : "Mark as done";
    const viewBtn = document.createElement("button");
    viewBtn.textContent = "";
    viewBtn.title = "Lihat / Pomodoro";
    const delBtn = document.createElement("button");
    delBtn.textContent = "🗑";
    delBtn.title = "Hapus";
    actions.append(doneBtn, viewBtn, delBtn);
    li.appendChild(actions);

    // events
    li.addEventListener("click", (e) => {
      if (e.target === doneBtn || e.target === viewBtn || e.target === delBtn)
        return; // avoid when clicking buttons
      selectTask(t.id);
    });
    viewBtn.addEventListener("click", () => selectTask(t.id));
    doneBtn.addEventListener("click", () => {
      t.done = !t.done;
      save();
      render();
    });
    delBtn.addEventListener("click", () => {
      li.classList.add("leaving");
      setTimeout(() => {
        tasks = tasks.filter((x) => x.id !== t.id);
        if (selectedTaskId === t.id) selectedTaskId = null;
        save();
        render();
      }, 280);
    });

    taskList.appendChild(li);
  });
}

// Helpers
function escapeHtml(s) {
  return (s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
function formatDateTime(v) {
  if (!v) return "";
  const d = new Date(v);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Add task
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;
  const desc = descInput.value.trim();
  const priority = prioritySelect.value;
  let deadline = null;
  if (deadlineMode.value === "date" && deadlineDate.value) {
    deadline = deadlineDate.value + "T00:00:00";
  }
  if (deadlineMode.value === "date_time" && deadlineDate.value) {
    deadline = deadlineDate.value + "T" + (timeSelect.value || "00:00") + ":00";
  }
  const newTask = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    title,
    description: desc,
    priority,
    deadline,
    done: false,
    pomodoro: {
      state: "stopped",
      session: 0,
      mode: "work",
      remaining: 30 * 60,
    },
  };
  tasks.push(newTask);
  save();
  render();
  form.reset();
  deadlineMode.value = "none";
  deadlineDate.style.display = "none";
  timeSelect.style.display = "none";
});

// select task and render detail/pomodoro controls
function selectTask(id) {
  selectedTaskId = id;
  const t = tasks.find((x) => x.id === id);
  if (!t) return;
  renderDetail(t);
}

// render detail area with pomodoro
function renderDetail(t) {
  detailArea.innerHTML = "";
  const box = document.createElement("div");
  box.style.display = "flex";
  box.style.flexDirection = "column";
  box.style.gap = "10px";

  const title = document.createElement("h3");
  title.textContent = t.title;
  title.style.margin = "0";
  const desc = document.createElement("p");
  desc.textContent = t.description || "Tidak ada deskripsi";
  desc.style.margin = "0";
  desc.style.color = "var(--muted)";
  const meta = document.createElement("div");
  meta.className = "meta";
  meta.style.marginTop = "6px";
  meta.innerHTML = `
    <span class="chip ${t.priority}">${t.priority}</span>
    ${
      t.deadline
        ? `<span class="deadline ${
            new Date(t.deadline) < new Date() && !t.done ? "overdue" : ""
          }">${formatDateTime(t.deadline)}</span>`
        : ""
    }
  `;

  // Pomodoro UI
  const pomo = document.createElement("div");
  pomo.className = "pomodoro";
  const timer = document.createElement("div");
  timer.className = "timer";
  timer.textContent = formatSeconds(t.pomodoro.remaining);
  const info = document.createElement("div");
  info.textContent = `Sesi: ${t.pomodoro.session}`;
  const controls = document.createElement("div");
  controls.className = "pom-controls";
  const startBtn = document.createElement("button");
  startBtn.className = "tiny btn-start";
  startBtn.textContent = t.pomodoro.state === "running" ? "Pause" : "Start";
  const stopBtn = document.createElement("button");
  stopBtn.className = "tiny btn-stop";
  stopBtn.textContent = "Stop";
  const skipBtn = document.createElement("button");
  skipBtn.className = "tiny btn-skip";
  skipBtn.textContent = "Skip";

  controls.append(startBtn, stopBtn, skipBtn);
  pomo.append(timer, info, controls);

  box.append(title, desc, meta, pomo);
  detailArea.appendChild(box);

  // local timer reference
  if (t._interval) clearInterval(t._interval);

  startBtn.onclick = () => {
    if (t.pomodoro.state === "running") {
      // pause
      t.pomodoro.state = "paused";
      startBtn.textContent = "Start";
      clearInterval(t._interval);
      delete t._interval;
      save();
    } else {
      // start
      t.pomodoro.state = "running";
      startBtn.textContent = "Pause";
      const tick = () => {
        if (t.pomodoro.remaining > 0) {
          t.pomodoro.remaining--;
          timer.textContent = formatSeconds(t.pomodoro.remaining);
        } else {
          clearInterval(t._interval);
          delete t._interval;
          t.pomodoro.state = "stopped";
          if (t.pomodoro.mode === "work") {
            t.pomodoro.session = (t.pomodoro.session || 0) + 1;
            t.pomodoro.mode =
              t.pomodoro.session % 4 === 0 ? "long_break" : "break";
            t.pomodoro.remaining =
              t.pomodoro.mode === "long_break" ? 15 * 60 : 5 * 60;
            notify(
              "Sesi kerja selesai",
              `Tugas: ${t.title} — waktunya istirahat (${t.pomodoro.mode})`
            );
          } else {
            t.pomodoro.mode = "work";
            t.pomodoro.remaining = 30 * 60;
            notify("Istirahat selesai", `Kembali kerja: ${t.title}`);
          }
          save();
          renderDetail(t);
          render();
          return;
        }
        save();
      };
      t._interval = setInterval(tick, 1000);
    }
    save();
    renderDetail(t);
    render();
  };

  stopBtn.onclick = () => {
    if (t._interval) clearInterval(t._interval);
    delete t._interval;
    t.pomodoro.state = "stopped";
    t.pomodoro.remaining = 30 * 60;
    save();
    renderDetail(t);
    render();
  };

  skipBtn.onclick = () => {
    if (t._interval) {
      clearInterval(t._interval);
      delete t._interval;
    }
    if (t.pomodoro.mode === "work") {
      t.pomodoro.session = (t.pomodoro.session || 0) + 1;
      t.pomodoro.mode = t.pomodoro.session % 4 === 0 ? "long_break" : "break";
      t.pomodoro.remaining =
        t.pomodoro.mode === "long_break" ? 15 * 60 : 10 * 60;
    } else {
      t.pomodoro.mode = "work";
      t.pomodoro.remaining = 30 * 60;
    }
    t.pomodoro.state = "stopped";
    save();
    renderDetail(t);
    render();
  };

  if (t.pomodoro.state === "running") {
    if (t._interval) clearInterval(t._interval);
    t._interval = setInterval(() => {
      if (t.pomodoro.remaining > 0) {
        t.pomodoro.remaining--;
        timer.textContent = formatSeconds(t.pomodoro.remaining);
        save();
      } else {
        clearInterval(t._interval);
        delete t._interval;
        renderDetail(t);
        render();
      }
    }, 1000);
  }
}

function formatSeconds(s) {
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return String(mm).padStart(2, "0") + ":" + String(ss).padStart(2, "0");
}

// select first task by default
function autoSelect() {
  if (!selectedTaskId && tasks.length) selectTask(tasks[0].id);
}

// notifications (browser)
function notify(title, body) {
  if (Notification && Notification.permission === "granted") {
    new Notification(title, { body });
  } else if (Notification && Notification.permission !== "denied") {
    Notification.requestPermission().then((p) => {
      if (p === "granted") new Notification(title, { body });
    });
  }
}

// helpers format
function checkDeadlines() {
  const now = new Date();
  tasks.forEach((t) => {
    if (t.deadline && !t.done) {
      const d = new Date(t.deadline);
      const diff = d - now;
      if (diff <= 0)
        notify("Deadline lewat", `Tugas "${t.title}" sudah lewat deadline`);
      else if (diff <= 1000 * 60 * 60 * 24)
        notify("Deadline dekat", `Deadline ${t.title} kurang dari 24 jam`);
    }
  });
}

// event listeners
filterEl.addEventListener("change", render);
sortEl.addEventListener("change", render);
clearAllBtn.addEventListener("click", () => {
  if (confirm("Hapus semua tugas?")) {
    tasks = [];
    save();
    render();
    detailArea.innerHTML =
      "Pilih tugas untuk lihat detail dan kontrol Pomodoro.";
  }
});

// initial
render();
autoSelect();
checkDeadlines();
setInterval(checkDeadlines, 1000 * 60 * 5);

window.addEventListener("beforeunload", () => {
  tasks.forEach((t) => {
    if (t._interval) clearInterval(t._interval);
    delete t._interval;
  });
  save();
});
