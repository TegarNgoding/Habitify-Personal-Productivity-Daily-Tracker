// ==========================================
// 1. DATA STORAGE & SUPABASE ENGINE
// ==========================================
const DEFAULT_HABITS_DATA = {
  activities: [],
  wajibTemplates: [],
  notes: [],
  schedules: [],
  todos: [],
  schoolTasks: [],
};

let habitsData = structuredClone(DEFAULT_HABITS_DATA);
let isCloudReady = false;
let hasCloudLoadError = false;
let isSavingToCloud = false;
let currentTodoFilter = "all";
let currentSchoolFilter = "all";

const categoryConfig = {
  Ibadah: {
    icon: "fa-solid fa-hands-praying",
    color: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  Belajar: {
    icon: "fa-solid fa-book-open",
    color: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  },
  Bekerja: {
    icon: "fa-solid fa-briefcase",
    color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
  },
  Olahraga: {
    icon: "fa-solid fa-dumbbell",
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
  Hiburan: {
    icon: "fa-solid fa-gamepad",
    color: "text-purple-400 bg-purple-500/10 border-purple-500/20",
  },
  Kesehatan: {
    icon: "fa-solid fa-heart-pulse",
    color: "text-rose-400 bg-rose-500/10 border-rose-500/20",
  },
  Sosial: {
    icon: "fa-solid fa-users",
    color: "text-teal-400 bg-teal-500/10 border-teal-500/20",
  },
  Lainnya: {
    icon: "fa-solid fa-ellipsis",
    color: "text-slate-400 bg-slate-500/10 border-slate-500/20",
  },
};

function getCategoryMeta(cat) {
  return categoryConfig[cat] || categoryConfig["Lainnya"];
}

function getLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

let currentDate = getLocalDateString();

function normalizeHabitsData(raw) {
  const safe = raw && typeof raw === "object" ? raw : {};
  return {
    activities: Array.isArray(safe.activities) ? safe.activities : [],
    wajibTemplates: Array.isArray(safe.wajibTemplates)
      ? safe.wajibTemplates
      : [],
    notes: Array.isArray(safe.notes) ? safe.notes : [],
    schedules: Array.isArray(safe.schedules) ? safe.schedules : [],
    todos: Array.isArray(safe.todos) ? safe.todos : [],
    schoolTasks: Array.isArray(safe.schoolTasks) ? safe.schoolTasks : [],
  };
}

function updateSyncStatusUI(state, text) {
  const badge = document.getElementById("cloudSyncBadge");
  const dot = document.getElementById("cloudSyncDot");
  const label = document.getElementById("cloudSyncLabel");
  const sidebarText = document.getElementById("sidebarSyncText");

  if (!badge || !dot || !label) return;

  badge.className =
    "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ";
  dot.className = "w-1.5 h-1.5 rounded-full ";

  if (state === "synced") {
    badge.className +=
      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20";
    dot.className += "bg-emerald-400";
    label.innerText = text || "Tersinkron";
    if (sidebarText) {
      sidebarText.innerText = "Aktif";
      sidebarText.className = "text-emerald-400 font-bold";
    }
  } else if (state === "syncing") {
    badge.className += "bg-amber-500/10 text-amber-400 border-amber-500/20";
    dot.className += "bg-amber-400 animate-ping";
    label.innerText = text || "Menyimpan...";
    if (sidebarText) {
      sidebarText.innerText = "Menyimpan...";
      sidebarText.className = "text-amber-400 font-bold";
    }
  } else {
    badge.className +=
      "bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20";
    dot.className += "bg-rose-400";
    label.innerText = text || "Mode Offline";
    if (sidebarText) {
      sidebarText.innerText = "Offline";
      sidebarText.className = "text-rose-400 font-bold";
    }
  }
}

// ==========================================
// 2. INISIALISASI UTAMA & REAL-TIME ENGINE
// ==========================================
document.addEventListener("DOMContentLoaded", async () => {
  try {
    initTheme();

    // Muat cadangan lokal dulu agar layar langsung tampil cepat
    const cachedBackup =
      localStorage.getItem("habitsData_backup") ||
      localStorage.getItem("habitsData");
    if (cachedBackup) {
      try {
        habitsData = normalizeHabitsData(JSON.parse(cachedBackup));
      } catch (e) {
        console.warn("Backup lokal tidak valid:", e);
      }
    }

    // Ambil data terbaru dari Supabase Cloud
    await loadDataFromSupabase();

    // Migrasi struktur schoolTasks lama ke struktur baru
    let didMigrate = false;
    if (habitsData.schoolTasks.length > 0) {
      habitsData.schoolTasks = habitsData.schoolTasks.map((t) => {
        if (t.text && !t.task) {
          didMigrate = true;
          return {
            id:
              t.id ||
              "school_" + Date.now() + Math.random().toString(36).slice(2, 6),
            subject: t.subject || "Umum",
            category: t.category || "PR / Latihan",
            priority: t.priority || "medium",
            task: t.text,
            deadline: t.deadline || "",
            deadlineTime: t.deadlineTime || "",
            notes: t.notes || "",
            isDone: Boolean(t.isDone),
            createdAt: t.createdAt || Date.now(),
          };
        }
        return {
          id:
            t.id ||
            "school_" + Date.now() + Math.random().toString(36).slice(2, 6),
          subject: t.subject || "Umum",
          category: t.category || "PR / Latihan",
          priority: t.priority || "medium",
          task: t.task || "",
          deadline: t.deadline || "",
          deadlineTime: t.deadlineTime || "",
          notes: t.notes || "",
          isDone: Boolean(t.isDone),
          createdAt: t.createdAt || Date.now(),
        };
      });
    }

    const realToday = getLocalDateString();
    currentDate = realToday;

    const picker = document.getElementById("globalDatePicker");
    if (picker) picker.value = currentDate;
    updateDateDisplay();

    const createdWajib = generateWajibTasksForDate(currentDate, false);
    if ((didMigrate || createdWajib) && !hasCloudLoadError) {
      await saveData();
    }

    setupEventListeners();
    setupNoteEventListeners();
    setupSidebarEvents();
    setupSchedulerEventListeners();
    setupSchoolTaskEventListeners();

    renderApp();

    // Real-time listener: Sinkronisasi otomatis antar perangkat
    if (window.supabaseClient) {
      window.supabaseClient
        .channel("public:user_data")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "user_data" },
          (payload) => {
            if (isSavingToCloud) return;
            if (
              payload.new &&
              payload.new.user_identifier === "default_user" &&
              payload.new.payload
            ) {
              habitsData = normalizeHabitsData(payload.new.payload);
              localStorage.setItem(
                "habitsData_backup",
                JSON.stringify(habitsData),
              );
              renderApp();
              updateSyncStatusUI("synced", "Tersinkron");
            }
          },
        )
        .subscribe();
    }

    setInterval(() => {
      updateLiveClock();
      const latestToday = getLocalDateString();
      if (
        picker &&
        picker.value === latestToday &&
        currentDate !== latestToday
      ) {
        currentDate = latestToday;
        picker.value = currentDate;
        updateDateDisplay();
        if (generateWajibTasksForDate(currentDate, false)) {
          saveData();
        }
        renderApp();
      }
      renderLiveDashboardDisplay();
    }, 1000);

    switchTab("dashboard");
  } catch (error) {
    console.error("Initialization error:", error);
  }
});

// Ambil data dari Supabase secara aman
async function loadDataFromSupabase() {
  if (!window.supabaseClient) {
    hasCloudLoadError = true;
    updateSyncStatusUI("error", "Client Error");
    return;
  }

  updateSyncStatusUI("syncing", "Memuat...");

  const { data, error } = await window.supabaseClient
    .from("user_data")
    .select("payload")
    .eq("user_identifier", "default_user")
    .maybeSingle();

  if (error) {
    console.error("Gagal mengambil data dari Supabase:", error);
    hasCloudLoadError = true;
    updateSyncStatusUI("error", "Offline / Gagal");
    return;
  }

  hasCloudLoadError = false;
  isCloudReady = true;

  if (data && data.payload) {
    habitsData = normalizeHabitsData(data.payload);
    localStorage.setItem("habitsData_backup", JSON.stringify(habitsData));
    updateSyncStatusUI("synced", "Tersinkron");
  } else {
    // Baris 'default_user' belum ada di Supabase -> buat baris awal menggunakan UPSERT
    await saveData(true);
  }
}

