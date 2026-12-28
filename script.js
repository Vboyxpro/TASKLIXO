// IDE MÁSOLD BE A SAJÁT GOOGLE APPS SCRIPT WEBALKALMAZÁS URL-EDET!
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxVMRBrge3x2szXQV7f_hOmPW3wNQ3saJ_ntOwFec_RzAM5xOSA216kLVGfZ7DJM-hAxA/exec";

let currentUser = JSON.parse(localStorage.getItem("tasklixo_user")) || null;
let isLoginMode = true;
let orgUsers = [];
let allTasks = [];
let deletedTasks = [];

// DOM elemek
const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const authTitle = document.getElementById("auth-title");
const authForm = document.getElementById("auth-form");
const authEmail = document.getElementById("auth-email");
const authName = document.getElementById("auth-name");
const authOrg = document.getElementById("auth-org");
const authRole = document.getElementById("auth-role");
const authVip = document.getElementById("auth-vip");
const authPassword = document.getElementById("auth-password");
const authSubmitBtn = document.getElementById("auth-submit-btn");
const authMsg = document.getElementById("auth-msg");
const togglePrompt = document.getElementById("toggle-prompt");
const toggleAuthBtn = document.getElementById("toggle-auth-btn");

const orgDisplay = document.getElementById("org-display");
const userDisplay = document.getElementById("user-display");
const logoutBtn = document.getElementById("logout-btn");
const taskAssigneeSelect = document.getElementById("task-assignee");
const taskForm = document.getElementById("task-form");
const addTaskBtn = document.getElementById("add-task-btn");
const actionMsg = document.getElementById("action-msg");

const leaderFilterBox = document.getElementById("leader-filter-box");
const personFilterSelect = document.getElementById("person-filter");
const tasksListEl = document.getElementById("tasks-list");
const deletedListEl = document.getElementById("deleted-list");

// Indítás
function init() {
    if (currentUser) {
        showApp();
    } else {
        showAuth();
    }
}

function showAuth() {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
}

function showApp() {
    authScreen.classList.add("hidden");
    appScreen.classList.remove("hidden");
    orgDisplay.textContent = "🏢 " + currentUser.org;
    userDisplay.textContent = (currentUser.role === "vezeto" ? "👑 " : "👤 ") + currentUser.name;

    if (currentUser.role === "vezeto") {
        leaderFilterBox.classList.remove("hidden");
    } else {
        leaderFilterBox.classList.add("hidden");
    }

    loadData();
}

// Bejelentkezés / Regisztráció váltása
toggleAuthBtn.addEventListener("click", () => {
    isLoginMode = !isLoginMode;
    authTitle.textContent = isLoginMode ? "Bejelentkezés" : "Regisztráció";
    authSubmitBtn.textContent = isLoginMode ? "Belépés" : "Fiók létrehozása";
    togglePrompt.textContent = isLoginMode ? "Nincs még fiókod?" : "Már van fiókod?";
    toggleAuthBtn.textContent = isLoginMode ? "Regisztráció" : "Bejelentkezés";
    authMsg.classList.add("hidden");

    if (isLoginMode) {
        authName.classList.add("hidden");
        authName.required = false;
        authOrg.classList.add("hidden");
        authOrg.required = false;
        authRole.classList.add("hidden");
        authVip.classList.add("hidden");
    } else {
        authName.classList.remove("hidden");
        authName.required = true;
        authOrg.classList.remove("hidden");
        authOrg.required = true;
        authRole.classList.remove("hidden");
        updateVipVisibility();
    }
});

authRole.addEventListener("change", updateVipVisibility);

function updateVipVisibility() {
    if (!isLoginMode && authRole.value === "vezeto") {
        authVip.classList.remove("hidden");
        authVip.required = true;
    } else {
        authVip.classList.add("hidden");
        authVip.required = false;
    }
}

