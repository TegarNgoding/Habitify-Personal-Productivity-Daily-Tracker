// ==========================================
// 1. DATA STORAGE & VISUAL CONFIG (ICONS)
// ==========================================
let habitsData = JSON.parse(localStorage.getItem('habitsData')) || {
    activities: [],
    wajibTemplates: [],
    notes: [],
    schedules: [],
    journals: [],
    targets: [],
    todos: [],
    schoolTasks: []
};

if (!habitsData.notes) habitsData.notes = [];
if (!habitsData.wajibTemplates) habitsData.wajibTemplates = [];
if (!habitsData.schedules) habitsData.schedules = [];
if (!habitsData.journals) habitsData.journals = [];
if (!habitsData.targets) habitsData.targets = [];
if (!habitsData.todos) habitsData.todos = [];
if (!habitsData.schoolTasks) habitsData.schoolTasks = [];

// ===== MIGRASI DATA SCHOOL TASKS LAMA KE FORMAT BARU =====
if (habitsData.schoolTasks && habitsData.schoolTasks.length > 0) {
    habitsData.schoolTasks = habitsData.schoolTasks.map(t => {
        if (t.text && !t.task) {
            return {
                id: t.id || 'school_' + Date.now() + Math.random().toString(36).substr(2, 5),
                subject: '',
                task: t.text,
                deadline: '',
                isDone: t.isDone || false
            };
        }
        return t;
    });
    saveData();
}

const categoryConfig = {
    'Ibadah': { icon: 'fa-solid fa-hands-praying', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
    'Belajar': { icon: 'fa-solid fa-book-open', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
    'Bekerja': { icon: 'fa-solid fa-briefcase', color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' },
    'Olahraga': { icon: 'fa-solid fa-dumbbell', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
    'Hiburan': { icon: 'fa-solid fa-gamepad', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
    'Kesehatan': { icon: 'fa-solid fa-heart-pulse', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
    'Sosial': { icon: 'fa-solid fa-users', color: 'text-teal-400 bg-teal-500/10 border-teal-500/20' },
    'Lainnya': { icon: 'fa-solid fa-ellipsis', color: 'text-slate-400 bg-slate-500/10 border-slate-500/20' }
};

function getCategoryMeta(cat) {
    return categoryConfig[cat] || categoryConfig['Lainnya'];
}

function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

let currentDate = getLocalDateString();

// ==========================================
// 2. INISIALISASI UTAMA & REAL-TIME ENGINE
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    try {
        initTheme();

        const realToday = getLocalDateString();
        currentDate = realToday;

        const picker = document.getElementById('globalDatePicker');
        if (picker) picker.value = currentDate;
        updateDateDisplay();

        generateWajibTasksForDate(currentDate);
        setupEventListeners();
        setupNoteEventListeners();
        setupSidebarEvents();
        setupSchedulerEventListeners();
        setupJournalEventListeners();
        setupTargetEventListeners();

        renderApp();

        setInterval(() => {
            updateLiveClock();
            const latestToday = getLocalDateString();
            if (picker && picker.value === latestToday) {
                if (currentDate !== latestToday) {
                    currentDate = latestToday;
                    picker.value = currentDate;
                    updateDateDisplay();
                    generateWajibTasksForDate(currentDate);
                    renderApp();
                }
            }
            renderLiveDashboardDisplay();
        }, 1000);

        switchTab('dashboard');
    } catch (error) {
        console.error('Initialization error:', error);
    }
});

function updateDateDisplay() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateObj = new Date(currentDate + 'T00:00:00');
    const dateTextEl = document.getElementById('currentDateText');
    if (dateTextEl) dateTextEl.innerText = dateObj.toLocaleDateString('id-ID', options);
}

function updateLiveClock() {
    const now = new Date();
    const timeStr = now.toTimeString().split(' ')[0];
    const clockEl = document.getElementById('liveClockText');
    if (clockEl) clockEl.innerText = timeStr;
}

function generateWajibTasksForDate(date) {
    if (!habitsData.wajibTemplates) return;
    habitsData.wajibTemplates.forEach(template => {
        const exists = habitsData.activities.some(act => act.type === 'Wajib' && act.name === template.name && act.date === date);
        if (!exists) {
            habitsData.activities.push({
                id: 'act_' + Date.now() + Math.random().toString(36).substr(2, 5),
                date: date,
                name: template.name,
                category: template.category || 'Belajar',
                type: 'Wajib',
                targetMin: template.targetMin || 0,
                completedMin: 0,
                isDone: false,
                isDisabled: template.isDisabled || false,
                startTime: template.startTime || '',
                endTime: template.endTime || '',
                desc: template.desc || ''
            });
        }
    });
    saveData();
}

function handleSliderInput(id, val, targetMin) {
    const minutes = parseInt(val) || 0;
    const task = habitsData.activities.find(a => a.id === id);
    if (task) {
        task.completedMin = minutes;
        if (targetMin > 0) {
            task.isDone = (minutes >= targetMin);
        }
        const label = document.getElementById('sliderValLabel-' + id);
        const pct = targetMin > 0 ? Math.min(Math.round((minutes / targetMin) * 100), 100) : 0;
        if (label) label.innerText = formatMinutes(minutes) + ' / ' + formatMinutes(targetMin) + ' (' + pct + '%)';
        saveData();
        renderDashboardMetrics();
        renderActivitiesList();
    }
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        updateThemeUI(true);
    } else {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
        updateThemeUI(false);
    }
}

function updateThemeUI(isLight) {
    const icon = document.getElementById('themeIcon');
    if (icon) {
        if (isLight) {
            icon.className = 'fa-solid fa-moon text-indigo-400';
        } else {
            icon.className = 'fa-solid fa-sun text-amber-400';
        }
    }
}

function renderApp() {
    try {
        renderDashboardMetrics();
        renderLiveDashboardDisplay();
        renderActivitiesList();
        renderNotesList();
        renderSchedulerTable();
        renderJournalsList();
        renderTargetsList();
        renderTodoList();
        renderSchoolTasks();
    } catch (error) {
        console.error('renderApp error:', error);
    }
}

// ==========================================
// 3. REAL-TIME AUTO FILTERING DASHBOARD
// ==========================================
function renderLiveDashboardDisplay() {
    const scheduleDisplay = document.getElementById('liveSchedulerDisplay');
    if (!scheduleDisplay) return;

    const now = new Date();
    const currentHrsMin = now.getHours() * 60 + now.getMinutes();

    const activeEvents = (habitsData.schedules || []).filter(item => {
        if (item.date !== currentDate) return false;
        const parts = item.time.split(':').map(Number);
        const eventHrsMin = parts[0] * 60 + parts[1];
        const todayStr = getLocalDateString();
        if (currentDate === todayStr) {
            return eventHrsMin >= currentHrsMin;
        }
        return true;
    });

    activeEvents.sort((a, b) => a.time.localeCompare(b.time));
    scheduleDisplay.innerHTML = '';
    if (activeEvents.length === 0) {
        scheduleDisplay.innerHTML = `
            <div class="col-span-full p-6 text-center text-slate-500 text-xs bg-slate-900/40 rounded-xl border border-dashed border-slate-800">
                <i class="fa-solid fa-hourglass-end text-xl mb-1.5 block text-slate-600"></i>
                Tidak ada agenda mendatang / Semua jadwal untuk hari ini telah selesai terlewati.
            </div>`;
    } else {
        activeEvents.forEach(item => {
            const meta = getCategoryMeta(item.category);
            scheduleDisplay.innerHTML += `
                <div class="p-3.5 bg-slate-900 border border-slate-800 hover:border-blue-500/30 rounded-xl transition-all duration-300 hover:-translate-y-0.5 shadow-sm">
                    <div class="flex justify-between items-center mb-1">
                        <span class="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20"><i class="fa-regular fa-clock"></i> ${item.time}</span>
                        <span class="text-[9px] font-bold px-1.5 py-0.5 rounded ${meta.color}"><i class="${meta.icon} mr-1"></i>${item.category}</span>
                    </div>
                    <h4 class="font-bold text-xs text-slate-200 truncate">${item.name}</h4>
                    <p class="text-[11px] text-slate-400 truncate mt-0.5">${item.desc || '-'}</p>
                </div>
            `;
        });
    }
}

function renderDashboardMetrics() {
    const todaysTasks = (habitsData.activities || []).filter(act => act.date === currentDate && !act.isDisabled);
    const completed = todaysTasks.filter(act => act.isDone).length;
    const total = todaysTasks.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const dashTotal = document.getElementById('dashTotalTasks');
    const dashCompleted = document.getElementById('dashCompletedTasks');
    const dashPct = document.getElementById('dashPercentage');
    const dashProgress = document.getElementById('dashProgressWidth');
    const dashProd = document.getElementById('dashProdHours');
    const dashStreak = document.getElementById('dashStreak');

    if (dashTotal) dashTotal.innerText = total;
    if (dashCompleted) dashCompleted.innerText = completed + ' Selesai';
    if (dashPct) dashPct.innerText = pct + '%';
    if (dashProgress) dashProgress.style.width = pct + '%';

    let totalMinutes = 0;
    todaysTasks.forEach(act => totalMinutes += (act.completedMin || 0));

    if (dashProd) dashProd.innerText = formatMinutes(totalMinutes);
    if (dashStreak) dashStreak.innerText = calculateStreak() + ' 🔥';
}

// ==========================================
// 4. TO-DO LIST (HARIAN, RESET OTOMATIS)
// ==========================================
function renderTodoList() {
    const container = document.getElementById('todoListContainer');
    if (!container) return;

    const todayTodos = (habitsData.todos || []).filter(t => t.date === currentDate);
    container.innerHTML = '';

    if (todayTodos.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-500 text-center py-3">Belum ada tugas untuk hari ini. Yuk tambahkan!</p>';
        return;
    }

    todayTodos.forEach(todo => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between gap-2 p-2 rounded-xl transition-all ' + (todo.isDone ? 'bg-emerald-950/20 border border-emerald-500/20' : 'bg-slate-900/60 border border-slate-800');
        div.innerHTML = `
            <div class="flex items-center gap-2 flex-1 min-w-0">
                <button onclick="toggleTodo('${todo.id}')" class="clickable-effect text-base ${todo.isDone ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'}">
                    <i class="fa-${todo.isDone ? 'solid fa-circle-check' : 'regular fa-circle'}"></i>
                </button>
                <span class="text-xs ${todo.isDone ? 'line-through text-slate-500' : 'text-slate-200'} truncate">${todo.text}</span>
            </div>
            <button onclick="deleteTodo('${todo.id}')" class="clickable-effect text-rose-500 hover:text-rose-400 text-xs p-1"><i class="fa-solid fa-xmark"></i></button>
        `;
        container.appendChild(div);
    });
}

window.addTodo = function() {
    const input = document.getElementById('todoInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    habitsData.todos.push({
        id: 'todo_' + Date.now(),
        date: currentDate,
        text: text,
        isDone: false
    });
    input.value = '';
    saveData();
    renderTodoList();
    showToast('Tugas ditambahkan ke To-Do List!');
};