// Simpan data ke Supabase menggunakan UPSERT
async function saveData(forceInit = false) {
  // Selalu simpan cadangan lokal secara instan
  localStorage.setItem("habitsData_backup", JSON.stringify(habitsData));

  // Jangan menimpa cloud jika saat awal load terjadi error jaringan
  if (hasCloudLoadError && !forceInit) {
    updateSyncStatusUI("error", "Lokal (Offline)");
    return;
  }

  if (!window.supabaseClient) return;

  isSavingToCloud = true;
  updateSyncStatusUI("syncing", "Menyimpan...");

  try {
    const { error } = await window.supabaseClient.from("user_data").upsert(
      {
        user_identifier: "default_user",
        payload: habitsData,
      },
      { onConflict: "user_identifier" },
    );

    if (error) {
      console.error("Gagal menyimpan ke Supabase:", error);
      updateSyncStatusUI("error", "Gagal Simpan");
      showToast("Gagal menyimpan ke cloud. Tersimpan di lokal.");
    } else {
      hasCloudLoadError = false;
      isCloudReady = true;
      updateSyncStatusUI("synced", "Tersinkron");
    }
  } catch (err) {
    console.error("Network error saat menyimpan:", err);
    updateSyncStatusUI("error", "Offline");
  } finally {
    setTimeout(() => {
      isSavingToCloud = false;
    }, 1200);
  }
}

window.manualSyncCloud = async function () {
  showToast("Menyinkronkan data dengan Supabase...");
  if (hasCloudLoadError) {
    await loadDataFromSupabase();
    renderApp();
  } else {
    await saveData(true);
  }
};