// Auth beküldése
authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authSubmitBtn.disabled = true;
    authSubmitBtn.textContent = "Folyamatban...";
    authMsg.classList.add("hidden");

    const params = new URLSearchParams({
        action: isLoginMode ? "login" : "register",
        email: authEmail.value.trim(),
        password: authPassword.value,
        name: authName.value.trim(),
        org: authOrg.value.trim(),
        role: authRole.value,
        vip_code: authVip.value.trim()
    });

    try {
        const res = await fetch(`${SCRIPT_URL}?${params.toString()}`);
        const result = await res.json();

        if (result.status === "ok") {
            if (isLoginMode) {
                currentUser = result.user;
                localStorage.setItem("tasklixo_user", JSON.stringify(currentUser));
                authForm.reset();
                showApp();
            } else {
                showStatus(authMsg, result.message, "ok");
                toggleAuthBtn.click();
            }
        } else {
            showStatus(authMsg, result.message, "error");
        }
    } catch (err) {
        showStatus(authMsg, "Hálózati hiba történt!", "error");
    } finally {
        authSubmitBtn.disabled = false;
        authSubmitBtn.textContent = isLoginMode ? "Belépés" : "Fiók létrehozása";
    }
});

logoutBtn.addEventListener("click", () => {
    currentUser = null;
    localStorage.removeItem("tasklixo_user");
    showAuth();
});
// Fülek közötti váltás (Feladatok vs. Törölt feladatok)
document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");

        const target = btn.getAttribute("data-tab");
        document.getElementById("view-active").classList.add("hidden");
        document.getElementById("view-deleted").classList.add("hidden");
        document.getElementById(target).classList.remove("hidden");
    });
});

// Adatok betöltése a szervezet táblázatából
async function loadData() {
    tasksListEl.innerHTML = '<p class="muted-text">Feladatok betöltése...</p>';
    const params = new URLSearchParams({
        action: "get_data",
        name: currentUser.name,
        role: currentUser.role,
        org: currentUser.org
    });

    try {
        const res = await fetch(`${SCRIPT_URL}?${params.toString()}`);
        const data = await res.json();

        if (data.status === "ok") {
            orgUsers = data.users || [];
            allTasks = data.tasks || [];
            deletedTasks = data.deleted_tasks || [];

            populateDropdowns();
            renderTasks();
            renderDeletedTasks();
        }
    } catch (err) {
        tasksListEl.innerHTML = '<p class="muted-text" style="color:#ef4444;">Hiba az adatok betöltésekor.</p>';
    }
}

// Legördülő listák feltöltése jogosultság alapján
function populateDropdowns() {
    taskAssigneeSelect.innerHTML = "";
    if (currentUser.role === "vezeto") {
        orgUsers.forEach(u => {
            const opt = document.createElement("option");
            opt.value = u.name;
            opt.textContent = u.name + (u.name === currentUser.name ? " (Saját)" : "");
            taskAssigneeSelect.appendChild(opt);
        });
    } else {
        const opt = document.createElement("option");
        opt.value = currentUser.name;
        opt.textContent = currentUser.name + " (Saját)";
        taskAssigneeSelect.appendChild(opt);
    }

    if (currentUser.role === "vezeto") {
        const prevFilter = personFilterSelect.value || currentUser.name;
        personFilterSelect.innerHTML = "";

        const selfOpt = document.createElement("option");
        selfOpt.value = currentUser.name;
        selfOpt.textContent = "Saját (" + currentUser.name + ")";
        personFilterSelect.appendChild(selfOpt);

        orgUsers.forEach(u => {
            if (u.name !== currentUser.name) {
                const opt = document.createElement("option");
                opt.value = u.name;
                opt.textContent = u.name;
                personFilterSelect.appendChild(opt);
            }
        });

        const allOpt = document.createElement("option");
        allOpt.value = "ALL";
        allOpt.textContent = "👥 Mindenki feladata";
        personFilterSelect.appendChild(allOpt);

        personFilterSelect.value = prevFilter;
    }
}

personFilterSelect.addEventListener("change", renderTasks);