window.toggleTodo = function(id) {
    const todo = habitsData.todos.find(t => t.id === id);
    if (todo) {
        todo.isDone = !todo.isDone;
        saveData();
        renderTodoList();
    }
};

window.deleteTodo = function(id) {
    if (confirm('Hapus tugas ini dari daftar?')) {
        habitsData.todos = habitsData.todos.filter(t => t.id !== id);
        saveData();
        renderTodoList();
        showToast('Tugas dihapus.');
    }
};

// ==========================================
// 5. TUGAS SEKOLAH (PERSISTEN) - DENGAN POPUP PREVIEW
// ==========================================
function renderSchoolTasks() {
    const container = document.getElementById('schoolTaskContainer');
    const countEl = document.getElementById('schoolTaskCount');
    if (!container) return;

    const tasks = habitsData.schoolTasks || [];
    container.innerHTML = '';

    if (tasks.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-500 text-center py-2">Belum ada tugas sekolah.</p>';
        if (countEl) countEl.innerText = '0 tugas';
        return;
    }

    if (countEl) countEl.innerText = tasks.length + ' tugas';

    tasks.forEach(task => {
        const div = document.createElement('div');
        div.className = 'flex items-center justify-between gap-2 p-2 rounded-xl transition-all cursor-pointer hover:bg-slate-800/50 ' + 
            (task.isDone ? 'bg-blue-950/20 border border-blue-500/20' : 'bg-slate-900/60 border border-slate-800');

        let deadlineText = 'Tanpa deadline';
        let deadlineClass = '';
        if (task.deadline) {
            const today = getLocalDateString();
            if (task.deadline < today) {
                deadlineClass = 'text-rose-400';
                deadlineText = '🗓️ ' + task.deadline + ' (terlewat)';
            } else if (task.deadline === today) {
                deadlineClass = 'text-amber-400';
                deadlineText = '🗓️ ' + task.deadline + ' (hari ini)';
            } else {
                deadlineClass = 'text-slate-400';
                deadlineText = '🗓️ ' + task.deadline;
            }
        }

        div.innerHTML = `
            <div class="flex items-center gap-2 flex-1 min-w-0">
                <button onclick="event.stopPropagation(); toggleSchoolTask('${task.id}')" class="clickable-effect text-base ${task.isDone ? 'text-blue-400' : 'text-slate-500 hover:text-slate-300'}">
                    <i class="fa-${task.isDone ? 'solid fa-circle-check' : 'regular fa-circle'}"></i>
                </button>
                <div class="flex flex-col flex-1 min-w-0">
                    <span class="text-xs ${task.isDone ? 'line-through text-slate-500' : 'text-slate-200'} truncate">
                        ${task.subject || 'Tanpa mapel'} - ${task.task}
                    </span>
                    <span class="text-[10px] ${deadlineClass}">${deadlineText}</span>
                </div>
            </div>
            <button onclick="event.stopPropagation(); deleteSchoolTask('${task.id}')" class="clickable-effect text-rose-500 hover:text-rose-400 text-xs p-1">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;

        // Klik pada card (selain tombol) membuka detail
        div.addEventListener('click', () => openSchoolTaskDetail(task.id));

        container.appendChild(div);
    });
}

window.addSchoolTask = function() {
    const subjectInput = document.getElementById('schoolSubject');
    const taskInput = document.getElementById('schoolTaskInput');
    const deadlineInput = document.getElementById('schoolDeadline');
    if (!subjectInput || !taskInput || !deadlineInput) return;

    const subject = subjectInput.value.trim();
    const task = taskInput.value.trim();
    const deadline = deadlineInput.value;

    if (!subject || !task) {
        showToast('Mata pelajaran dan tugas harus diisi!');
        return;
    }

    habitsData.schoolTasks.push({
        id: 'school_' + Date.now(),
        subject: subject,
        task: task,
        deadline: deadline || '',
        isDone: false
    });

    subjectInput.value = '';
    taskInput.value = '';
    deadlineInput.value = '';
    saveData();
    renderSchoolTasks();
    showToast('Tugas sekolah ditambahkan!');
};

window.toggleSchoolTask = function(id) {
    const task = habitsData.schoolTasks.find(t => t.id === id);
    if (task) {
        task.isDone = !task.isDone;
        saveData();
        renderSchoolTasks();
        // Jika modal detail terbuka, update tampilannya juga
        updateSchoolTaskDetailModal(id);
    }
};

window.deleteSchoolTask = function(id) {
    if (confirm('Hapus tugas sekolah ini?')) {
        habitsData.schoolTasks = habitsData.schoolTasks.filter(t => t.id !== id);
        saveData();
        renderSchoolTasks();
        closeSchoolTaskDetailModal();
        showToast('Tugas sekolah dihapus.');
    }
};

// ===== FUNGSI DETAIL POPUP TUGAS SEKOLAH =====
function openSchoolTaskDetail(id) {
    const task = habitsData.schoolTasks.find(t => t.id === id);
    if (!task) return;

    const subjectEl = document.getElementById('detailSchoolSubject');
    const taskEl = document.getElementById('detailSchoolTask');
    const deadlineEl = document.getElementById('detailSchoolDeadline');
    const statusEl = document.getElementById('detailSchoolStatus');
    const tsEl = document.getElementById('detailSchoolTimestamp');

    if (subjectEl) subjectEl.innerText = task.subject || 'Tanpa mata pelajaran';
    if (taskEl) taskEl.innerText = task.task || '-';
    
    if (task.deadline) {
        const today = getLocalDateString();
        let statusText = '';
        if (task.deadline < today) statusText = '❌ Terlewat';
        else if (task.deadline === today) statusText = '⚠️ Hari ini!';
        else statusText = '✅ Masih ada waktu';
        if (deadlineEl) deadlineEl.innerText = task.deadline + ' (' + statusText + ')';
    } else {
        if (deadlineEl) deadlineEl.innerText = 'Tanpa deadline';
    }

    if (statusEl) {
        statusEl.innerText = task.isDone ? '✅ Selesai' : '⏳ Belum selesai';
        statusEl.className = 'mt-0.5 font-bold ' + (task.isDone ? 'text-emerald-400' : 'text-amber-400');
    }

    if (tsEl) {
        // Simpan timestamp buatan (karena data tidak punya timestamp, kita pakai waktu sekarang)
        tsEl.innerHTML = '<i class="fa-regular fa-clock"></i> Dibuat: ' + new Date().toLocaleString('id-ID');
    }

    // Set tombol aksi di modal
    const toggleBtn = document.getElementById('btnToggleSchoolTaskDetail');
    const deleteBtn = document.getElementById('btnDeleteSchoolTaskDetail');
    if (toggleBtn) {
        toggleBtn.innerHTML = task.isDone ? 
            '<i class="fa-regular fa-circle"></i> Tandai Belum Selesai' : 
            '<i class="fa-regular fa-circle-check"></i> Tandai Selesai';
        toggleBtn.onclick = () => {
            toggleSchoolTask(id);
            // Update modal setelah toggle
            setTimeout(() => updateSchoolTaskDetailModal(id), 50);
        };
    }
    if (deleteBtn) {
        deleteBtn.onclick = () => deleteSchoolTask(id);
    }

    const modal = document.getElementById('schoolTaskDetailModal');
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
}

function updateSchoolTaskDetailModal(id) {
    const task = habitsData.schoolTasks.find(t => t.id === id);
    if (!task) return;

    const statusEl = document.getElementById('detailSchoolStatus');
    if (statusEl) {
        statusEl.innerText = task.isDone ? '✅ Selesai' : '⏳ Belum selesai';
        statusEl.className = 'mt-0.5 font-bold ' + (task.isDone ? 'text-emerald-400' : 'text-amber-400');
    }

    const toggleBtn = document.getElementById('btnToggleSchoolTaskDetail');
    if (toggleBtn) {
        toggleBtn.innerHTML = task.isDone ? 
            '<i class="fa-regular fa-circle"></i> Tandai Belum Selesai' : 
            '<i class="fa-regular fa-circle-check"></i> Tandai Selesai';
        toggleBtn.onclick = () => {
            toggleSchoolTask(id);
            setTimeout(() => updateSchoolTaskDetailModal(id), 50);
        };
    }
}

function closeSchoolTaskDetailModal() {
    const modal = document.getElementById('schoolTaskDetailModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
}

// ==========================================
// 6. MANAGEMENT AKTIVITAS & PROGRESS HABITS
// ==========================================
function renderActivitiesList() {
    try {
        const container = document.getElementById('activitiesContainer');
        if (!container) return;
        const parentTab = document.getElementById('tab-activities');
        if (parentTab && parentTab.classList.contains('hidden')) return;

        const filterEl = document.getElementById('filterCategory');
        const filterCat = filterEl ? filterEl.value : 'All';
        let tasks = (habitsData.activities || []).filter(act => act.date === currentDate && (filterCat === 'All' || act.category === filterCat));

        tasks.sort((a, b) => {
            const startA = a.startTime || '';
            const startB = b.startTime || '';
            if (!startA && !startB) return 0;
            if (!startA) return 1;
            if (!startB) return -1;
            return startA.localeCompare(startB);
        });

        container.innerHTML = '';
        if (tasks.length === 0) {
            container.innerHTML = '<div class="col-span-full p-4 text-center text-slate-500 text-xs bg-slate-950 rounded-xl border border-slate-800">Tidak ada aktivitas untuk hari ini.</div>';
            return;
        }

        tasks.forEach(act => {
            const card = createActivityCard(act);
            if (card) container.appendChild(card);
        });
    } catch (error) {
        console.error('renderActivitiesList error:', error);
    }
}

function createActivityCard(act) {
    try {
        const targetMin = act.targetMin || 0;
        const completedMin = act.completedMin || 0;
        const isDisabled = act.isDisabled || false;
        const isDone = act.isDone || false;
        const startTime = act.startTime || '';
        const endTime = act.endTime || '';
        const desc = act.desc || 'Tanpa deskripsi.';
        const type = act.type || 'Fleksibel';
        const category = act.category || 'Lainnya';
        const name = act.name || 'Tanpa Nama';

        const sliderMax = targetMin > 0 ? targetMin : 120;
        const progressPercent = targetMin > 0 ? Math.min(Math.round((completedMin / targetMin) * 100), 100) : (isDone ? 100 : 0);

        let timeRangeBadge = '';
        if (startTime || endTime) {
            timeRangeBadge = `<span class="inline-flex items-center gap-1 text-[11px] text-amber-400 font-medium bg-amber-500/10 px-2 py-0.5 rounded-md mt-1"><i class="fa-regular fa-clock text-[10px]"></i> ${startTime || '--:--'} - ${endTime || '--:--'}</span>`;
        }

        let disableToggleBtn = '';
        if (type === 'Wajib') {
            const iconSwitch = isDisabled ? 'fa-toggle-off text-slate-600' : 'fa-toggle-on text-emerald-400';
            disableToggleBtn = `<button onclick="toggleDisableWajib('${act.id}')" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-base shadow-sm"><i class="fa-solid ${iconSwitch}"></i></button>`;
        }

        const meta = getCategoryMeta(category);
        const card = document.createElement('div');
        card.className = 'p-4 rounded-2xl border transition-all duration-300 ' + (isDisabled ? 'opacity-40 bg-slate-950 border-slate-900' : (isDone ? 'bg-emerald-950/10 border-emerald-500/30 shadow-sm' : 'bg-slate-950 border-slate-800 hover:border-slate-700/80 hover:shadow-lg hover:-translate-y-1'));

        card.innerHTML = `
            <div class="flex justify-between items-start gap-2">
                <div class="overflow-hidden w-full">
                    <div class="flex flex-wrap gap-1 items-center">
                        <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${type === 'Wajib' ? 'bg-rose-500/20 text-rose-400' : 'bg-blue-500/20 text-blue-400'}">${type}</span>
                        <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${meta.color}"><i class="${meta.icon} mr-1"></i>${category}</span>
                    </div>
                    <h4 class="font-bold text-sm mt-2 truncate ${isDone ? 'line-through text-slate-500' : 'text-slate-100'}">${name}</h4>
                    <div class="flex flex-col items-start gap-0.5">
                        ${timeRangeBadge}
                        <p class="text-xs text-slate-400 mt-1 truncate">${desc}</p>
                    </div>
                </div>
                <div class="flex gap-1 shrink-0 ml-2">
                    ${disableToggleBtn}
                    <button onclick="toggleTaskDone('${act.id}')" ${isDisabled ? 'disabled' : ''} class="clickable-effect p-2 rounded-xl transition-colors ${isDone ? 'bg-emerald-600 text-white hover:bg-emerald-500' : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'}"><i class="fa-solid fa-check text-xs"></i></button>
                    <button onclick="editTask('${act.id}')" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-blue-400 transition-colors hover:bg-slate-800 hover:text-blue-300"><i class="fa-solid fa-pen text-xs"></i></button>
                    <button onclick="deleteTask('${act.id}')" class="clickable-effect p-2 rounded-xl bg-slate-900 border border-slate-800 text-rose-500 transition-colors hover:bg-slate-800 hover:text-rose-400"><i class="fa-solid fa-trash text-xs"></i></button>
                </div>
            </div>

            <div class="mt-4 pt-3 border-t border-slate-900/60 space-y-2 ${isDisabled ? 'pointer-events-none opacity-20' : ''}">
                <div class="flex justify-between text-xs">
                    <span class="text-slate-400">Waktu Tercapai:</span>
                    <span class="font-bold text-slate-200" id="sliderValLabel-${act.id}">${formatMinutes(completedMin)} / ${formatMinutes(targetMin)} (${progressPercent}%)</span>
                </div>
                <div class="flex items-center gap-3">
                    <input type="range" min="0" max="${sliderMax}" value="${completedMin}"
                        class="w-full accent-blue-500 cursor-pointer h-1.5 rounded-lg bg-slate-800 appearance-none slider-smooth"
                        oninput="handleSliderInput('${act.id}', this.value, ${targetMin})"
                        style="transition: all 0.1s ease-out;">
                </div>
            </div>
        `;
        return card;
    } catch (error) {
        console.error('createActivityCard error:', error, act);
        return null;
    }
}