function updateDateDisplay() {
  const options = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  const dateObj = new Date(currentDate + "T00:00:00");
  const dateTextEl = document.getElementById("currentDateText");
  if (dateTextEl)
    dateTextEl.innerText = dateObj.toLocaleDateString("id-ID", options);

  const todoDateLabel = document.getElementById("todoDateLabel");
  if (todoDateLabel) {
    todoDateLabel.innerText = dateObj.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
}

function updateLiveClock() {
  const now = new Date();
  const timeStr = now.toTimeString().split(" ")[0];
  const clockEl = document.getElementById("liveClockText");
  if (clockEl) clockEl.innerText = timeStr;
}

function generateWajibTasksForDate(date, shouldSave = true) {
  if (!habitsData.wajibTemplates || habitsData.wajibTemplates.length === 0)
    return false;
  let added = false;
  habitsData.wajibTemplates.forEach((template) => {
    const exists = habitsData.activities.some(
      (act) =>
        act.type === "Wajib" && act.name === template.name && act.date === date,
    );
    if (!exists) {
      habitsData.activities.push({
        id: "act_" + Date.now() + Math.random().toString(36).slice(2, 6),
        date: date,
        name: template.name,
        category: template.category || "Belajar",
        type: "Wajib",
        targetMin: template.targetMin || 0,
        completedMin: 0,
        isDone: false,
        isDisabled: template.isDisabled || false,
        startTime: template.startTime || "",
        endTime: template.endTime || "",
        desc: template.desc || "",
      });
      added = true;
    }
  });
  if (added && shouldSave) {
    saveData();
  }
  return added;
}

let sliderSaveTimeout = null;
function handleSliderInput(id, val, targetMin) {
  const minutes = parseInt(val) || 0;
  const task = habitsData.activities.find((a) => a.id === id);
  if (task) {
    task.completedMin = minutes;
    if (targetMin > 0) {
      task.isDone = minutes >= targetMin;
    }
    const label = document.getElementById("sliderValLabel-" + id);
    const pct =
      targetMin > 0
        ? Math.min(Math.round((minutes / targetMin) * 100), 100)
        : 0;
    if (label)
      label.innerText =
        formatMinutes(minutes) +
        " / " +
        formatMinutes(targetMin) +
        " (" +
        pct +
        "%)";

    renderDashboardMetrics();

    // Debounce penyimpanan cloud saat slider digeser
    clearTimeout(sliderSaveTimeout);
    sliderSaveTimeout = setTimeout(() => {
      saveData();
      renderActivitiesList();
    }, 400);
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem("theme") || "dark";
  if (savedTheme === "light") {
    document.documentElement.classList.remove("dark");
    document.documentElement.classList.add("light");
    updateThemeUI(true);
  } else {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
    updateThemeUI(false);
  }
}

function updateThemeUI(isLight) {
  const icon = document.getElementById("themeIcon");
  if (icon) {
    icon.className = isLight
      ? "fa-solid fa-moon text-indigo-500"
      : "fa-solid fa-sun text-amber-400";
  }
}

function renderApp() {
  try {
    renderDashboardMetrics();
    renderLiveDashboardDisplay();
    renderActivitiesList();
    renderNotesList();
    renderSchedulerTable();
    renderTodoList();
    renderSchoolTasks();
  } catch (error) {
    console.error("renderApp error:", error);
  }
}

// ==========================================
// 3. REAL-TIME AUTO FILTERING DASHBOARD
// ==========================================
function renderLiveDashboardDisplay() {
  const scheduleDisplay = document.getElementById("liveSchedulerDisplay");
  if (!scheduleDisplay) return;

  const now = new Date();
  const currentHrsMin = now.getHours() * 60 + now.getMinutes();

  const activeEvents = (habitsData.schedules || []).filter((item) => {
    if (item.date !== currentDate) return false;
    const parts = item.time.split(":").map(Number);
    const eventHrsMin = parts[0] * 60 + parts[1];
    const todayStr = getLocalDateString();
    if (currentDate === todayStr) {
      return eventHrsMin >= currentHrsMin;
    }
    return true;
  });

  activeEvents.sort((a, b) => a.time.localeCompare(b.time));
  scheduleDisplay.innerHTML = "";

  if (activeEvents.length === 0) {
    scheduleDisplay.innerHTML = `
            <div class="col-span-full p-6 text-center text-slate-500 text-xs bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                <i class="fa-regular fa-calendar-check text-xl mb-1.5 block text-slate-600"></i>
                Tidak ada agenda mendatang untuk tanggal ini.
            </div>`;
    return;
  }

  activeEvents.forEach((item) => {
    const meta = getCategoryMeta(item.category);
    scheduleDisplay.innerHTML += `
            <div class="p-3.5 bg-slate-900/80 border border-slate-800 hover:border-sky-500/40 rounded-xl transition-all duration-300 hover:-translate-y-0.5 shadow-sm">
                <div class="flex justify-between items-center mb-1.5">
                    <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        <i class="fa-regular fa-clock mr-1"></i>${item.time}
                    </span>
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-md border ${meta.color}">
                        <i class="${meta.icon} mr-1"></i>${item.category}
                    </span>
                </div>
                <h4 class="font-bold text-xs text-slate-100 truncate">${escapeHtml(item.name)}</h4>
                <p class="text-[11px] text-slate-400 truncate mt-0.5">${escapeHtml(item.desc || "Tanpa keterangan")}</p>
            </div>
        `;
  });
}

function renderDashboardMetrics() {
  const todaysTasks = (habitsData.activities || []).filter(
    (act) => act.date === currentDate && !act.isDisabled,
  );
  const completed = todaysTasks.filter((act) => act.isDone).length;
  const total = todaysTasks.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  const dashTotal = document.getElementById("dashTotalTasks");
  const dashCompleted = document.getElementById("dashCompletedTasks");
  const dashPct = document.getElementById("dashPercentage");
  const dashProgress = document.getElementById("dashProgressWidth");
  const dashProd = document.getElementById("dashProdHours");
  const dashStreak = document.getElementById("dashStreak");

  if (dashTotal) dashTotal.innerText = total;
  if (dashCompleted) dashCompleted.innerText = completed + " Selesai";
  if (dashPct) dashPct.innerText = pct + "%";
  if (dashProgress) dashProgress.style.width = pct + "%";

  let totalMinutes = 0;
  todaysTasks.forEach((act) => (totalMinutes += act.completedMin || 0));

  if (dashProd) dashProd.innerText = formatMinutes(totalMinutes);
  if (dashStreak) dashStreak.innerText = calculateStreak() + " 🔥";
}

// ==========================================
// 4. TO-DO LIST HARIAN (MODERN & PROFESIONAL)
// ==========================================
window.setTodoFilter = function (filter) {
  currentTodoFilter = filter;
  document.querySelectorAll(".todo-filter-btn").forEach((btn) => {
    if (btn.dataset.todoFilter === filter) {
      btn.classList.add("active");
      btn.classList.remove("text-slate-400");
    } else {
      btn.classList.remove("active");
      btn.classList.add("text-slate-400");
    }
  });
  renderTodoList();
};

function renderTodoList() {
  const container = document.getElementById("todoListContainer");
  const badge = document.getElementById("todoProgressBadge");
  const bar = document.getElementById("todoProgressBar");
  const clearBtn = document.getElementById("btnClearCompletedTodos");
  if (!container) return;

  const allTodayTodos = (habitsData.todos || []).filter(
    (t) => t.date === currentDate,
  );
  const doneCount = allTodayTodos.filter((t) => t.isDone).length;
  const totalCount = allTodayTodos.length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  if (badge) badge.innerText = `${doneCount}/${totalCount}`;
  if (bar) bar.style.width = `${pct}%`;
  if (clearBtn) {
    if (doneCount > 0) clearBtn.classList.remove("hidden");
    else clearBtn.classList.add("hidden");
  }

  // Urutkan: yang belum selesai di atas, lalu berdasarkan prioritas (high > medium > low)
  const priorityWeight = { high: 3, medium: 2, low: 1 };
  let filtered = [...allTodayTodos].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
    return (
      (priorityWeight[b.priority] || 2) - (priorityWeight[a.priority] || 2)
    );
  });

  if (currentTodoFilter === "active")
    filtered = filtered.filter((t) => !t.isDone);
  else if (currentTodoFilter === "done")
    filtered = filtered.filter((t) => t.isDone);

  container.innerHTML = "";

  if (filtered.length === 0) {
    const emptyMsg =
      totalCount === 0
        ? "Belum ada tugas harian. Tulis di atas & tekan Enter!"
        : "Tidak ada tugas pada filter ini.";
    container.innerHTML = `
            <div class="p-6 text-center text-slate-500 text-xs bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                <i class="fa-solid fa-clipboard-check text-xl mb-1.5 block text-slate-600"></i>
                ${emptyMsg}
            </div>`;
    return;
  }

  const priorityMeta = {
    high: {
      label: "Tinggi",
      cls: "bg-rose-500/15 text-rose-400 border-rose-500/25",
      stripe: "border-l-rose-500",
    },
    medium: {
      label: "Sedang",
      cls: "bg-amber-500/15 text-amber-400 border-amber-500/25",
      stripe: "border-l-amber-500",
    },
    low: {
      label: "Rendah",
      cls: "bg-sky-500/15 text-sky-400 border-sky-500/25",
      stripe: "border-l-sky-500",
    },
  };

  filtered.forEach((todo) => {
    const p = priorityMeta[todo.priority] || priorityMeta.medium;
    const div = document.createElement("div");
    div.className = `group flex items-start justify-between gap-2.5 p-3 rounded-xl border border-l-4 transition-all duration-200 ${p.stripe} ${
      todo.isDone
        ? "bg-emerald-950/15 border-slate-800/60 opacity-75"
        : "bg-slate-900/75 border-slate-800 hover:border-slate-700"
    }`;

    const timeBadge = todo.time
      ? `<span class="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300"><i class="fa-regular fa-clock text-[9px] text-emerald-400"></i>${todo.time}</span>`
      : "";
    const tagBadge = todo.tag
      ? `<span class="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/20">#${escapeHtml(todo.tag)}</span>`
      : "";

    div.innerHTML = `
            <div class="flex items-start gap-2.5 flex-1 min-w-0">
                <button onclick="toggleTodo('${todo.id}')" class="clickable-effect mt-0.5 text-base shrink-0 ${todo.isDone ? "text-emerald-400" : "text-slate-500 hover:text-emerald-400"}">
                    <i class="fa-${todo.isDone ? "solid fa-circle-check" : "regular fa-circle"}"></i>
                </button>
                <div class="flex-1 min-w-0">
                    <p class="text-xs font-medium leading-snug break-words ${todo.isDone ? "line-through text-slate-500" : "text-slate-100"}">${escapeHtml(todo.text)}</p>
                    <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span class="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${p.cls}">${p.label}</span>
                        ${timeBadge}
                        ${tagBadge}
                    </div>
                </div>
            </div>
            <div class="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                <button onclick="editTodo('${todo.id}')" title="Edit Tugas" class="clickable-effect text-slate-400 hover:text-blue-400 p-1.5 rounded-lg hover:bg-slate-800 text-xs">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button onclick="deleteTodo('${todo.id}')" title="Hapus" class="clickable-effect text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 text-xs">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;
    container.appendChild(div);
  });
}

window.addTodo = function () {
  const input = document.getElementById("todoInput");
  const priorityEl = document.getElementById("todoPriority");
  const timeEl = document.getElementById("todoTime");
  const tagEl = document.getElementById("todoTag");

  if (!input) return;
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }

  habitsData.todos.push({
    id: "todo_" + Date.now(),
    date: currentDate,
    text: text,
    priority: priorityEl ? priorityEl.value : "medium",
    time: timeEl ? timeEl.value : "",
    tag: tagEl ? tagEl.value.trim() : "",
    isDone: false,
  });

  input.value = "";
  if (timeEl) timeEl.value = "";
  if (tagEl) tagEl.value = "";

  saveData();
  renderTodoList();
  showToast("To-Do harian ditambahkan!");
};

window.toggleTodo = function (id) {
  const todo = habitsData.todos.find((t) => t.id === id);
  if (todo) {
    todo.isDone = !todo.isDone;
    saveData();
    renderTodoList();
  }
};

window.editTodo = function (id) {
  const todo = habitsData.todos.find((t) => t.id === id);
  if (!todo) return;
  const updatedText = prompt("Edit nama tugas harian:", todo.text);
  if (updatedText !== null && updatedText.trim() !== "") {
    todo.text = updatedText.trim();
    saveData();
    renderTodoList();
    showToast("To-Do diperbarui.");
  }
};

window.deleteTodo = function (id) {
  habitsData.todos = habitsData.todos.filter((t) => t.id !== id);
  saveData();
  renderTodoList();
  showToast("To-Do dihapus.");
};

window.clearCompletedTodos = function () {
  if (confirm("Hapus semua To-Do yang sudah selesai pada tanggal ini?")) {
    habitsData.todos = habitsData.todos.filter(
      (t) => !(t.date === currentDate && t.isDone),
    );
    saveData();
    renderTodoList();
    showToast("Tugas selesai dibersihkan.");
  }
};

// ==========================================
// 5. TUGAS SEKOLAH (MODERN ACADEMIC MANAGER)
// ==========================================
window.setSchoolFilter = function (filter) {
  currentSchoolFilter = filter;
  document.querySelectorAll(".school-filter-btn").forEach((btn) => {
    if (btn.dataset.schoolFilter === filter) {
      btn.classList.add("active");
      btn.classList.remove("text-slate-400");
    } else {
      btn.classList.remove("active");
      btn.classList.add("text-slate-400");
    }
  });
  renderSchoolTasks();
};

window.selectSubjectChip = function (subject) {
  const input = document.getElementById("schoolSubject");
  if (input) {
    input.value = subject;
    input.focus();
  }
};

function getDeadlineBadgeInfo(deadlineStr, timeStr, isDone) {
  if (!deadlineStr) {
    return {
      text: "Tanpa deadline",
      cls: "text-slate-400 bg-slate-800/80 border-slate-700/80",
    };
  }
  const todayStr = getLocalDateString();
  const todayDate = new Date(todayStr + "T00:00:00");
  const targetDate = new Date(deadlineStr + "T00:00:00");
  const diffDays = Math.round((targetDate - todayDate) / (1000 * 60 * 60 * 24));
  const timeSuffix = timeStr ? ` • ${timeStr}` : "";

  if (isDone) {
    return {
      text: `${deadlineStr}${timeSuffix}`,
      cls: "text-slate-400 bg-slate-800/60 border-slate-700/60",
    };
  }
  if (diffDays < 0) {
    return {
      text: `Terlewat ${Math.abs(diffDays)} hari (${deadlineStr})`,
      cls: "text-rose-400 bg-rose-500/15 border-rose-500/30 font-bold",
    };
  }
  if (diffDays === 0) {
    return {
      text: `Hari ini!${timeSuffix}`,
      cls: "text-amber-300 bg-amber-500/20 border-amber-500/35 font-bold",
    };
  }
  if (diffDays === 1) {
    return {
      text: `Besok${timeSuffix}`,
      cls: "text-orange-300 bg-orange-500/15 border-orange-500/30 font-semibold",
    };
  }
  if (diffDays <= 3) {
    return {
      text: `${diffDays} hari lagi (${deadlineStr})`,
      cls: "text-sky-300 bg-sky-500/15 border-sky-500/25",
    };
  }
  return {
    text: `${deadlineStr}${timeSuffix}`,
    cls: "text-slate-300 bg-slate-800/80 border-slate-700/80",
  };
}

function renderSchoolTasks() {
  const container = document.getElementById("schoolTaskContainer");
  const summaryEl = document.getElementById("schoolTaskSummary");
  if (!container) return;

  const allTasks = habitsData.schoolTasks || [];
  const activeCount = allTasks.filter((t) => !t.isDone).length;

  if (summaryEl) {
    summaryEl.innerText = `${activeCount} aktif dari ${allTasks.length} total tugas`;
  }

  let tasks = [...allTasks].sort((a, b) => {
    if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
    if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  if (currentSchoolFilter === "active") tasks = tasks.filter((t) => !t.isDone);
  else if (currentSchoolFilter === "done")
    tasks = tasks.filter((t) => t.isDone);

  container.innerHTML = "";

  if (tasks.length === 0) {
    container.innerHTML = `
            <div class="p-6 text-center text-slate-500 text-xs bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                <i class="fa-solid fa-book-bookmark text-xl mb-1.5 block text-slate-600"></i>
                ${allTasks.length === 0 ? 'Belum ada tugas sekolah. Klik "+ Tugas Baru" untuk mencatat.' : "Tidak ada tugas pada kategori ini."}
            </div>`;
    return;
  }

  const priorityColors = {
    high: "bg-rose-500/15 text-rose-400 border-rose-500/25",
    medium: "bg-amber-500/15 text-amber-400 border-amber-500/25",
    low: "bg-sky-500/15 text-sky-400 border-sky-500/25",
  };
  const priorityLabels = { high: "Mendesak", medium: "Sedang", low: "Santai" };

  tasks.forEach((task) => {
    const deadlineInfo = getDeadlineBadgeInfo(
      task.deadline,
      task.deadlineTime,
      task.isDone,
    );
    const pColor = priorityColors[task.priority] || priorityColors.medium;
    const pLabel = priorityLabels[task.priority] || "Sedang";

    const card = document.createElement("div");
    card.className = `group p-3.5 rounded-xl border transition-all duration-200 cursor-pointer ${
      task.isDone
        ? "bg-slate-900/40 border-slate-800/60 opacity-70"
        : "bg-slate-900/80 border-slate-800 hover:border-blue-500/40 hover:bg-slate-900"
    }`;

    card.innerHTML = `
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 flex-1 min-w-0">
                    <button onclick="event.stopPropagation(); toggleSchoolTask('${task.id}')" class="clickable-effect mt-0.5 text-base shrink-0 ${task.isDone ? "text-blue-400" : "text-slate-500 hover:text-blue-400"}">
                        <i class="fa-${task.isDone ? "solid fa-circle-check" : "regular fa-circle"}"></i>
                    </button>
                    <div class="flex-1 min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5 mb-1">
                            <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-blue-500/15 text-blue-400 border border-blue-500/25">
                                ${escapeHtml(task.subject || "Umum")}
                            </span>
                            <span class="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 text-slate-300">
                                ${escapeHtml(task.category || "PR / Latihan")}
                            </span>
                            <span class="px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${pColor}">
                                ${pLabel}
                            </span>
                        </div>
                        <h4 class="text-xs md:text-sm font-bold leading-snug ${task.isDone ? "line-through text-slate-500" : "text-slate-100"}">
                            ${escapeHtml(task.task)}
                        </h4>
                        <div class="flex flex-wrap items-center gap-2 mt-2">
                            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] border ${deadlineInfo.cls}">
                                <i class="fa-regular fa-calendar"></i> ${deadlineInfo.text}
                            </span>
                            ${task.notes ? `<span class="text-[10px] text-slate-400 truncate max-w-[180px]"><i class="fa-regular fa-note-sticky mr-1"></i>${escapeHtml(task.notes)}</span>` : ""}
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button onclick="event.stopPropagation(); editSchoolTask('${task.id}')" title="Edit Tugas" class="clickable-effect text-slate-400 hover:text-blue-400 p-1.5 rounded-lg hover:bg-slate-800 text-xs">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button onclick="event.stopPropagation(); deleteSchoolTask('${task.id}')" title="Hapus Tugas" class="clickable-effect text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 text-xs">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            </div>
        `;

    card.addEventListener("click", () => openSchoolTaskDetail(task.id));
    container.appendChild(card);
  });
}

function setupSchoolTaskEventListeners() {
  const form = document.getElementById("schoolTaskForm");
  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const editId = document.getElementById("editSchoolTaskId").value;
    const subject = document.getElementById("schoolSubject").value.trim();
    const category = document.getElementById("schoolTaskCategory").value;
    const priority = document.getElementById("schoolTaskPriority").value;
    const taskText = document.getElementById("schoolTaskInput").value.trim();
    const deadline = document.getElementById("schoolDeadline").value;
    const deadlineTime = document.getElementById("schoolDeadlineTime").value;
    const notes = document.getElementById("schoolTaskNotes").value.trim();

    if (!subject || !taskText) {
      showToast("Mata pelajaran dan judul tugas wajib diisi!");
      return;
    }

    if (editId) {
      const existing = habitsData.schoolTasks.find((t) => t.id === editId);
      if (existing) {
        existing.subject = subject;
        existing.category = category;
        existing.priority = priority;
        existing.task = taskText;
        existing.deadline = deadline;
        existing.deadlineTime = deadlineTime;
        existing.notes = notes;
        showToast("Tugas sekolah berhasil diperbarui!");
      }
    } else {
      habitsData.schoolTasks.push({
        id: "school_" + Date.now(),
        subject,
        category,
        priority,
        task: taskText,
        deadline,
        deadlineTime,
        notes,
        isDone: false,
        createdAt: Date.now(),
      });
      showToast("Tugas sekolah ditambahkan!");
    }

    saveData();
    closeSchoolTaskModal();
    renderSchoolTasks();
  });
}

window.openSchoolTaskModal = function () {
  const modal = document.getElementById("schoolTaskModal");
  const title = document.getElementById("schoolModalTitle");
  if (title && !document.getElementById("editSchoolTaskId").value) {
    title.innerText = "Tambah Tugas Sekolah";
  }
  if (modal) {
    modal.classList.remove("hidden");
    setTimeout(() => {
      modal.classList.add("opacity-100", "scale-100");
      modal.classList.remove("scale-95");
    }, 10);
  }
};

window.closeSchoolTaskModal = function () {
  const form = document.getElementById("schoolTaskForm");
  if (form) form.reset();
  const editInput = document.getElementById("editSchoolTaskId");
  if (editInput) editInput.value = "";
  const title = document.getElementById("schoolModalTitle");
  if (title) title.innerText = "Tambah Tugas Sekolah";

  const modal = document.getElementById("schoolTaskModal");
  if (modal) {
    modal.classList.remove("opacity-100", "scale-100");
    modal.classList.add("scale-95");
    setTimeout(() => modal.classList.add("hidden"), 250);
  }
};

window.editSchoolTask = function (id) {
  const task = habitsData.schoolTasks.find((t) => t.id === id);
  if (!task) return;

  document.getElementById("editSchoolTaskId").value = task.id;
  document.getElementById("schoolSubject").value = task.subject || "";
  document.getElementById("schoolTaskCategory").value =
    task.category || "PR / Latihan";
  document.getElementById("schoolTaskPriority").value =
    task.priority || "medium";
  document.getElementById("schoolTaskInput").value = task.task || "";
  document.getElementById("schoolDeadline").value = task.deadline || "";
  document.getElementById("schoolDeadlineTime").value = task.deadlineTime || "";
  document.getElementById("schoolTaskNotes").value = task.notes || "";
  document.getElementById("schoolModalTitle").innerText = "Edit Tugas Sekolah";

  openSchoolTaskModal();
};

window.toggleSchoolTask = function (id) {
  const task = habitsData.schoolTasks.find((t) => t.id === id);
  if (task) {
    task.isDone = !task.isDone;
    saveData();
    renderSchoolTasks();
    updateSchoolTaskDetailModal(id);
  }
};

window.deleteSchoolTask = function (id) {
  if (confirm("Hapus tugas sekolah ini?")) {
    habitsData.schoolTasks = habitsData.schoolTasks.filter((t) => t.id !== id);
    saveData();
    renderSchoolTasks();
    closeSchoolTaskDetailModal();
    showToast("Tugas sekolah dihapus.");
  }
};

function openSchoolTaskDetail(id) {
  const task = habitsData.schoolTasks.find((t) => t.id === id);
  if (!task) return;

  const priorityLabels = {
    high: "🔴 Mendesak",
    medium: "🟡 Sedang",
    low: "🔵 Santai",
  };
  document.getElementById("detailSchoolBadgeType").innerText =
    task.category || "PR / Latihan";
  document.getElementById("detailSchoolBadgePriority").innerText =
    priorityLabels[task.priority] || "🟡 Sedang";
  document.getElementById("detailSchoolSubject").innerText =
    task.subject || "Umum";
  document.getElementById("detailSchoolTask").innerText = task.task || "-";
  document.getElementById("detailSchoolNotes").innerText =
    task.notes || "Tidak ada catatan tambahan.";

  const deadlineInfo = getDeadlineBadgeInfo(
    task.deadline,
    task.deadlineTime,
    task.isDone,
  );
  document.getElementById("detailSchoolDeadline").innerText = deadlineInfo.text;

  updateSchoolTaskDetailModal(id);

  document.getElementById("btnEditSchoolTaskDetail").onclick = () => {
    closeSchoolTaskDetailModal();
    editSchoolTask(id);
  };
  document.getElementById("btnDeleteSchoolTaskDetail").onclick = () =>
    deleteSchoolTask(id);

  const modal = document.getElementById("schoolTaskDetailModal");
  if (modal) {
    modal.classList.remove("hidden");
    setTimeout(() => {
      modal.classList.add("opacity-100", "scale-100");
      modal.classList.remove("scale-95");
    }, 10);
  }
}

function updateSchoolTaskDetailModal(id) {
  const task = habitsData.schoolTasks.find((t) => t.id === id);
  if (!task) return;

  const statusEl = document.getElementById("detailSchoolStatus");
  if (statusEl) {
    statusEl.innerText = task.isDone ? "✅ Sudah Selesai" : "⏳ Belum Selesai";
    statusEl.className =
      "text-xs font-bold mt-1 " +
      (task.isDone ? "text-emerald-400" : "text-amber-400");
  }

  const toggleBtn = document.getElementById("btnToggleSchoolTaskDetail");
  if (toggleBtn) {
    toggleBtn.innerHTML = task.isDone
      ? '<i class="fa-regular fa-circle"></i> Belum Selesai'
      : '<i class="fa-regular fa-circle-check"></i> Tandai Selesai';
    toggleBtn.onclick = () => toggleSchoolTask(id);
  }
}

function closeSchoolTaskDetailModal() {
  const modal = document.getElementById("schoolTaskDetailModal");
  if (modal) {
    modal.classList.remove("opacity-100", "scale-100");
    modal.classList.add("scale-95");
    setTimeout(() => modal.classList.add("hidden"), 250);
  }
}

// ==========================================
// 6. MANAGEMENT AKTIVITAS & PROGRESS HABITS
// ==========================================
function renderActivitiesList() {
  try {
    const container = document.getElementById("activitiesContainer");
    if (!container) return;

    const filterEl = document.getElementById("filterCategory");
    const filterCat = filterEl ? filterEl.value : "All";
    let tasks = (habitsData.activities || []).filter(
      (act) =>
        act.date === currentDate &&
        (filterCat === "All" || act.category === filterCat),
    );

    tasks.sort((a, b) => {
      const startA = a.startTime || "";
      const startB = b.startTime || "";
      if (!startA && !startB) return 0;
      if (!startA) return 1;
      if (!startB) return -1;
      return startA.localeCompare(startB);
    });

    container.innerHTML = "";
    if (tasks.length === 0) {
      container.innerHTML =
        '<div class="col-span-full p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-dashed border-slate-800">Tidak ada aktivitas untuk tanggal ini. Klik tombol "+ Aktivitas" di pojok kanan atas untuk menambahkan.</div>';
      return;
    }

    tasks.forEach((act) => {
      const card = createActivityCard(act);
      if (card) container.appendChild(card);
    });
  } catch (error) {
    console.error("renderActivitiesList error:", error);
  }
}

function createActivityCard(act) {
  try {
    const targetMin = act.targetMin || 0;
    const completedMin = act.completedMin || 0;
    const isDisabled = act.isDisabled || false;
    const isDone = act.isDone || false;
    const startTime = act.startTime || "";
    const endTime = act.endTime || "";
    const desc = act.desc || "Tanpa deskripsi.";
    const type = act.type || "Fleksibel";
    const category = act.category || "Lainnya";
    const name = act.name || "Tanpa Nama";

    const sliderMax = targetMin > 0 ? targetMin : 120;
    const progressPercent =
      targetMin > 0
        ? Math.min(Math.round((completedMin / targetMin) * 100), 100)
        : isDone
          ? 100
          : 0;

    let timeRangeBadge = "";
    if (startTime || endTime) {
      timeRangeBadge = `<span class="inline-flex items-center gap-1 text-[11px] text-amber-400 font-medium bg-amber-500/10 px-2 py-0.5 rounded-md mt-1"><i class="fa-regular fa-clock text-[10px]"></i> ${startTime || "--:--"} - ${endTime || "--:--"}</span>`;
    }

    let disableToggleBtn = "";
    if (type === "Wajib") {
      const iconSwitch = isDisabled
        ? "fa-toggle-off text-slate-600"
        : "fa-toggle-on text-emerald-400";
      disableToggleBtn = `<button onclick="toggleDisableWajib('${act.id}')" title="Aktif/Nonaktif Hari Ini" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-base shadow-sm"><i class="fa-solid ${iconSwitch}"></i></button>`;
    }

    const meta = getCategoryMeta(category);
    const card = document.createElement("div");
    card.className =
      "p-4 rounded-2xl border transition-all duration-300 " +
      (isDisabled
        ? "opacity-40 bg-slate-950 border-slate-900"
        : isDone
          ? "bg-emerald-950/15 border-emerald-500/30 shadow-sm"
          : "bg-slate-950 border-slate-800 hover:border-slate-700 hover:shadow-lg");

    card.innerHTML = `
            <div class="flex justify-between items-start gap-2">
                <div class="overflow-hidden w-full">
                    <div class="flex flex-wrap gap-1.5 items-center">
                        <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${type === "Wajib" ? "bg-rose-500/20 text-rose-400" : "bg-blue-500/20 text-blue-400"}">${type}</span>
                        <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${meta.color}"><i class="${meta.icon} mr-1"></i>${category}</span>
                    </div>
                    <h4 class="font-bold text-sm mt-2 truncate ${isDone ? "line-through text-slate-500" : "text-slate-100"}">${escapeHtml(name)}</h4>
                    <div class="flex flex-col items-start gap-0.5">
                        ${timeRangeBadge}
                        <p class="text-xs text-slate-400 mt-1 truncate">${escapeHtml(desc)}</p>
                    </div>
                </div>
                <div class="flex gap-1 shrink-0 ml-2">
                    ${disableToggleBtn}
                    <button onclick="toggleTaskDone('${act.id}')" ${isDisabled ? "disabled" : ""} class="clickable-effect p-2 rounded-xl transition-colors ${isDone ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"}"><i class="fa-solid fa-check text-xs"></i></button>
                    <button onclick="editTask('${act.id}')" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-blue-400 transition-colors hover:bg-slate-800 hover:text-blue-300"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTask('${act.id}')" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-rose-500 transition-colors hover:bg-slate-800 hover:text-rose-400"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </div>

            <div class="mt-4 pt-3 border-t border-slate-800/70 space-y-2 ${isDisabled ? "pointer-events-none opacity-20" : ""}">
                <div class="flex justify-between text-xs">
                    <span class="text-slate-400">Waktu Tercapai:</span>
                    <span class="font-bold text-slate-200 font-mono text-[11px]" id="sliderValLabel-${act.id}">${formatMinutes(completedMin)} / ${formatMinutes(targetMin)} (${progressPercent}%)</span>
                </div>
                <input type="range" min="0" max="${sliderMax}" value="${completedMin}"
                    class="w-full accent-blue-500 cursor-pointer h-1.5 rounded-lg bg-slate-800 appearance-none slider-smooth"
                    oninput="handleSliderInput('${act.id}', this.value, ${targetMin})">
            </div>
        `;
    return card;
  } catch (error) {
    console.error("createActivityCard error:", error, act);
    return null;
  }
}