// Linkek automatikus kattinthatóvá tétele a leírásban
function formatDescription(text) {
    if (!text) return "";
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.replace(urlRegex, (url) => {
        return `<br><a href="${url}" target="_blank" class="desc-link">🔗 Melléklet / Link megnyitása ↗</a>`;
    });
}

// Határidő ellenőrzése és dátum formázása
function isTaskExpired(deadlineStr) {
    const ma = new Date();
    ma.setHours(0, 0, 0, 0);
    const d = new Date(deadlineStr);
    d.setHours(0, 0, 0, 0);
    return !isNaN(d.getTime()) && d < ma;
}

function formatShortDate(dateStr, includeTime = false) {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    if (includeTime) {
        return d.toLocaleDateString("hu-HU") + " " + d.toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("hu-HU");
}

// Aktív / Lejárt feladatok kirajzolása
function renderTasks() {
    let filtered = allTasks;

    if (currentUser.role === "vezeto") {
        const selectedPerson = personFilterSelect.value || currentUser.name;
        if (selectedPerson !== "ALL") {
            filtered = allTasks.filter(t => t.assignee === selectedPerson);
        }
    } else {
        filtered = allTasks.filter(t => t.assignee === currentUser.name);
    }

    tasksListEl.innerHTML = "";
    if (filtered.length === 0) {
        tasksListEl.innerHTML = '<p class="muted-text">Nincs megjeleníthető feladat ebben a nézetben.</p>';
        return;
    }

    filtered.forEach(task => {
        const expired = task.status !== "kesz" && isTaskExpired(task.deadline);
        const isDone = task.status === "kesz";
        const isUrgent = task.priority === "surgos" && !isDone;

        let statusText = "Aktív";
        let pillClass = "pill-aktiv";
        if (isDone) {
            statusText = "✅ Kész";
            pillClass = "pill-kesz";
        } else if (expired) {
            statusText = "⚠️ Lejárt";
            pillClass = "pill-lejart";
        }

        const canDelete = (currentUser.role === "vezeto") || (task.creator === currentUser.name);

        const card = document.createElement("div");
        card.className = `task-card ${isDone ? "done" : ""} ${expired ? "expired" : ""} ${isUrgent ? "urgent" : ""}`;
        card.innerHTML = `
            <div class="task-top">
                <div class="task-title">${isUrgent ? "🔥 " : ""}${task.title}</div>
                <span class="status-pill ${pillClass}">${statusText}</span>
            </div>
            <div class="task-meta-grid">
                <div>👤 Felelős: <strong>${task.assignee}</strong></div>
                <div>✍️ Kitűzte: <strong>${task.creator}</strong></div>
                <div>📅 Kitűzve: <strong>${formatShortDate(task.created_at, true)}</strong></div>
                <div>⏳ Határidő: <strong>${formatShortDate(task.deadline)}</strong></div>
            </div>
            ${task.description ? `<div class="task-desc">${formatDescription(task.description)}</div>` : ""}
            <div class="task-actions">
                <button class="btn-done" onclick="toggleComplete('${task.id}')">${isDone ? "↩️ Visszaállítás" : "✅ Kész"}</button>
                ${canDelete ? `<button class="btn-del" onclick="deleteTask('${task.id}')">🗑️ Törlés</button>` : ""}
            </div>
        `;
        tasksListEl.appendChild(card);
    });
}

// Törölt feladatok kirajzolása
function renderDeletedTasks() {
    deletedListEl.innerHTML = "";
    if (deletedTasks.length === 0) {
        deletedListEl.innerHTML = '<p class="muted-text">Nincs törölt feladat.</p>';
        return;
    }

    deletedTasks.forEach(task => {
        const card = document.createElement("div");
        card.className = "task-card deleted-item";
        card.innerHTML = `
            <div class="task-top">
                <div class="task-title">${task.title}</div>
                <span class="status-pill pill-torolt">Törölve</span>
            </div>
            <div class="task-meta-grid">
                <div>👤 Felelős volt: <strong>${task.assignee}</strong></div>
                <div>✍️ Kitűzte: <strong>${task.creator}</strong></div>
                <div>📅 Kitűzve: <strong>${formatShortDate(task.created_at, true)}</strong></div>
                <div>⏳ Határidő: <strong>${formatShortDate(task.deadline)}</strong></div>
            </div>
            ${task.description ? `<div class="task-desc">${formatDescription(task.description)}</div>` : ""}
            <div class="deleted-banner">
                🗑️ <strong>Törölte:</strong> ${task.deleted_by} (${formatShortDate(task.deleted_at, true)})
            </div>
        `;
        deletedListEl.appendChild(card);
    });
}

// Új feladat rögzítése
taskForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    addTaskBtn.disabled = true;
    addTaskBtn.textContent = "Rögzítés...";

    const params = new URLSearchParams({
        action: "add_task",
        org: currentUser.org,
        assignee: taskAssigneeSelect.value,
        creator: currentUser.name,
        deadline: document.getElementById("task-deadline").value,
        title: document.getElementById("task-title").value.trim(),
        priority: document.getElementById("task-priority").value,
        description: document.getElementById("task-desc").value.trim()
    });

    try {
        const res = await fetch(`${SCRIPT_URL}?${params.toString()}`);
        const result = await res.json();
        if (result.status === "ok") {
            showStatus(actionMsg, result.message, "ok");
            taskForm.reset();
            await loadData();
        } else {
            showStatus(actionMsg, result.message, "error");
        }
    } catch (err) {
        showStatus(actionMsg, "Hálózati hiba a mentéskor!", "error");
    } finally {
        addTaskBtn.disabled = false;
        addTaskBtn.textContent = "Feladat rögzítése";
    }
});