window.toggleTaskDone = function(id) {
    const task = habitsData.activities.find(a => a.id === id);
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
// 7. FITUR: PENJADWALAN JADWAL (SCHEDULER ENGINE)
// ==========================================
function renderSchedulerTable() {
    const tbody = document.getElementById('schedulerTableBody');
    if (!tbody) return;
    const parentTab = document.getElementById('tab-scheduler');
    if (parentTab && parentTab.classList.contains('hidden')) return;
    tbody.innerHTML = '';

    let sortedSchedules = [...(habitsData.schedules || [])];
    sortedSchedules.sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));

    if (sortedSchedules.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="p-4 text-center text-slate-500 text-xs">Belum ada acara atau kegiatan terjadwal.</td></tr>';
        return;
    }

    sortedSchedules.forEach(item => {
        const meta = getCategoryMeta(item.category);
        const tr = document.createElement('tr');
        tr.className = 'hover:bg-slate-900/50 transition-colors';
        tr.innerHTML = `
            <td class="p-4 font-medium text-slate-400 text-xs">${item.date}</td>
            <td class="p-4 text-xs font-bold text-amber-400"><i class="fa-regular fa-clock"></i> ${item.time}</td>
            <td class="p-4 font-bold text-slate-200">${item.name}</td>
            <td class="p-4"><span class="px-2 py-0.5 rounded text-[10px] font-bold border ${meta.color}"><i class="${meta.icon} mr-1"></i>${item.category}</span></td>
            <td class="p-4 text-xs text-slate-400 truncate max-w-xs">${item.desc || '-'}</td>
            <td class="p-4 text-center space-x-1">
                <button onclick="editSchedule('${item.id}')" class="clickable-effect text-blue-400 hover:bg-slate-800 p-1.5 rounded-lg"><i class="fa-solid fa-pen-to-square"></i></button>
                <button onclick="deleteSchedule('${item.id}')" class="clickable-effect text-rose-500 hover:bg-slate-800 p-1.5 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// ==========================================
// 8. FITUR DIARY (DENGAN TANGGAL & STICKY NOTE)
// ==========================================
function renderNotesList() {
    const container = document.getElementById('notesContainer');
    if (!container) return;
    const parentTab = document.getElementById('tab-notes');
    if (parentTab && parentTab.classList.contains('hidden')) return;
    container.innerHTML = '';

    let sortedNotes = [...(habitsData.notes || [])].sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.timestamp || 0) - (a.timestamp || 0);
    });

    if (sortedNotes.length === 0) {
        container.innerHTML = `
            <div class="col-span-full p-8 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-slate-800">
                <i class="fa-solid fa-note-sticky text-2xl mb-2 text-slate-600 block"></i>
                Belum menulis berkas lembar evaluasi diary untuk tanggal ini.
            </div>`;
        return;
    }

    sortedNotes.forEach(note => {
        const diaryCard = document.createElement('div');
        diaryCard.className = 'sticky-note-card p-5 rounded-2xl border cursor-pointer select-none relative flex flex-col justify-between space-y-4 shadow-lg transition-all duration-300 transform hover:-translate-y-2 hover:shadow-2xl';

        const displayTime = note.timestamp ? new Date(note.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';

        diaryCard.innerHTML = `
            <div class="space-y-3 text-xs">
                <div class="flex justify-between items-center border-b border-black/20 pb-2">
                    <div class="flex items-center gap-2">
                        <i class="fa-solid fa-calendar-day text-emerald-400 text-[11px]"></i>
                        <span class="font-mono text-[11px] text-slate-700 dark:text-slate-300 font-bold">${note.date}</span>
                    </div>
                    <div class="flex gap-1">
                        <button onclick="event.stopPropagation(); editNote('${note.id}')" class="clickable-effect text-blue-400 hover:bg-slate-800/50 p-1 rounded-lg text-xs transition-colors"><i class="fa-solid fa-marker"></i></button>
                        <button onclick="event.stopPropagation(); deleteNote('${note.id}')" class="clickable-effect text-rose-500 hover:bg-slate-800/50 p-1 rounded-lg text-xs transition-colors"><i class="fa-solid fa-trash-can"></i></button>
                    </div>
                </div>
                <div class="space-y-2">
                    <div>
                        <span class="block text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">📋 Aktivitas</span>
                        <p class="text-slate-700 dark:text-slate-300 mt-0.5 text-xs leading-relaxed line-clamp-3">${(note.done || '').substring(0, 100)}${(note.done || '').length > 100 ? '...' : ''}</p>
                    </div>
                    <div class="text-right">
                        <span class="text-[9px] text-slate-500"><i class="fa-regular fa-clock"></i> ${displayTime}</span>
                    </div>
                </div>
            </div>
            <div class="pt-2 border-t border-black/10 text-right">
                <span class="bg-emerald-500/20 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider">Diary Entry</span>
            </div>
        `;

        diaryCard.addEventListener('click', () => openNoteDetail(note.id));
        container.appendChild(diaryCard);
    });
}

function openNoteDetail(id) {
    const note = habitsData.notes.find(n => n.id === id);
    if (!note) return;

    const dateEl = document.getElementById('detailNoteDate');
    const doneEl = document.getElementById('detailNoteDone');
    const progressEl = document.getElementById('detailNoteProgress');
    const futureEl = document.getElementById('detailNoteFuture');
    const tsEl = document.getElementById('detailNoteTimestamp');

    if (dateEl) dateEl.innerText = note.date;
    if (doneEl) doneEl.innerText = note.done || '';
    if (progressEl) progressEl.innerText = note.progress || '';
    if (futureEl) futureEl.innerText = note.future || '';
    if (tsEl && note.timestamp) {
        tsEl.innerHTML = '<i class="fa-regular fa-clock"></i> Dibuat: ' + new Date(note.timestamp).toLocaleString('id-ID');
    }

    const modal = document.getElementById('noteDetailModal');
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
}

function closeNoteDetailModal() {
    const modal = document.getElementById('noteDetailModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
}

function setupNoteEventListeners() {
    const noteForm = document.getElementById('noteForm');
    if (noteForm) {
        noteForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('editNoteId') ? document.getElementById('editNoteId').value : '';
            const noteDate = document.getElementById('noteDate') ? document.getElementById('noteDate').value : '';
            const done = document.getElementById('noteDone') ? document.getElementById('noteDone').value : '';
            const progress = document.getElementById('noteProgress') ? document.getElementById('noteProgress').value : '';
            const future = document.getElementById('noteFuture') ? document.getElementById('noteFuture').value : '';

            if (!noteDate) {
                alert('Tanggal harus diisi!');
                return;
            }

            if (id) {
                const note = habitsData.notes.find(n => n.id === id);
                if (note) {
                    note.date = noteDate;
                    note.done = done;
                    note.progress = progress;
                    note.future = future;
                    note.timestamp = Date.now();
                    showToast('Diary diperbarui!');
                }
            } else {
                habitsData.notes.push({
                    id: 'diary_' + Date.now(),
                    date: noteDate,
                    done: done,
                    progress: progress,
                    future: future,
                    timestamp: Date.now()
                });
                showToast('Diary harian disimpan!');
            }
            saveData();
            closeNoteModal();
            renderNotesList();
            renderApp();
        });
    }
}

function openNoteModal() {
    const modal = document.getElementById('noteModal');
    if (modal) {
        const dateInput = document.getElementById('noteDate');
        if (dateInput) dateInput.value = currentDate;
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
}

function closeNoteModal() {
    const form = document.getElementById('noteForm');
    if (form) form.reset();
    const idInput = document.getElementById('editNoteId');
    if (idInput) idInput.value = '';
    const title = document.getElementById('noteModalTitle');
    if (title) title.innerText = 'Tulis Diary Baru';
    const modal = document.getElementById('noteModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
}

window.editNote = function(id) {
    const note = habitsData.notes.find(n => n.id === id);
    if (note) {
        const idInput = document.getElementById('editNoteId');
        const dateInput = document.getElementById('noteDate');
        const doneInput = document.getElementById('noteDone');
        const progressInput = document.getElementById('noteProgress');
        const futureInput = document.getElementById('noteFuture');
        const title = document.getElementById('noteModalTitle');

        if (idInput) idInput.value = note.id;
        if (dateInput) dateInput.value = note.date;
        if (doneInput) doneInput.value = note.done || '';
        if (progressInput) progressInput.value = note.progress || '';
        if (futureInput) futureInput.value = note.future || '';
        if (title) title.innerText = 'Edit Diary';
        openNoteModal();
    }
};

window.deleteNote = function(id) {
    if (confirm('Hapus lembar diary ini?')) {
        habitsData.notes = habitsData.notes.filter(n => n.id !== id);
        saveData();
        renderNotesList();
        showToast('Diary dihapus.');
    }
};

// ==========================================
// 9. TRADING JOURNAL MANAGEMENT
// ==========================================
function getPreviousDayEquity(targetDateStr) {
    let sortedJournals = [...(habitsData.journals || [])].sort((a, b) => a.date.localeCompare(b.date));
    let lastEquity = 0;
    for (let j of sortedJournals) {
        if (j.date < targetDateStr) lastEquity = parseFloat(j.equityAkhir) || 0;
        else break;
    }
    return formatMoney(lastEquity); 
}

window.addNewTradeRow = function(pair = '', priceAwal = '', priceAkhir = '', pnl = '', reason = '') {
    const container = document.getElementById('tradesDynamicContainer');
    if (!container) return;

    const index = container.children.length;
    const tradeDiv = document.createElement('div');
    tradeDiv.className = 'trade-item-row p-3 bg-slate-950 border border-slate-800 rounded-xl relative space-y-2 pt-6 shadow-sm';

    tradeDiv.innerHTML = `
        <button type="button" onclick="this.parentElement.remove(); calculateEndDayEquity();" class="clickable-effect absolute top-1.5 right-2 text-rose-400 hover:text-rose-300 text-[11px] font-bold"><i class="fa-solid fa-trash-can"></i> Hapus</button>
        <span class="absolute top-1 left-2.5 font-mono text-[9px] text-slate-500 uppercase tracking-wide">Posisi #${index + 1}</span>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
                <label class="block text-[9px] text-slate-500">Pair Asset</label>
                <input type="text" value="${pair}" placeholder="XAUUSD" required class="t-pair w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white">
            </div>
            <div>
                <label class="block text-[9px] text-slate-500">Harga Open</label>
                <input type="number" step="any" value="${priceAwal}" placeholder="0.0" required class="t-open w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-white">
            </div>
            <div>
                <label class="block text-[9px] text-slate-500">Harga Close</label>
                <input type="number" step="any" value="${priceAkhir}" placeholder="0.0" required class="t-close w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-white">
            </div>
            <div>
                <label class="block text-[9px] text-slate-500">PnL ($)</label>
                <input type="number" step="any" value="${pnl}" oninput="syncTotalPnlFromRows()" placeholder="PnL" required class="t-pnl w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs font-mono text-orange-400 font-bold">
            </div>
        </div>
        <div>
            <label class="block text-[9px] text-slate-500">Alasan Entry / Catatan</label>
            <input type="text" value="${reason}" placeholder="Breakout H4" required class="t-reason w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-300">
        </div>
    `;
    container.appendChild(tradeDiv);
};

window.syncTotalPnlFromRows = function() {
    const container = document.getElementById('tradesDynamicContainer');
    if (!container) return;
    let totalPnl = 0;
    container.querySelectorAll('.t-pnl').forEach(input => totalPnl += parseFloat(input.value) || 0);
    const totalPnlInput = document.getElementById('jTotalPnl');
    if (totalPnlInput) {
        totalPnlInput.value = formatMoney(totalPnl);
        calculateEndDayEquity();
    }
};

window.calculateEndDayEquity = function() {
    const dateInput = document.getElementById('journalDate');
    const pnlInput = document.getElementById('jTotalPnl');
    const eqAkhirInput = document.getElementById('jEquityAkhir');

    if (!dateInput || !pnlInput || !eqAkhirInput) return;
    const eqAwal = getPreviousDayEquity(dateInput.value);
    const pnl = parseFloat(pnlInput.value) || 0;
    eqAkhirInput.value = formatMoney(eqAwal + pnl);
};

function renderJournalsList() {
    const container = document.getElementById('journalContainer');
    if (!container) return;
    const parentTab = document.getElementById('tab-journal');
    if (parentTab && parentTab.classList.contains('hidden')) return;
    container.innerHTML = '';

    let sortedJournals = [...(habitsData.journals || [])].sort((a, b) => b.date.localeCompare(a.date));

    if (sortedJournals.length === 0) {
        container.innerHTML = `
            <div class="col-span-full p-10 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-dashed border-slate-800">
                <i class="fa-solid fa-box-open text-3xl mb-2 text-slate-700 block"></i>
                Belum ada berkas jurnal trading finansial. Mulai catat transaksi kamu di sini!
            </div>`;
        return;
    }

    sortedJournals.forEach(j => {
        const totalTradesCount = j.trades ? j.trades.length : 0;
        const pnlNum = formatMoney(j.totalPnl); 
        const pnlClass = pnlNum > 0 ? 'text-emerald-400' : (pnlNum < 0 ? 'text-rose-500' : 'text-slate-400');
        const pnlSign = pnlNum > 0 ? '+' : '';

        const stickNode = document.createElement('div');
        stickNode.className = 'sticky-note-card p-5 rounded-2xl border cursor-pointer select-none relative flex flex-col justify-between space-y-4 shadow-lg transition-all duration-300 transform hover:-translate-y-2 hover:shadow-2xl';

        stickNode.innerHTML = `
            <div onclick="openJournalDetailView('${j.id}')" class="space-y-2">
                <div class="flex justify-between items-center border-b border-black/20 pb-1.5">
                    <span class="font-mono font-black text-xs text-slate-700 dark:text-slate-300"><i class="fa-solid fa-calendar text-[10px] text-amber-500 mr-1"></i> ${j.date}</span>
                    <span class="text-[10px] uppercase font-bold text-slate-500 tracking-wider bg-black/20 px-2 py-0.5 rounded-md"><i class="fa-solid fa-bolt text-[9px] text-orange-400"></i> Trade J</span>
                </div>
                <div class="bg-black/10 p-2.5 rounded-xl border border-slate-800/40 space-y-1">
                    <div class="flex justify-between text-[10px] text-slate-500 font-bold">
                        <span>TRADE COUNTER</span>
                        <span>NET PNL</span>
                    </div>
                    <div class="flex justify-between items-center font-mono">
                        <span class="text-xs text-slate-800 dark:text-white font-bold">${totalTradesCount} Kali Trade</span>
                        <span class="text-xs font-black ${pnlClass}">${pnlSign}${pnlNum}</span>
                    </div>
                </div>
            </div>
            <div class="pt-2 border-t border-black/10 flex justify-between items-center text-[10px] text-slate-500">
                <span class="italic truncate max-w-[130px]">"${j.quote || 'No quote.'}"</span>
                <div class="flex gap-2">
                    <button onclick="editJournal('${j.id}')" class="clickable-effect text-blue-400 hover:bg-slate-800/50 p-1 rounded-lg"><i class="fa-solid fa-marker"></i></button>
                    <button onclick="deleteJournal('${j.id}')" class="clickable-effect text-rose-500 hover:bg-slate-800/50 p-1 rounded-lg"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </div>
        `;
        container.appendChild(stickNode);
    });
}

function setupJournalEventListeners() {
    const form = document.getElementById('journalForm');
    const dateInput = document.getElementById('journalDate');

    if (dateInput) {
        dateInput.addEventListener('change', () => {
            const eqAwal = getPreviousDayEquity(dateInput.value);
            const label = document.getElementById('labelEquityAwal');
            if (label) label.innerText = eqAwal;
            calculateEndDayEquity();
        });
    }

    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('editJournalId') ? document.getElementById('editJournalId').value : '';
            const date = document.getElementById('journalDate') ? document.getElementById('journalDate').value : '';
            const quote = document.getElementById('jQuote') ? document.getElementById('jQuote').value : '';
            const totalPnl = document.getElementById('jTotalPnl') ? document.getElementById('jTotalPnl').value : '0';
            const equityAkhir = document.getElementById('jEquityAkhir') ? document.getElementById('jEquityAkhir').value : '0';

            const tradesData = [];
            document.querySelectorAll('.trade-item-row').forEach(row => {
                const pair = row.querySelector('.t-pair');
                const open = row.querySelector('.t-open');
                const close = row.querySelector('.t-close');
                const pnl = row.querySelector('.t-pnl');
                const reason = row.querySelector('.t-reason');
                tradesData.push({
                    pair: pair ? pair.value : '',
                    open: open ? open.value : '',
                    close: close ? close.value : '',
                    pnl: pnl ? pnl.value : '',
                    reason: reason ? reason.value : ''
                });
            });

            const equityAwalCalculated = getPreviousDayEquity(date);

            if (id) {
                const journalObj = habitsData.journals.find(j => j.id === id);
                if (journalObj) {
                    journalObj.date = date;
                    journalObj.quote = quote;
                    journalObj.equityAwal = equityAwalCalculated;
                    journalObj.totalPnl = totalPnl;
                    journalObj.equityAkhir = equityAkhir;
                    journalObj.trades = tradesData;
                    showToast('Jurnal trading diperbarui!');
                }
            } else {
                if (habitsData.journals.some(j => j.date === date)) {
                    alert('Jurnal pada tanggal tersebut sudah ada!');
                    return;
                }
                habitsData.journals.push({
                    id: 'journ_' + Date.now(),
                    date: date,
                    quote: quote,
                    equityAwal: equityAwalCalculated,
                    totalPnl: totalPnl,
                    equityAkhir: equityAkhir,
                    trades: tradesData
                });
                showToast('Jurnal trading disimpan!');
            }
            saveData();
            closeJournalModal();
            renderJournalsList();
            renderTargetsList();
        });
    }
}

window.openJournalModal = function() {
    const modal = document.getElementById('journalModal');
    if (modal) {
        const dateInput = document.getElementById('journalDate');
        if (dateInput) dateInput.value = currentDate;
        const eqAwal = getPreviousDayEquity(currentDate);
        const label = document.getElementById('labelEquityAwal');
        if (label) label.innerText = eqAwal;
        const container = document.getElementById('tradesDynamicContainer');
        if (container) container.innerHTML = '';
        const eqAkhir = document.getElementById('jEquityAkhir');
        if (eqAkhir) eqAkhir.value = eqAwal;
        const quote = document.getElementById('jQuote');
        if (quote) quote.value = '';
        const totalPnl = document.getElementById('jTotalPnl');
        if (totalPnl) totalPnl.value = '0';
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
};

window.closeJournalModal = function() {
    const form = document.getElementById('journalForm');
    if (form) form.reset();
    const idInput = document.getElementById('editJournalId');
    if (idInput) idInput.value = '';
    const modal = document.getElementById('journalModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
};

window.openJournalDetailView = function(id) {
    const j = habitsData.journals.find(item => item.id === id);
    if (!j) return;

    const dateEl = document.getElementById('vJournalDate');
    const quoteEl = document.getElementById('vjQuote');
    const eqAwalEl = document.getElementById('vjEquityAwal');
    const pnlEl = document.getElementById('vjNetPnl');
    const eqAkhirEl = document.getElementById('vjEquityAkhir');
    const listContainer = document.getElementById('vjTradesListContainer');
    const totalEl = document.getElementById('vjTotalTradesCount');

    if (dateEl) dateEl.innerText = j.date;
    if (quoteEl) quoteEl.innerText = j.quote || 'Keep growing.';
    if (eqAwalEl) eqAwalEl.innerText = formatMoney(j.equityAwal);
    if (pnlEl) pnlEl.innerText = formatMoney(j.totalPnl);
    if (eqAkhirEl) eqAkhirEl.innerText = formatMoney(j.equityAkhir);

    const pnlNum = formatMoney(j.totalPnl);
    if (pnlEl) {
        pnlEl.className = 'font-bold ' + (pnlNum > 0 ? 'text-emerald-400' : (pnlNum < 0 ? 'text-rose-500' : 'text-slate-400'));
    }

    if (listContainer) {
        listContainer.innerHTML = '';
        const totalTrades = j.trades ? j.trades.length : 0;
        if (totalEl) totalEl.innerText = totalTrades;

        if (totalTrades === 0) {
            listContainer.innerHTML = '<p class="text-slate-500 italic py-2">Tidak ada transaksi trade.</p>';
        } else {
            j.trades.forEach((t, i) => {
                const subPnl = formatMoney(t.pnl); 
                const subClass = subPnl > 0 ? 'text-emerald-400' : (subPnl < 0 ? 'text-rose-500' : 'text-slate-400');
                listContainer.innerHTML += `
                    <div class="p-2.5 bg-slate-900 border border-slate-800 rounded-xl space-y-1 hover:border-slate-700 transition-colors">
                        <div class="flex justify-between text-[10px] font-bold">
                            <span class="text-slate-300 font-mono">#${i+1} Asset: <b class="text-orange-400">${t.pair}</b></span>
                            <span class="${subClass}">PnL: ${subPnl > 0 ? '+' : ''}${subPnl}</span>
                        </div>
                        <div class="text-[11px] text-slate-400 font-mono">Open: ${t.open} | Close: ${t.close}</div>
                        <div class="text-[11px] text-slate-500"><b class="text-slate-400">Notes:</b> ${t.reason}</div>
                    </div>`;
            });
        }
    }

    const editBtn = document.getElementById('btnEditJournalDirect');
    const deleteBtn = document.getElementById('btnDeleteJournalDirect');
    if (editBtn) editBtn.onclick = () => { closeJournalDetailModal(); editJournal(j.id); };
    if (deleteBtn) deleteBtn.onclick = () => { closeJournalDetailModal(); deleteJournal(j.id); };

    const modal = document.getElementById('journalDetailModal');
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
};

function closeJournalDetailModal() {
    const modal = document.getElementById('journalDetailModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
}

window.editJournal = function(id) {
    const j = habitsData.journals.find(item => item.id === id);
    if (!j) return;
    const idInput = document.getElementById('editJournalId');
    const dateInput = document.getElementById('journalDate');
    const quoteInput = document.getElementById('jQuote');
    const pnlInput = document.getElementById('jTotalPnl');
    const eqAkhirInput = document.getElementById('jEquityAkhir');
    const labelEqAwal = document.getElementById('labelEquityAwal');

    if (idInput) idInput.value = j.id;
    if (dateInput) dateInput.value = j.date;
    if (quoteInput) quoteInput.value = j.quote || '';
    if (pnlInput) pnlInput.value = formatMoney(j.totalPnl);
    if (eqAkhirInput) eqAkhirInput.value = formatMoney(j.equityAkhir);
    if (labelEqAwal) labelEqAwal.innerText = formatMoney(j.equityAwal);

    const container = document.getElementById('tradesDynamicContainer');
    if (container) {
        container.innerHTML = '';
        if (j.trades) j.trades.forEach(t => addNewTradeRow(t.pair, t.open, t.close, formatMoney(t.pnl), t.reason));
    }

    const modal = document.getElementById('journalModal');
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
};

window.deleteJournal = function(id) {
    const target = habitsData.journals.find(j => j.id === id);
    if (!target) return;
    if (confirm('Hapus permanen berkas jurnal tanggal ' + target.date + '?')) {
        habitsData.journals = habitsData.journals.filter(j => j.id !== id);
        saveData();
        renderJournalsList();
        renderTargetsList();
        showToast('Jurnal dihapus.');
    }
};

// ==========================================
// 10. ANIMASI PERPINDAHAN TAB NAVIGATION
// ==========================================
function switchTab(tabId) {
    const activeClass = 'active-tab';
    const currentActiveTab = document.querySelector('.tab-content.active-tab');

    if (currentActiveTab && currentActiveTab.id === 'tab-' + tabId) return;

    document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.mobile-nav-link').forEach(el => el.classList.remove('active'));

    if (currentActiveTab) {
        currentActiveTab.classList.add('fade-out');

        setTimeout(() => {
            currentActiveTab.classList.remove(activeClass, 'fade-out');
            currentActiveTab.classList.add('hidden');

            const nextTab = document.getElementById('tab-' + tabId);
            if (nextTab) {
                nextTab.classList.remove('hidden');
                setTimeout(() => {
                    nextTab.classList.add(activeClass);
                    const picker = document.getElementById('globalDatePicker');
                    if (picker) { currentDate = picker.value; }

                    if (tabId === 'dashboard') {
                        renderDashboardMetrics();
                        renderLiveDashboardDisplay();
                        renderTodoList();
                        renderSchoolTasks();
                    } else if (tabId === 'activities') { renderActivitiesList(); } else if (tabId === 'scheduler') { renderSchedulerTable(); } else if (tabId === 'notes') { renderNotesList(); } else if (tabId === 'journal') { renderJournalsList(); renderTargetsList(); } else if (tabId === 'target') {
                        currentTargetFilter = 'All';
                        renderTargetsList();
                        highlightActiveTargetFilter('All');
                    }
                }, 10);
            }
        }, 200);
    } else {
        const nextTab = document.getElementById('tab-' + tabId);
        if (nextTab) {
            nextTab.classList.remove('hidden');
            nextTab.classList.add(activeClass);
            if (tabId === 'target') {
                currentTargetFilter = 'All';
                renderTargetsList();
                highlightActiveTargetFilter('All');
            }
        }
    }

    document.querySelectorAll('[onclick="switchTab(\'' + tabId + '\')"]').forEach(nav => nav.classList.add('active'));
}
window.switchTab = switchTab;

// ==========================================
// 11. GLOBAL UTILS ENGINE & STREAK LOCAL FIX
// ==========================================
function calculateStreak() {
    let uniqueDates = [...new Set((habitsData.activities || []).filter(a => a.isDone && !a.isDisabled).map(a => a.date))];
    uniqueDates.sort((a, b) => b.localeCompare(a));
    let streak = 0;
    let checkDateObj = new Date();

    for (let i = 0; i < 365; i++) {
        const year = checkDateObj.getFullYear();
        const month = String(checkDateObj.getMonth() + 1).padStart(2, '0');
        const day = String(checkDateObj.getDate()).padStart(2, '0');
        const dateStr = year + '-' + month + '-' + day;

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
    const form = document.getElementById('taskForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('editTaskId') ? document.getElementById('editTaskId').value : '';
            const name = document.getElementById('taskName') ? document.getElementById('taskName').value : '';
            const category = document.getElementById('taskCategory') ? document.getElementById('taskCategory').value : 'Belajar';
            const type = document.getElementById('taskType') ? document.getElementById('taskType').value : 'Fleksibel';
            const hr = parseInt(document.getElementById('taskTargetHours') ? document.getElementById('taskTargetHours').value : 0) || 0;
            const min = parseInt(document.getElementById('taskTargetMinutes') ? document.getElementById('taskTargetMinutes').value : 0) || 0;
            const targetMin = (hr * 60) + min;
            const desc = document.getElementById('taskDesc') ? document.getElementById('taskDesc').value : '';
            const startTime = document.getElementById('taskStartTime') ? document.getElementById('taskStartTime').value : '';
            const endTime = document.getElementById('taskEndTime') ? document.getElementById('taskEndTime').value : '';

            if (!name) {
                alert('Nama aktivitas wajib diisi!');
                return;
            }

            if (id) {
                const task = habitsData.activities.find(a => a.id === id);
                if (task) {
                    const oldName = task.name;
                    const isWajib = (task.type === 'Wajib');

                    task.name = name;
                    task.category = category;
                    task.type = type;
                    task.targetMin = targetMin;
                    task.desc = desc;
                    task.startTime = startTime;
                    task.endTime = endTime;

                    if (isWajib) {
                        const otherTasks = habitsData.activities.filter(a =>
                            a.type === 'Wajib' && a.name === oldName && a.id !== id
                        );
                        otherTasks.forEach(t => {
                            t.name = name;
                            t.category = category;
                            t.targetMin = targetMin;
                            t.desc = desc;
                            t.startTime = startTime;
                            t.endTime = endTime;
                        });

                        const template = habitsData.wajibTemplates.find(t => t.name === oldName);
                        if (template) {
                            template.name = name;
                            template.category = category;
                            template.targetMin = targetMin;
                            template.desc = desc;
                            template.startTime = startTime;
                            template.endTime = endTime;
                        }
                    }

                    showToast('Aktivitas diperbarui!');
                }
            } else {
                habitsData.activities.push({
                    id: 'act_' + Date.now(),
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
                    endTime: endTime
                });
                if (type === 'Wajib') {
                    if (!habitsData.wajibTemplates.some(t => t.name === name)) {
                        habitsData.wajibTemplates.push({
                            id: 'tmpl_' + Date.now(),
                            name: name,
                            category: category,
                            targetMin: targetMin,
                            desc: desc,
                            startTime: startTime,
                            endTime: endTime,
                            isDisabled: false
                        });
                    }
                }
                showToast('Aktivitas ditambahkan!');
            }
            saveData();
            closeModal();
            renderApp();
        });
    }

    const datePicker = document.getElementById('globalDatePicker');
    if (datePicker) {
        datePicker.addEventListener('change', (e) => {
            currentDate = e.target.value;
            updateDateDisplay();
            generateWajibTasksForDate(currentDate);
            renderApp();
        });
    }

    const filterEl = document.getElementById('filterCategory');
    if (filterEl) filterEl.addEventListener('change', renderActivitiesList);

    const tToggle = document.getElementById('themeToggle');
    if (tToggle) {
        tToggle.addEventListener('click', () => {
            const isLight = document.documentElement.classList.toggle('light');
            document.documentElement.classList.toggle('dark', !isLight);
            localStorage.setItem('theme', isLight ? 'light' : 'dark');
            updateThemeUI(isLight);
        });
    }
}

function setupSidebarEvents() {
    const menuBtnTop = document.getElementById('mobileMenuBtn');
    const closeBtn = document.getElementById('closeSidebarBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    if (menuBtnTop) menuBtnTop.addEventListener('click', () => { if (sidebar) sidebar.classList.remove('-translate-x-full'); if (overlay) { overlay.classList.remove('hidden');
            setTimeout(() => overlay.classList.add('opacity-100'), 10); } });
    if (closeBtn) closeBtn.addEventListener('click', () => { if (sidebar) sidebar.classList.add('-translate-x-full'); if (overlay) overlay.classList.remove('opacity-100');
        setTimeout(() => overlay.classList.add('hidden'), 250); });
    if (overlay) overlay.addEventListener('click', () => { if (sidebar) sidebar.classList.add('-translate-x-full');
        overlay.classList.remove('opacity-100');
        setTimeout(() => overlay.classList.add('hidden'), 250); });
}

window.toggleDisableWajib = function(id) {
    const task = habitsData.activities.find(a => a.id === id);
    if (task) {
        task.isDisabled = !task.isDisabled;
        if (task.isDisabled) { task.completedMin = 0;
            task.isDone = false; }
        saveData();
        renderApp();
    }
};

window.editTask = function(id) {
    const task = habitsData.activities.find(a => a.id === id);
    if (task) {
        const idInput = document.getElementById('editTaskId');
        const nameInput = document.getElementById('taskName');
        const catInput = document.getElementById('taskCategory');
        const typeInput = document.getElementById('taskType');
        const hoursInput = document.getElementById('taskTargetHours');
        const minsInput = document.getElementById('taskTargetMinutes');
        const descInput = document.getElementById('taskDesc');
        const startInput = document.getElementById('taskStartTime');
        const endInput = document.getElementById('taskEndTime');

        if (idInput) idInput.value = task.id;
        if (nameInput) nameInput.value = task.name;
        if (catInput) catInput.value = task.category;
        if (typeInput) typeInput.value = task.type;
        if (hoursInput) hoursInput.value = Math.floor((task.targetMin || 0) / 60);
        if (minsInput) minsInput.value = (task.targetMin || 0) % 60;
        if (descInput) descInput.value = task.desc || '';
        if (startInput) startInput.value = task.startTime || '';
        if (endInput) endInput.value = task.endTime || '';
        openModal();
    }
};

window.deleteTask = function(id) {
    const taskToDelete = habitsData.activities.find(a => a.id === id);
    if (!taskToDelete) return;
    if (confirm('Hapus permanen aktivitas "' + taskToDelete.name + '"?')) {
        if (taskToDelete.type === 'Wajib') habitsData.wajibTemplates = habitsData.wajibTemplates.filter(tmpl => tmpl.name !== taskToDelete.name);
        habitsData.activities = habitsData.activities.filter(a => a.id !== id);
        saveData();
        renderApp();
        showToast('Aktivitas berhasil dihapus.');
    }
};

function saveData() { localStorage.setItem('habitsData', JSON.stringify(habitsData)); }

function formatMinutes(m) { return Math.floor(m / 60) + 'j ' + (m % 60) + 'm'; }

function formatMoney(num) { 
    const val = parseFloat(num) || 0; 
    return Number.isInteger(val) ? val : parseFloat(val.toFixed(2)); 
}

// ==========================================
// AMAN UNTUK MOBILE LAYOUT
// ==========================================
window.openModal = function() {
    const m = document.getElementById('taskModal');
    if (m) {
        m.classList.remove('hidden');
        setTimeout(() => {
            m.classList.add('opacity-100', 'scale-100');
            m.classList.remove('scale-95');
        }, 10);
    }
};

window.closeModal = function() {
    const form = document.getElementById('taskForm');
    if (form) form.reset();
    const idInput = document.getElementById('editTaskId');
    if (idInput) idInput.value = '';
    const m = document.getElementById('taskModal');
    if (m) {
        m.classList.remove('opacity-100', 'scale-100');
        m.classList.add('scale-95');
        setTimeout(() => m.classList.add('hidden'), 300);
    }
};

function setupSchedulerEventListeners() {
    const form = document.getElementById('schedulerForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('editSchedId') ? document.getElementById('editSchedId').value : '';
            const name = document.getElementById('schedName') ? document.getElementById('schedName').value : '';
            const date = document.getElementById('schedDate') ? document.getElementById('schedDate').value : '';
            const time = document.getElementById('schedTime') ? document.getElementById('schedTime').value : '';
            const category = document.getElementById('schedCategory') ? document.getElementById('schedCategory').value : 'Lainnya';
            const desc = document.getElementById('schedDesc') ? document.getElementById('schedDesc').value : '';

            if (!name || !date || !time) {
                alert('Nama, Tanggal, dan Jam wajib diisi!');
                return;
            }

            if (id) {
                const item = habitsData.schedules.find(s => s.id === id);
                if (item) {
                    item.name = name;
                    item.date = date;
                    item.time = time;
                    item.category = category;
                    item.desc = desc;
                    showToast('Jadwal diperbarui!');
                }
            } else {
                habitsData.schedules.push({ id: 'sched_' + Date.now(), name: name, date: date, time: time, category: category, desc: desc });
                showToast('Jadwal baru disimpan!');
            }
            saveData();
            closeSchedulerModal();
            renderSchedulerTable();
            renderLiveDashboardDisplay();
        });
    }
}

window.openSchedulerModal = function() {
    const m = document.getElementById('schedulerModal');
    if (m) {
        const dateInput = document.getElementById('schedDate');
        if (dateInput) dateInput.value = currentDate;
        m.classList.remove('hidden');
        setTimeout(() => {
            m.classList.add('opacity-100', 'scale-100');
            m.classList.remove('scale-95');
        }, 10);
    }
};

window.closeSchedulerModal = function() {
    const form = document.getElementById('schedulerForm');
    if (form) form.reset();
    const idInput = document.getElementById('editSchedId');
    if (idInput) idInput.value = '';
    const m = document.getElementById('schedulerModal');
    if (m) {
        m.classList.remove('opacity-100', 'scale-100');
        m.classList.add('scale-95');
        setTimeout(() => m.classList.add('hidden'), 300);
    }
};

window.deleteSchedule = function(id) {
    if (confirm('Hapus agenda terjadwal ini?')) {
        habitsData.schedules = habitsData.schedules.filter(s => s.id !== id);
        saveData();
        renderSchedulerTable();
        renderLiveDashboardDisplay();
        showToast('Jadwal dihapus.');
    }
};

window.editSchedule = function(id) {
    const item = habitsData.schedules.find(s => s.id === id);
    if (item) {
        const idInput = document.getElementById('editSchedId');
        const nameInput = document.getElementById('schedName');
        const dateInput = document.getElementById('schedDate');
        const timeInput = document.getElementById('schedTime');
        const catInput = document.getElementById('schedCategory');
        const descInput = document.getElementById('schedDesc');
        const title = document.getElementById('schedModalTitle');

        if (idInput) idInput.value = item.id;
        if (nameInput) nameInput.value = item.name;
        if (dateInput) dateInput.value = item.date;
        if (timeInput) timeInput.value = item.time;
        if (catInput) catInput.value = item.category;
        if (descInput) descInput.value = item.desc || '';
        if (title) title.innerText = 'Edit Jadwal Acara';
        openSchedulerModal();
    }
};

function showToast(msg) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMsg');
    if (toast && toastMsg) {
        toastMsg.innerText = msg;
        toast.className = 'fixed bottom-24 md:bottom-5 right-5 bg-blue-600 text-white px-4 py-3 rounded-xl shadow-2xl z-50 transform translate-y-0 opacity-100 transition-all duration-300 flex items-center gap-2.5 text-xs font-semibold';
        setTimeout(() => {
            toast.className = 'fixed bottom-24 md:bottom-5 right-5 bg-blue-600 text-white px-4 py-3 rounded-xl shadow-2xl z-50 transform translate-y-20 opacity-0 transition-all duration-300 flex items-center gap-2.5 text-xs font-semibold';
        }, 2200);
    }
}

// ==========================================
// 12. TARGET & ROADMAP MANAGEMENT ENGINE
// ==========================================
let currentTargetFilter = 'All';

function highlightActiveTargetFilter(filter) {
    document.querySelectorAll('.target-filter-btn').forEach(btn => {
        btn.classList.remove('active-filter');
        if (btn.dataset.filter === filter) {
            btn.classList.add('active-filter');
        }
    });
}

window.renderTargetsList = function(filter) {
    if (filter === undefined) filter = currentTargetFilter;
    currentTargetFilter = filter;

    const container = document.getElementById('targetsContainer');
    if (!container) return;
    const parentTab = document.getElementById('tab-target');
    if (parentTab && parentTab.classList.contains('hidden')) return;
    container.innerHTML = '';

    highlightActiveTargetFilter(filter);

    let filteredTargets = (habitsData.targets || []).filter(t => filter === 'All' || t.type === filter);

    if (filteredTargets.length === 0) {
        container.innerHTML = `
            <div class="col-span-full p-10 text-center text-slate-500 text-xs bg-slate-950 rounded-2xl border border-dashed border-slate-800">
                <i class="fa-solid fa-bullseye text-4xl mb-3 text-slate-700 block"></i>
                Belum ada target impian yang dibuat. Yuk mulai rencanakan masa depanmu!
            </div>`;
        return;
    }

    filteredTargets.forEach(t => {
        const milestones = t.milestones || [];
        const completedMilestones = milestones.filter(m => m.isDone).length;
        const progressPct = milestones.length > 0 ? Math.round((completedMilestones / milestones.length) * 100) : 0;

        let colorTheme = '';
        if (t.type === 'Seumur Hidup') colorTheme = 'text-purple-400 bg-purple-500/10 border-purple-500/20';
        else if (t.type === 'Tahunan') colorTheme = 'text-blue-400 bg-blue-500/10 border-blue-500/20';
        else if (t.type === 'Bulanan') colorTheme = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
        else colorTheme = 'text-amber-400 bg-amber-500/10 border-amber-500/20';

        const card = document.createElement('div');
        card.className = 'bg-slate-950 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all duration-300 shadow-lg flex flex-col justify-between space-y-4 hover:-translate-y-1';

        let milestonesHTML = milestones.length === 0 ?
            '<p class="text-xs text-slate-600 italic">Belum ada capaian khusus.</p>' :
            '<div class="space-y-1.5 mt-2 max-h-[150px] overflow-y-auto pr-1">' +
            milestones.map((m, idx) => `
                    <div class="flex items-center gap-2 text-xs">
                        <button onclick="toggleMilestoneDone('${t.id}', ${idx})" class="clickable-effect text-[14px] transition-colors ${m.isDone ? 'text-emerald-400' : 'text-slate-600 hover:text-slate-400'}">
                            <i class="fa-${m.isDone ? 'solid fa-circle-check' : 'regular fa-circle'}"></i>
                        </button>
                        <span class="${m.isDone ? 'text-slate-500 line-through' : 'text-slate-300'} truncate" title="${m.name}">${m.name}</span>
                    </div>
                `).join('') + '</div>';

        card.innerHTML = `
            <div>
                <div class="flex justify-between items-start mb-3">
                    <span class="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${colorTheme}">${t.type}</span>
                    <div class="flex gap-1.5">
                        <button onclick="editTarget('${t.id}')" class="clickable-effect text-blue-400 hover:text-blue-300 p-1"><i class="fa-solid fa-pen text-xs"></i></button>
                        <button onclick="deleteTarget('${t.id}')" class="clickable-effect text-rose-500 hover:text-rose-400 p-1"><i class="fa-solid fa-trash text-xs"></i></button>
                    </div>
                </div>
                <h3 class="font-bold text-slate-100 text-sm md:text-base leading-tight">${t.name}</h3>
                <p class="text-[10px] text-slate-500 mt-1"><i class="fa-regular fa-clock mr-1"></i> ${t.deadline || 'Tanpa Tenggat Waktu'}</p>

                <div class="mt-4 pt-3 border-t border-slate-800">
                    <div class="flex justify-between items-end mb-1.5">
                        <span class="text-[10px] font-bold text-sky-400 uppercase tracking-wider"><i class="fa-solid fa-list-check"></i> Capaian</span>
                        <span class="text-[10px] font-mono text-slate-400">${progressPct}%</span>
                    </div>
                    <div class="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden mb-3 border border-slate-800">
                        <div class="bg-gradient-to-r from-sky-500 to-indigo-500 h-full transition-all duration-500" style="width: ${progressPct}%"></div>
                    </div>
                    ${milestonesHTML}
                </div>
            </div>
        `;
        container.appendChild(card);
    });
};

window.toggleMilestoneDone = function(targetId, milestoneIdx) {
    const target = habitsData.targets.find(t => t.id === targetId);
    if (target && target.milestones && target.milestones[milestoneIdx]) {
        target.milestones[milestoneIdx].isDone = !target.milestones[milestoneIdx].isDone;
        saveData();
        renderTargetsList();
    }
};

window.addMilestoneRow = function(name) {
    if (name === undefined) name = '';
    const container = document.getElementById('milestonesDynamicContainer');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'flex items-center gap-2 milestone-item-row';
    row.innerHTML = `
        <div class="flex-1">
            <input type="text" value="${name}" placeholder="Cth: Menguasai HTML & CSS" required class="m-name w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none">
        </div>
        <button type="button" onclick="this.parentElement.remove()" class="clickable-effect p-1.5 text-rose-500 hover:text-rose-400 rounded-md"><i class="fa-solid fa-xmark"></i></button>
    `;
    container.appendChild(row);
};

function setupTargetEventListeners() {
    const form = document.getElementById('targetForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('editTargetId') ? document.getElementById('editTargetId').value : '';
            const name = document.getElementById('targetName') ? document.getElementById('targetName').value : '';
            const type = document.getElementById('targetType') ? document.getElementById('targetType').value : 'Seumur Hidup';
            const deadline = document.getElementById('targetDeadline') ? document.getElementById('targetDeadline').value : '';

            if (!name) {
                alert('Nama target wajib diisi!');
                return;
            }

            const milestonesData = [];
            document.querySelectorAll('.milestone-item-row').forEach(row => {
                const mName = row.querySelector('.m-name');
                if (mName && mName.value.trim() !== '') {
                    milestonesData.push({ name: mName.value.trim(), isDone: false });
                }
            });

            if (id) {
                const targetObj = habitsData.targets.find(t => t.id === id);
                if (targetObj) {
                    targetObj.name = name;
                    targetObj.type = type;
                    targetObj.deadline = deadline;

                    const updatedMilestones = milestonesData.map(newM => {
                        const existing = targetObj.milestones.find(oldM => oldM.name === newM.name);
                        return existing ? { ...newM, isDone: existing.isDone } : newM;
                    });
                    targetObj.milestones = updatedMilestones;

                    showToast('Target berhasil diperbarui!');
                }
            } else {
                habitsData.targets.push({
                    id: 'trgt_' + Date.now(),
                    name: name,
                    type: type,
                    deadline: deadline,
                    milestones: milestonesData
                });
                showToast('Target impian disimpan!');
            }
            saveData();
            closeTargetModal();
            renderTargetsList();
        });
    }
}

window.openTargetModal = function() {
    const modal = document.getElementById('targetModal');
    if (modal) {
        const container = document.getElementById('milestonesDynamicContainer');
        if (container) container.innerHTML = '';
        const title = document.getElementById('targetModalTitle');
        if (title) title.innerText = 'Buat Target Baru';
        addMilestoneRow();
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
};

window.closeTargetModal = function() {
    const form = document.getElementById('targetForm');
    if (form) form.reset();
    const idInput = document.getElementById('editTargetId');
    if (idInput) idInput.value = '';
    const modal = document.getElementById('targetModal');
    if (modal) {
        modal.classList.remove('opacity-100', 'scale-100');
        modal.classList.add('scale-95');
        setTimeout(() => modal.classList.add('hidden'), 300);
    }
};

window.editTarget = function(id) {
    const t = habitsData.targets.find(item => item.id === id);
    if (!t) return;

    const idInput = document.getElementById('editTargetId');
    const nameInput = document.getElementById('targetName');
    const typeInput = document.getElementById('targetType');
    const deadlineInput = document.getElementById('targetDeadline');
    const title = document.getElementById('targetModalTitle');

    if (idInput) idInput.value = t.id;
    if (nameInput) nameInput.value = t.name;
    if (typeInput) typeInput.value = t.type;
    if (deadlineInput) deadlineInput.value = t.deadline || '';
    if (title) title.innerText = 'Edit Target Roadmap';

    const container = document.getElementById('milestonesDynamicContainer');
    if (container) {
        container.innerHTML = '';
        if (t.milestones && t.milestones.length > 0) {
            t.milestones.forEach(m => addMilestoneRow(m.name));
        } else {
            addMilestoneRow();
        }
    }

    const modal = document.getElementById('targetModal');
    if (modal) {
        modal.classList.remove('hidden');
        setTimeout(() => {
            modal.classList.add('opacity-100', 'scale-100');
            modal.classList.remove('scale-95');
        }, 10);
    }
};

window.deleteTarget = function(id) {
    if (confirm('Apakah Anda yakin ingin menghapus target ini?')) {
        habitsData.targets = habitsData.targets.filter(t => t.id !== id);
        saveData();
        renderTargetsList();
        showToast('Target telah dihapus.');
    }
};