window.toggleTaskDone = function (id) {
  const task = habitsData.activities.find((a) => a.id === id);
  if (task) {
    task.isDone = !task.isDone;
    if (task.isDone && (task.targetMin || 0) > 0) {
      task.completedMin = task.targetMin;
    } else if (!task.isDone) {
      task.completedMin = 0;
    }
    saveData();
    renderApp();
  }
};

// ==========================================
// 7. SCHEDULER ENGINE
// ==========================================
function renderSchedulerTable() {
  const tbody = document.getElementById("schedulerTableBody");
  if (!tbody) return;
  tbody.innerHTML = "";

  let sortedSchedules = [...(habitsData.schedules || [])];
  sortedSchedules.sort(
    (a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time),
  );

  if (sortedSchedules.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="p-6 text-center text-slate-500 text-xs">Belum ada acara atau kegiatan terjadwal.</td></tr>';
    return;
  }

  sortedSchedules.forEach((item) => {
    const meta = getCategoryMeta(item.category);
    const tr = document.createElement("tr");
    tr.className = "hover:bg-slate-900/50 transition-colors";
    tr.innerHTML = `
            <td class="p-4 font-mono text-slate-400 text-xs">${item.date}</td>
            <td class="p-4 text-xs font-mono font-bold text-amber-400"><i class="fa-regular fa-clock mr-1"></i>${item.time}</td>
            <td class="p-4 font-bold text-slate-200">${escapeHtml(item.name)}</td>
            <td class="p-4"><span class="px-2 py-0.5 rounded text-[10px] font-bold border ${meta.color}"><i class="${meta.icon} mr-1"></i>${item.category}</span></td>
            <td class="p-4 text-xs text-slate-400 truncate max-w-xs">${escapeHtml(item.desc || "-")}</td>
            <td class="p-4 text-center space-x-1">
                <button onclick="editSchedule('${item.id}')" class="clickable-effect text-blue-400 hover:bg-slate-800 p-1.5 rounded-lg"><i class="fa-solid fa-pen-to-square"></i></button>
                <button onclick="deleteSchedule('${item.id}')" class="clickable-effect text-rose-500 hover:bg-slate-800 p-1.5 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>
            </td>
        `;
    tbody.appendChild(tr);
  });
}