// Készre jelölés
window.toggleComplete = async function(id) {
    try {
        const params = new URLSearchParams({
            action: "complete_task",
            org: currentUser.org,
            id: id
        });
        await fetch(`${SCRIPT_URL}?${params.toString()}`);
        await loadData();
    } catch (err) {
        alert("Hiba a státusz frissítésekor!");
    }
};

// Feladat törlése
window.deleteTask = async function(id) {
    if (!confirm("Biztosan törlöd ezt a feladatot? Átkerül a Törölt feladatok listába.")) return;
    try {
        const params = new URLSearchParams({
            action: "delete_task",
            org: currentUser.org,
            id: id,
            deleted_by: currentUser.name,
            role: currentUser.role
        });
        const res = await fetch(`${SCRIPT_URL}?${params.toString()}`);
        const result = await res.json();
        if (result.status === "ok") {
            showStatus(actionMsg, result.message, "ok");
            await loadData();
        } else {
            showStatus(actionMsg, result.message, "error");
        }
    } catch (err) {
        alert("Hiba a törlés során!");
    }
};

function showStatus(el, text, type) {
    el.textContent = text;
    el.className = `status-msg ${type}`;
    el.classList.remove("hidden");
}

// PWA Service Worker és Telepítő Banner
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
    });
}

let deferredPrompt;
const pwaBanner = document.getElementById("pwa-banner");
const pwaInstallBtn = document.getElementById("pwa-install-btn");
const pwaCloseBtn = document.getElementById("pwa-close-btn");

if (pwaBanner && !window.matchMedia("(display-mode: standalone)").matches) {
    pwaBanner.classList.remove("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (pwaBanner) pwaBanner.classList.remove("hidden");
});

if (pwaInstallBtn) {
    pwaInstallBtn.addEventListener("click", async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            if (outcome === "accepted" && pwaBanner) pwaBanner.classList.add("hidden");
            deferredPrompt = null;
        } else {
            alert("A telepítéshez kattints a böngésző menüjében a Hozzáadás a kezdőképernyőhöz opcióra!");
        }
    });
}

if (pwaCloseBtn) {
    pwaCloseBtn.addEventListener("click", () => pwaBanner.classList.add("hidden"));
}

window.addEventListener("appinstalled", () => {
    if (pwaBanner) pwaBanner.classList.add("hidden");
});

init();