// ==========================================
// 8. DIARY (NOTES)
// ==========================================
function renderNotesList() {
  const container = document.getElementById("notesContainer");
  if (!container) return;
  container.innerHTML = "";

  let sortedNotes = [...(habitsData.notes || [])].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return (b.timestamp || 0) - (a.timestamp || 0);
  });

  if (sortedNotes.length === 0) {
    container.innerHTML = `
            <div class="col-span-full p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-dashed border-slate-800">
                <i class="fa-solid fa-note-sticky text-2xl mb-2 text-slate-600 block"></i>
                Belum ada catatan diary. Klik "Tulis Diary Baru" untuk memulai.
            </div>`;
    return;
  }

  sortedNotes.forEach((note) => {
    const diaryCard = document.createElement("div");
    diaryCard.className =
      "sticky-note-card p-5 rounded-2xl border cursor-pointer select-none relative flex flex-col justify-between space-y-4 shadow-lg transition-all duration-300 transform hover:-translate-y-1 hover:shadow-xl";

    const displayTime = note.timestamp
      ? new Date(note.timestamp).toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    diaryCard.innerHTML = `
            <div class="space-y-3 text-xs">
                <div class="flex justify-between items-center border-b border-slate-700/40 pb-2">
                    <div class="flex items-center gap-2">
                        <i class="fa-solid fa-calendar-day text-emerald-400 text-[11px]"></i>
                        <span class="font-mono text-[11px] text-slate-700 dark:text-slate-200 font-bold">${note.date}</span>
                    </div>
                    <div class="flex gap-1">
                        <button onclick="event.stopPropagation(); editNote('${note.id}')" class="clickable-effect text-blue-400 hover:bg-slate-800/50 p-1 rounded-lg text-xs transition-colors"><i class="fa-solid fa-marker"></i></button>
                        <button onclick="event.stopPropagation(); deleteNote('${note.id}')" class="clickable-effect text-rose-500 hover:bg-slate-800/50 p-1 rounded-lg text-xs transition-colors"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                </div>
                <div class="space-y-2">
                    <div>
                        <span class="block text-[9px] font-bold text-emerald-500 dark:text-emerald-400 uppercase tracking-wide">📋 Ringkasan Aktivitas</span>
                        <p class="text-slate-700 dark:text-slate-300 mt-1 text-xs leading-relaxed line-clamp-3">${escapeHtml((note.done || "").substring(0, 120))}${(note.done || "").length > 120 ? "..." : ""}</p>
                    </div>
                    <div class="text-right">
                        <span class="text-[9px] text-slate-500 font-mono"><i class="fa-regular fa-clock mr-1"></i>${displayTime}</span>
                    </div>
                </div>
            </div>
            <div class="pt-2 border-t border-slate-700/30 flex justify-between items-center">
                <span class="text-[10px] text-slate-400">Klik untuk detail</span>
                <span class="bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider">Diary</span>
            </div>
        `;

    diaryCard.addEventListener("click", () => openNoteDetail(note.id));
    container.appendChild(diaryCard);
  });
}

function openNoteDetail(id) {
  const note = habitsData.notes.find((n) => n.id === id);
  if (!note) return;

  document.getElementById("detailNoteDate").innerText = note.date;
  document.getElementById("detailNoteDone").innerText = note.done || "-";
  document.getElementById("detailNoteProgress").innerText =
    note.progress || "-";
  document.getElementById("detailNoteFuture").innerText = note.future || "-";
  const tsEl = document.getElementById("detailNoteTimestamp");
  if (tsEl && note.timestamp) {
    tsEl.innerHTML =
      '<i class="fa-regular fa-clock"></i> ' +
      new Date(note.timestamp).toLocaleString("id-ID");
  }

  const modal = document.getElementById("noteDetailModal");
  if (modal) {
    modal.classList.remove("hidden");
    setTimeout(() => {
      modal.classList.add("opacity-100", "scale-100");
      modal.classList.remove("scale-95");
    }, 10);
  }
}

function closeNoteDetailModal() {
  const modal = document.getElementById("noteDetailModal");
  if (modal) {
    modal.classList.remove("opacity-100", "scale-100");
    modal.classList.add("scale-95");
    setTimeout(() => modal.classList.add("hidden"), 250);
  }
}

function setupNoteEventListeners() {
  const noteForm = document.getElementById("noteForm");
  if (noteForm) {
    noteForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("editNoteId").value;
      const noteDate = document.getElementById("noteDate").value;
      const done = document.getElementById("noteDone").value;
      const progress = document.getElementById("noteProgress").value;
      const future = document.getElementById("noteFuture").value;

      if (!noteDate) {
        alert("Tanggal harus diisi!");
        return;
      }

      if (id) {
        const note = habitsData.notes.find((n) => n.id === id);
        if (note) {
          note.date = noteDate;
          note.done = done;
          note.progress = progress;
          note.future = future;
          note.timestamp = Date.now();
          showToast("Diary diperbarui!");
        }
      } else {
        habitsData.notes.push({
          id: "diary_" + Date.now(),
          date: noteDate,
          done: done,
          progress: progress,
          future: future,
          timestamp: Date.now(),
        });
        showToast("Diary harian disimpan!");
      }
      saveData();
      closeNoteModal();
      renderNotesList();
    });
  }
}

function openNoteModal() {
  const modal = document.getElementById("noteModal");
  if (modal) {
    const dateInput = document.getElementById("noteDate");
    if (dateInput && !document.getElementById("editNoteId").value)
      dateInput.value = currentDate;
    modal.classList.remove("hidden");
    setTimeout(() => {
      modal.classList.add("opacity-100", "scale-100");
      modal.classList.remove("scale-95");
    }, 10);
  }
}

function closeNoteModal() {
  const form = document.getElementById("noteForm");
  if (form) form.reset();
  document.getElementById("editNoteId").value = "";
  document.getElementById("noteModalTitle").innerText = "Tulis Diary Baru";
  const modal = document.getElementById("noteModal");
  if (modal) {
    modal.classList.remove("opacity-100", "scale-100");
    modal.classList.add("scale-95");
    setTimeout(() => modal.classList.add("hidden"), 250);
  }
}

window.editNote = function (id) {
  const note = habitsData.notes.find((n) => n.id === id);
  if (note) {
    document.getElementById("editNoteId").value = note.id;
    document.getElementById("noteDate").value = note.date;
    document.getElementById("noteDone").value = note.done || "";
    document.getElementById("noteProgress").value = note.progress || "";
    document.getElementById("noteFuture").value = note.future || "";
    document.getElementById("noteModalTitle").innerText = "Edit Diary";
    openNoteModal();
  }
};

window.deleteNote = function (id) {
  if (confirm("Hapus lembar diary ini?")) {
    habitsData.notes = habitsData.notes.filter((n) => n.id !== id);
    saveData();
    renderNotesList();
    showToast("Diary dihapus.");
  }
};

// ==========================================
// 9. TAB NAVIGATION
// ==========================================
function switchTab(tabId) {
  const activeClass = "active-tab";
  const currentActiveTab = document.querySelector(".tab-content.active-tab");

  document
    .querySelectorAll(".nav-link")
    .forEach((el) => el.classList.remove("active"));
  document
    .querySelectorAll(".mobile-nav-link")
    .forEach((el) => el.classList.remove("active"));
  document
    .querySelectorAll(`[onclick*="switchTab('${tabId}')"]`)
    .forEach((nav) => nav.classList.add("active"));

  if (currentActiveTab && currentActiveTab.id === "tab-" + tabId) return;

  const activateNext = () => {
    const nextTab = document.getElementById("tab-" + tabId);
    if (!nextTab) return;
    nextTab.classList.remove("hidden");
    setTimeout(() => {
      nextTab.classList.add(activeClass);
      const picker = document.getElementById("globalDatePicker");
      if (picker) currentDate = picker.value;

      if (tabId === "dashboard") {
        renderDashboardMetrics();
        renderLiveDashboardDisplay();
        renderTodoList();
        renderSchoolTasks();
      } else if (tabId === "activities") {
        renderActivitiesList();
      } else if (tabId === "scheduler") {
        renderSchedulerTable();
      } else if (tabId === "notes") {
        renderNotesList();
      }
    }, 10);
  };

  if (currentActiveTab) {
    currentActiveTab.classList.add("fade-out");
    setTimeout(() => {
      currentActiveTab.classList.remove(activeClass, "fade-out");
      currentActiveTab.classList.add("hidden");
      activateNext();
    }, 180);
  } else {
    activateNext();
  }
}
window.switchTab = switchTab;

// ==========================================
// 10. GLOBAL UTILS & EVENT LISTENERS 
// ==========================================
function calculateStreak() {
  let uniqueDates = [
    ...new Set(
      (habitsData.activities || [])
        .filter((a) => a.isDone && !a.isDisabled)
        .map((a) => a.date),
    ),
  ];
  uniqueDates.sort((a, b) => b.localeCompare(a));
  let streak = 0;
  let checkDateObj = new Date();

  for (let i = 0; i < 365; i++) {
    const year = checkDateObj.getFullYear();
    const month = String(checkDateObj.getMonth() + 1).padStart(2, "0");
    const day = String(checkDateObj.getDate()).padStart(2, "0");
    const dateStr = `${year}-${month}-${day}`;

    if (uniqueDates.includes(dateStr)) {
      streak++;
      checkDateObj.setDate(checkDateObj.getDate() - 1);
    } else {
      if (dateStr === getLocalDateString()) {
        checkDateObj.setDate(checkDateObj.getDate() - 1);
        continue;
      }
      break;
    }
  }
  return streak;
}

function setupEventListeners() {
  // Tekan Enter pada To-Do input langsung menambahkan tugas
  const todoInput = document.getElementById("todoInput");
  if (todoInput) {
    todoInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        window.addTodo();
      }
    });
  }

  const form = document.getElementById("taskForm");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("editTaskId").value;
      const name = document.getElementById("taskName").value.trim();
      const category = document.getElementById("taskCategory").value;
      const type = document.getElementById("taskType").value;
      const hr =
        parseInt(document.getElementById("taskTargetHours").value) || 0;
      const min =
        parseInt(document.getElementById("taskTargetMinutes").value) || 0;
      const targetMin = hr * 60 + min;
      const desc = document.getElementById("taskDesc").value;
      const startTime = document.getElementById("taskStartTime").value;
      const endTime = document.getElementById("taskEndTime").value;

      if (!name) {
        alert("Nama aktivitas wajib diisi!");
        return;
      }

      if (id) {
        const task = habitsData.activities.find((a) => a.id === id);
        if (task) {
          const oldName = task.name;
          const isWajib = task.type === "Wajib";

          task.name = name;
          task.category = category;
          task.type = type;
          task.targetMin = targetMin;
          task.desc = desc;
          task.startTime = startTime;
          task.endTime = endTime;

          if (isWajib) {
            habitsData.activities.forEach((t) => {
              if (t.type === "Wajib" && t.name === oldName && t.id !== id) {
                t.name = name;
                t.category = category;
                t.targetMin = targetMin;
                t.desc = desc;
                t.startTime = startTime;
                t.endTime = endTime;
              }
            });

            const template = habitsData.wajibTemplates.find(
              (t) => t.name === oldName,
            );
            if (template) {
              template.name = name;
              template.category = category;
              template.targetMin = targetMin;
              template.desc = desc;
              template.startTime = startTime;
              template.endTime = endTime;
            }
          }

          showToast("Aktivitas diperbarui!");
        }
      } else {
        habitsData.activities.push({
          id: "act_" + Date.now(),
          date: currentDate,
          name: name,
          category: category,
          type: type,
          targetMin: targetMin,
          completedMin: 0,
          isDone: false,
          isDisabled: false,
          desc: desc,
          startTime: startTime,
          endTime: endTime,
        });
        if (
          type === "Wajib" &&
          !habitsData.wajibTemplates.some((t) => t.name === name)
        ) {
          habitsData.wajibTemplates.push({
            id: "tmpl_" + Date.now(),
            name: name,
            category: category,
            targetMin: targetMin,
            desc: desc,
            startTime: startTime,
            endTime: endTime,
            isDisabled: false,
          });
        }
        showToast("Aktivitas ditambahkan!");
      }
      saveData();
      closeModal();
      renderApp();
    });
  }

  const datePicker = document.getElementById("globalDatePicker");
  if (datePicker) {
    datePicker.addEventListener("change", (e) => {
      currentDate = e.target.value;
      updateDateDisplay();
      generateWajibTasksForDate(currentDate, true);
      renderApp();
    });
  }

  const filterEl = document.getElementById("filterCategory");
  if (filterEl) filterEl.addEventListener("change", renderActivitiesList);

  const tToggle = document.getElementById("themeToggle");
  if (tToggle) {
    tToggle.addEventListener("click", () => {
      const isLight = document.documentElement.classList.toggle("light");
      document.documentElement.classList.toggle("dark", !isLight);
      localStorage.setItem("theme", isLight ? "light" : "dark");
      updateThemeUI(isLight);
    });
  }
}

function setupSidebarEvents() {
  const menuBtnTop = document.getElementById("mobileMenuBtn");
  const closeBtn = document.getElementById("closeSidebarBtn");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");

  if (menuBtnTop) {
    menuBtnTop.addEventListener("click", () => {
      if (sidebar) sidebar.classList.remove("-translate-x-full");
      if (overlay) {
        overlay.classList.remove("hidden");
        setTimeout(() => overlay.classList.add("opacity-100"), 10);
      }
    });
  }
  if (closeBtn) closeBtn.addEventListener("click", closeMobileSidebar);
  if (overlay) overlay.addEventListener("click", closeMobileSidebar);
}

window.closeMobileSidebar = function () {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebarOverlay");
  if (sidebar) sidebar.classList.add("-translate-x-full");
  if (overlay) {
    overlay.classList.remove("opacity-100");
    setTimeout(() => overlay.classList.add("hidden"), 250);
  }
};

window.toggleDisableWajib = function (id) {
  const task = habitsData.activities.find((a) => a.id === id);
  if (task) {
    task.isDisabled = !task.isDisabled;
    if (task.isDisabled) {
      task.completedMin = 0;
      task.isDone = false;
    }
    saveData();
    renderApp();
  }
};

window.editTask = function (id) {
  const task = habitsData.activities.find((a) => a.id === id);
  if (task) {
    document.getElementById("editTaskId").value = task.id;
    document.getElementById("taskName").value = task.name;
    document.getElementById("taskCategory").value = task.category;
    document.getElementById("taskType").value = task.type;
    document.getElementById("taskTargetHours").value = Math.floor(
      (task.targetMin || 0) / 60,
    );
    document.getElementById("taskTargetMinutes").value =
      (task.targetMin || 0) % 60;
    document.getElementById("taskDesc").value = task.desc || "";
    document.getElementById("taskStartTime").value = task.startTime || "";
    document.getElementById("taskEndTime").value = task.endTime || "";
    document.getElementById("taskModalTitle").innerText = "Edit Aktivitas";
    openModal();
  }
};

window.deleteTask = function (id) {
  const taskToDelete = habitsData.activities.find((a) => a.id === id);
  if (!taskToDelete) return;
  if (confirm('Hapus permanen aktivitas "' + taskToDelete.name + '"?')) {
    if (taskToDelete.type === "Wajib") {
      habitsData.wajibTemplates = habitsData.wajibTemplates.filter(
        (tmpl) => tmpl.name !== taskToDelete.name,
      );
    }
    habitsData.activities = habitsData.activities.filter((a) => a.id !== id);
    saveData();
    renderApp();
    showToast("Aktivitas berhasil dihapus.");
  }
};

function formatMinutes(m) {
  return Math.floor(m / 60) + "j " + (m % 60) + "m";
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

window.openModal = function () {
  const m = document.getElementById("taskModal");
  if (m) {
    if (!document.getElementById("editTaskId").value) {
      document.getElementById("taskModalTitle").innerText = "Tambah Aktivitas";
    }
    m.classList.remove("hidden");
    setTimeout(() => {
      m.classList.add("opacity-100", "scale-100");
      m.classList.remove("scale-95");
    }, 10);
  }
};

window.closeModal = function () {
  const form = document.getElementById("taskForm");
  if (form) form.reset();
  document.getElementById("editTaskId").value = "";
  const m = document.getElementById("taskModal");
  if (m) {
    m.classList.remove("opacity-100", "scale-100");
    m.classList.add("scale-95");
    setTimeout(() => m.classList.add("hidden"), 250);
  }
};

function setupSchedulerEventListeners() {
  const form = document.getElementById("schedulerForm");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("editSchedId").value;
      const name = document.getElementById("schedName").value.trim();
      const date = document.getElementById("schedDate").value;
      const time = document.getElementById("schedTime").value;
      const category = document.getElementById("schedCategory").value;
      const desc = document.getElementById("schedDesc").value;

      if (!name || !date || !time) {
        alert("Nama, Tanggal, dan Jam wajib diisi!");
        return;
      }

      if (id) {
        const item = habitsData.schedules.find((s) => s.id === id);
        if (item) {
          item.name = name;
          item.date = date;
          item.time = time;
          item.category = category;
          item.desc = desc;
          showToast("Jadwal diperbarui!");
        }
      } else {
        habitsData.schedules.push({
          id: "sched_" + Date.now(),
          name,
          date,
          time,
          category,
          desc,
        });
        showToast("Jadwal baru disimpan!");
      }
      saveData();
      closeSchedulerModal();
      renderSchedulerTable();
      renderLiveDashboardDisplay();
    });
  }
}

window.openSchedulerModal = function () {
  const m = document.getElementById("schedulerModal");
  if (m) {
    const dateInput = document.getElementById("schedDate");
    if (dateInput && !document.getElementById("editSchedId").value)
      dateInput.value = currentDate;
    m.classList.remove("hidden");
    setTimeout(() => {
      m.classList.add("opacity-100", "scale-100");
      m.classList.remove("scale-95");
    }, 10);
  }
};

window.closeSchedulerModal = function () {
  const form = document.getElementById("schedulerForm");
  if (form) form.reset();
  document.getElementById("editSchedId").value = "";
  document.getElementById("schedModalTitle").innerText = "Buat Jadwal Baru";
  const m = document.getElementById("schedulerModal");
  if (m) {
    m.classList.remove("opacity-100", "scale-100");
    m.classList.add("scale-95");
    setTimeout(() => m.classList.add("hidden"), 250);
  }
};

window.deleteSchedule = function (id) {
  if (confirm("Hapus agenda terjadwal ini?")) {
    habitsData.schedules = habitsData.schedules.filter((s) => s.id !== id);
    saveData();
    renderSchedulerTable();
    renderLiveDashboardDisplay();
    showToast("Jadwal dihapus.");
  }
};

window.editSchedule = function (id) {
  const item = habitsData.schedules.find((s) => s.id === id);
  if (item) {
    document.getElementById("editSchedId").value = item.id;
    document.getElementById("schedName").value = item.name;
    document.getElementById("schedDate").value = item.date;
    document.getElementById("schedTime").value = item.time;
    document.getElementById("schedCategory").value = item.category;
    document.getElementById("schedDesc").value = item.desc || "";
    document.getElementById("schedModalTitle").innerText = "Edit Jadwal Acara";
    openSchedulerModal();
  }
};

function showToast(msg) {
  const toast = document.getElementById("toast");
  const toastMsg = document.getElementById("toastMsg");
  if (toast && toastMsg) {
    toastMsg.innerText = msg;
    toast.classList.remove("translate-y-20", "opacity-0");
    toast.classList.add("translate-y-0", "opacity-100");
    setTimeout(() => {
      toast.classList.remove("translate-y-0", "opacity-100");
      toast.classList.add("translate-y-20", "opacity-0");
    }, 2300);
  }
}
