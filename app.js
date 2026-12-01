(() => {
    "use strict";

    // Optionnel : renseigne tes identifiants publics Supabase ici pour pré-remplir tous tes appareils
    const DEFAULT_SUPABASE_URL = "https://vglyebmpseqerizmirvw.supabase.co";
    const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_Vrk-w5gN81sEjX-hVtQmog_XjRlGByr";
    const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_00w9AT15UgRh2V9cHw7Re00"; // On y collera ton lien Stripe Checkout juste après
    const KEYS = {
        workouts: "sportplan_workouts_v2",
        profile: "sportplan_profile_v2",
        templates: "sportplan_custom_templates_v2",
        settings: "sportplan_settings_v2",
        sbConfig: "sportplan_sb_config_v2"
    };

    const DEFAULT_SETTINGS = {
        theme: "dark",
        accent: "#ff6b00",
        compact: false,
        wakelock: false,
        sound: true
    };

    const DEFAULT_PROFILE = {
        prenom: "",
        objectifKm: 40,
        vma: null,
        lieu: "maison"
    };

    const BUILTIN_TEMPLATES = [
        {
            id: "tpl-ef",
            cat: "course",
            titre: "Footing Endurance Fondamentale",
            duree: 45,
            distance: 8,
            zonePct: 0.70,
            desc: "Allure confortable en aisance respiratoire stricte pour développer le réseau capillaire."
        },
        {
            id: "tpl-vma-400",
            cat: "course",
            titre: "Fractionné VMA 8 × 400 m",
            duree: 50,
            distance: 10,
            zonePct: 1.02,
            desc: "20 min d'échauffement + gammes, 8 × 400 m à 100-105 % VMA (récup 45 s trot), 10 min retour au calme."
        },
        {
            id: "tpl-seuil",
            cat: "course",
            titre: "Seuil Tempo 3 × 10 min",
            duree: 55,
            distance: 11,
            zonePct: 0.87,
            desc: "15 min footing léger + 3 × 10 min à allure soutenue contrôlée (récup 2 min trot) + 10 min souple."
        },
        {
            id: "tpl-sl",
            cat: "course",
            titre: "Sortie Longue Progressive",
            duree: 90,
            distance: 16,
            zonePct: 0.74,
            desc: "75 % du temps en endurance fondamentale puis accélération progressive sur les 20 dernières minutes."
        },
        {
            id: "tpl-renfo-haut",
            cat: "renfo",
            titre: "Renfo Haut du Corps (Sans matériel)",
            duree: 45,
            distance: 0,
            desc: "4 tours : Pompes classiques (12-15), Dips sur chaise (12), Pompes piquées épaules (10), Gainage commando (40 s). Repos 90 s."
        },
        {
            id: "tpl-renfo-bas",
            cat: "renfo",
            titre: "Renfo Bas du Corps & Prévention Course",
            duree: 45,
            distance: 0,
            desc: "4 tours : Squats bulgares (10/jambe), Pont fessier unilatéral (12/jambe), Mollets debout (20), Chaise isométrique (45 s)."
        },
        {
            id: "tpl-core",
            cat: "mobilite",
            titre: "Gainage & Mobilité Hanches / Chevilles",
            duree: 25,
            distance: 0,
            desc: "Planche frontale 3 × 45 s, gainage latéral 3 × 30 s/côté, étirements psoas, ischios et mobilité de cheville."
        }
    ];

    // ==================== ÉTAT GLOBAL ====================
    let workouts = readJSON(KEYS.workouts, []);
    let profile = { ...DEFAULT_PROFILE, ...readJSON(KEYS.profile, {}) };
    let customTemplates = readJSON(KEYS.templates, []);
    let settings = { ...DEFAULT_SETTINGS, ...readJSON(KEYS.settings, {}) };
    let weekOffset = 0;
    let currentFilter = "all";
    let wakeLockRef = null;
    let supabaseClient = null;
    let currentUser = null;

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    function writeJSON(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function showToast(msg) {
        const toast = document.getElementById("sp-toast");
        if (!toast) return;
        toast.textContent = msg;
        toast.hidden = false;
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => {
            toast.hidden = true;
        }, 3000);
    }

    // ==================== CALCULS DATES & VMA ====================
    function toISODate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, "0");
        const d = String(date.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
    }

    function getMonday(offsetWeeks = 0) {
        const now = new Date();
        const day = now.getDay();
        const diff = (day === 0 ? -6 : 1 - day) + offsetWeeks * 7;
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
        return monday;
    }

    function speedToPace(kmh) {
        if (!kmh || kmh <= 0) return "--:--/km";
        const totalSec = Math.round(3600 / kmh);
        const min = Math.floor(totalSec / 60);
        const sec = String(totalSec % 60).padStart(2, "0");
        return `${min}:${sec}/km`;
    }

    function estimateVmaFromRace(distKm, totalSeconds) {
        if (!distKm || !totalSeconds || totalSeconds <= 0) return null;
        const speedKmh = distKm / (totalSeconds / 3600);
        // Fraction soutenable approximative selon la durée d'effort (formule Péronnet / Léger)
        const minutes = totalSeconds / 60;
        let fraction = 0.94;
        if (minutes <= 20) fraction = 0.97;
        else if (minutes <= 45) fraction = 0.92;
        else if (minutes <= 100) fraction = 0.86;
        else fraction = 0.80;
        return Math.round((speedKmh / fraction) * 10) / 10;
    }

    // ==================== NAVIGATION ONGLETS ====================
    function switchTab(tabName) {
        document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.tab === tabName);
        });
        document.querySelectorAll(".tab-view").forEach((view) => {
            view.hidden = view.id !== `view-${tabName}`;
        });
    }

    document.querySelectorAll(".nav-btn[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    const brandLogo = document.getElementById("brand-logo");
    if (brandLogo) {
        brandLogo.addEventListener("click", (e) => {
            e.preventDefault();
            weekOffset = 0;
            switchTab("calendrier");
            renderCalendar();
        });
    }

    // ==================== CALENDRIER HEBDOMADAIRE ====================
    function renderCalendar() {
        const monday = getMonday(weekOffset);
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);

        const fmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
        const labelEl = document.getElementById("current-week-label");
        if (labelEl) {
            labelEl.textContent = `Du ${fmt.format(monday)} au ${fmt.format(sunday)} ${sunday.getFullYear()}`;
        }

        const todayISO = toISODate(new Date());
        const weekDates = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(monday);
            d.setDate(monday.getDate() + i);
            weekDates.push(d);
        }

        const weekISOs = new Set(weekDates.map(toISODate));
        const weekWorkouts = workouts.filter((w) => weekISOs.has(w.date));

        // Statistiques hebdomadaires
        const kmDone = weekWorkouts
            .filter((w) => w.cat === "course" && w.done)
            .reduce((acc, w) => acc + (Number(w.distance) || 0), 0);
        const targetKm = Number(profile.objectifKm) || 40;
        const pct = Math.min(100, Math.round((kmDone / targetKm) * 100));

        document.getElementById("stat-volume").textContent = `${Math.round(kmDone * 10) / 10} / ${targetKm} km`;
        document.getElementById("stat-volume-bar").style.width = `${pct}%`;

        const runCount = weekWorkouts.filter((w) => w.cat === "course").length;
        const strengthCount = weekWorkouts.filter((w) => w.cat === "renfo").length;
        document.getElementById("stat-split").textContent = `${runCount} course / ${strengthCount} renfo`;

        const todayList = workouts.filter((w) => w.date === todayISO);
        const statToday = document.getElementById("stat-today");
        const statTodaySub = document.getElementById("stat-today-sub");
        if (todayList.length > 0) {
            statToday.textContent = todayList[0].titre;
            statTodaySub.textContent = todayList.length > 1
                ? `+ ${todayList.length - 1} autre(s) séance(s)`
                : (todayList[0].done ? "Validée" : "À réaliser aujourd'hui");
        } else {
            statToday.textContent = "Repos / Libre";
            statTodaySub.textContent = "Aucune séance planifiée aujourd'hui";
        }

        const statVma = document.getElementById("stat-vma");
        const statVmaSub = document.getElementById("stat-vma-sub");
        if (profile.vma) {
            statVma.textContent = `${profile.vma} km/h`;
            statVmaSub.textContent = `EF : ${speedToPace(profile.vma * 0.70)}`;
        } else {
            statVma.textContent = "Non définie";
            statVmaSub.textContent = "Configure ta VMA dans Profil";
        }

        // Grille 7 jours
        const grid = document.getElementById("week-grid");
        grid.innerHTML = "";
        const dayFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "long" });

        weekDates.forEach((dateObj) => {
            const iso = toISODate(dateObj);
            const col = document.createElement("div");
            col.className = "day-col" + (iso === todayISO ? " is-today" : "");

            const header = document.createElement("div");
            header.className = "day-header";
            header.innerHTML = `
        <span class="day-name">${dayFmt.format(dateObj)}</span>
        <span class="day-date">${dateObj.getDate()}/${String(dateObj.getMonth() + 1).padStart(2, "0")}</span>
      `;
            col.appendChild(header);

            const dayItems = workouts.filter((w) => w.date === iso);
            dayItems.forEach((w) => {
                const item = document.createElement("div");
                item.className = "workout-item" + (w.done ? " is-done" : "");
                item.dataset.cat = w.cat || "course";

                const metaParts = [];
                if (w.distance) metaParts.push(`${w.distance} km`);
                if (w.duree) metaParts.push(`${w.duree} min`);
                if (w.allure) metaParts.push(w.allure);
                if (w.rpe) metaParts.push(`RPE ${w.rpe}`);

                item.innerHTML = `
          <div class="workout-top">
            <span class="workout-title"></span>
            <button type="button" class="workout-check" title="Valider la séance">${w.done ? "✓" : ""}</button>
          </div>
          <div class="workout-meta"></div>
        `;
                item.querySelector(".workout-title").textContent = w.titre;
                item.querySelector(".workout-meta").textContent = metaParts.join(" • ");

                item.querySelector(".workout-check").addEventListener("click", (e) => {
                    e.stopPropagation();
                    w.done = !w.done;
                    writeJSON(KEYS.workouts, workouts);
                    renderCalendar();
                });

                item.addEventListener("click", () => openWorkoutModal(w));
                col.appendChild(item);
            });

            const addBtn = document.createElement("button");
            addBtn.type = "button";
            addBtn.className = "day-add-btn";
            addBtn.textContent = "+ Ajouter";
            addBtn.addEventListener("click", () => openWorkoutModal(null, iso));
            col.appendChild(addBtn);

            grid.appendChild(col);
        });
    }

    document.getElementById("btn-prev-week").addEventListener("click", () => {
        weekOffset -= 1;
        renderCalendar();
    });
    document.getElementById("btn-today-week").addEventListener("click", () => {
        weekOffset = 0;
        renderCalendar();
    });
    document.getElementById("btn-next-week").addEventListener("click", () => {
        weekOffset += 1;
        renderCalendar();
    });
    document.getElementById("btn-add-workout-top").addEventListener("click", () => {
        openWorkoutModal(null, toISODate(new Date()));
    });

    // ==================== MODALE SÉANCE ====================
    const seanceModal = document.getElementById("modale-seance");
    const seanceForm = document.getElementById("form-seance");
    const deleteSeanceBtn = document.getElementById("btn-seance-delete");

    function openWorkoutModal(workout = null, defaultDate = null) {
        const titleEl = document.getElementById("modale-seance-titre");
        const repeatWrap = document.getElementById("repeat-field-wrap");

        if (workout) {
            titleEl.textContent = "Modifier la séance";
            document.getElementById("seance-id").value = workout.id;
            document.getElementById("seance-date").value = workout.date;
            document.getElementById("seance-cat").value = workout.cat || "course";
            document.getElementById("seance-titre").value = workout.titre;
            document.getElementById("seance-distance").value = workout.distance || "";
            document.getElementById("seance-duree").value = workout.duree || "";
            document.getElementById("seance-rpe").value = workout.rpe || "";
            document.getElementById("seance-allure").value = workout.allure || "";
            document.getElementById("seance-notes").value = workout.notes || "";
            document.getElementById("seance-done").checked = Boolean(workout.done);
            repeatWrap.hidden = true;
            deleteSeanceBtn.hidden = false;
        } else {
            titleEl.textContent = "Planifier une séance";
            seanceForm.reset();
            document.getElementById("seance-id").value = "";
            document.getElementById("seance-date").value = defaultDate || toISODate(new Date());
            document.getElementById("seance-repeat-weeks").value = "1";
            repeatWrap.hidden = false;
            deleteSeanceBtn.hidden = true;
        }

        seanceModal.hidden = false;
    }

    seanceModal.querySelectorAll("[data-close-seance]").forEach((el) => {
        el.addEventListener("click", () => {
            seanceModal.hidden = true;
        });
    });

    seanceForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const existingId = document.getElementById("seance-id").value;
        const baseDate = document.getElementById("seance-date").value;
        const payload = {
            cat: document.getElementById("seance-cat").value,
            titre: document.getElementById("seance-titre").value.trim(),
            distance: parseFloat(document.getElementById("seance-distance").value) || 0,
            duree: parseInt(document.getElementById("seance-duree").value, 10) || 0,
            rpe: document.getElementById("seance-rpe").value,
            allure: document.getElementById("seance-allure").value.trim(),
            notes: document.getElementById("seance-notes").value.trim(),
            done: document.getElementById("seance-done").checked
        };

        if (existingId) {
            const idx = workouts.findIndex((w) => w.id === existingId);
            if (idx !== -1) {
                workouts[idx] = { ...workouts[idx], ...payload, date: baseDate };
            }
            showToast("Séance mise à jour");
        } else {
            const weeks = parseInt(document.getElementById("seance-repeat-weeks").value, 10) || 1;
            if (weeks > 1 && !requirePro("Planification multi-semaines")) return;
            const start = new Date(baseDate + "T12:00:00");
            for (let w = 0; w < weeks; w++) {
                const d = new Date(start);
                d.setDate(start.getDate() + w * 7);
                workouts.push({
                    id: "w_" + Date.now() + "_" + w + "_" + Math.random().toString(36).slice(2, 6),
                    date: toISODate(d),
                    ...payload,
                    done: w === 0 ? payload.done : false
                });
            }
            showToast(weeks > 1 ? `Séance ajoutée sur ${weeks} semaines` : "Séance planifiée");
        }

        writeJSON(KEYS.workouts, workouts);
        seanceModal.hidden = true;
        renderCalendar();
    });

    deleteSeanceBtn.addEventListener("click", () => {
        if (btn.dataset.themeChoice !== "dark" && !requirePro("Thèmes Clair et Noir OLED")) return;
        const id = document.getElementById("seance-id").value;
        workouts = workouts.filter((w) => w.id !== id);
        writeJSON(KEYS.workouts, workouts);
        seanceModal.hidden = true;
        renderCalendar();
        showToast("Séance supprimée");
    });

    // ==================== BIBLIOTHÈQUE DE SÉANCES ====================
    function renderTemplates() {
        const grid = document.getElementById("templates-grid");
        grid.innerHTML = "";

        const all = [...BUILTIN_TEMPLATES, ...customTemplates];
        const filtered = currentFilter === "all"
            ? all
            : all.filter((t) => t.cat === currentFilter);

        const todayISO = toISODate(new Date());
        const catLabels = { course: "Course à pied", renfo: "Renforcement", mobilite: "Mobilité" };

        filtered.forEach((tpl) => {
            const card = document.createElement("div");
            card.className = "template-card";

            let paceText = "";
            if (tpl.zonePct && profile.vma) {
                paceText = `Allure cible : ${speedToPace(profile.vma * tpl.zonePct)}`;
            }

            card.innerHTML = `
        <div>
          <span class="tpl-badge">${catLabels[tpl.cat] || tpl.cat} • ${tpl.duree} min</span>
          <h3></h3>
          <p class="tpl-desc"></p>
          ${paceText ? `<div class="tpl-pace-hint">${paceText}</div>` : ""}
        </div>
        <div class="tpl-footer">
          <input type="date" value="${todayISO}" aria-label="Date de planification">
          <button type="button" class="btn-primary">Planifier</button>
        </div>
      `;

            card.querySelector("h3").textContent = tpl.titre;
            card.querySelector(".tpl-desc").textContent = tpl.desc;

            const dateInput = card.querySelector("input[type='date']");
            card.querySelector("button").addEventListener("click", () => {
                workouts.push({
                    id: "w_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
                    date: dateInput.value || todayISO,
                    cat: tpl.cat,
                    titre: tpl.titre,
                    distance: tpl.distance || 0,
                    duree: tpl.duree || 0,
                    rpe: "",
                    allure: tpl.zonePct && profile.vma ? speedToPace(profile.vma * tpl.zonePct) : "",
                    notes: tpl.desc,
                    done: false
                });
                writeJSON(KEYS.workouts, workouts);
                renderCalendar();
                showToast(`« ${tpl.titre} » ajoutée au calendrier`);
            });

            grid.appendChild(card);
        });
    }

    document.querySelectorAll(".filter-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            currentFilter = btn.dataset.filter;
            renderTemplates();
        });
    });

    // Modale création modèle perso
    const tplModal = document.getElementById("modale-template");
    document.getElementById("btn-open-template-modal").addEventListener("click", () => {
        if (!requirePro("Modèles de séances personnalisés"))
        document.getElementById("form-template").reset();
        tplModal.hidden = false;
    });
    tplModal.querySelectorAll("[data-close-template]").forEach((el) => {
        el.addEventListener("click", () => {
            tplModal.hidden = true;
        });
    });
    document.getElementById("form-template").addEventListener("submit", (e) => {
        e.preventDefault();
        customTemplates.push({
            id: "custom_" + Date.now(),
            cat: document.getElementById("tpl-cat").value,
            titre: document.getElementById("tpl-titre").value.trim(),
            duree: parseInt(document.getElementById("tpl-duree").value, 10) || 45,
            distance: parseFloat(document.getElementById("tpl-distance").value) || 0,
            desc: document.getElementById("tpl-desc").value.trim()
        });
        writeJSON(KEYS.templates, customTemplates);
        tplModal.hidden = true;
        renderTemplates();
        showToast("Modèle ajouté à ta bibliothèque");
    });

    // ==================== PROFIL & ZONES VMA ====================
    function renderProfileAndZones() {
        document.getElementById("prof-prenom").value = profile.prenom || "";
        document.getElementById("prof-objectif-km").value = profile.objectifKm || 40;
        document.getElementById("prof-vma").value = profile.vma || "";
        document.getElementById("prof-lieu").value = profile.lieu || "maison";

        const tbody = document.getElementById("zones-tbody");
        tbody.innerHTML = "";
        const vma = Number(profile.vma);

        if (!vma) {
            tbody.innerHTML = `<tr><td colspan="4" class="muted-text">Renseigne ta VMA ci-dessus pour afficher tes allures.</td></tr>`;
            return;
        }

        const zones = [
            { nom: "Récupération active", pct: "60 – 65 %", min: 0.60, max: 0.65 },
            { nom: "Endurance fondamentale", pct: "65 – 75 %", min: 0.65, max: 0.75 },
            { nom: "Allure Marathon", pct: "78 – 82 %", min: 0.78, max: 0.82 },
            { nom: "Seuil / Semi-marathon", pct: "85 – 90 %", min: 0.85, max: 0.90 },
            { nom: "VMA longue (1000-2000 m)", pct: "95 – 100 %", min: 0.95, max: 1.00 },
            { nom: "VMA courte (200-400 m)", pct: "100 – 105 %", min: 1.00, max: 1.05 }
        ];

        zones.forEach((z) => {
            const sMin = (vma * z.min).toFixed(1);
            const sMax = (vma * z.max).toFixed(1);
            const pSlow = speedToPace(vma * z.min).replace("/km", "");
            const pFast = speedToPace(vma * z.max);
            const tr = document.createElement("tr");
            tr.innerHTML = `
        <td><strong>${z.nom}</strong></td>
        <td>${z.pct}</td>
        <td>${sMin} – ${sMax} km/h</td>
        <td class="accent-text"><strong>${pFast} – ${pSlow}</strong></td>
      `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById("btn-calc-vma").addEventListener("click", () => {
        const dist = parseFloat(document.getElementById("calc-distance").value);
        const h = parseInt(document.getElementById("calc-heures").value, 10) || 0;
        const m = parseInt(document.getElementById("calc-minutes").value, 10) || 0;
        const s = parseInt(document.getElementById("calc-secondes").value, 10) || 0;
        const totalSec = h * 3600 + m * 60 + s;
        const est = estimateVmaFromRace(dist, totalSec);
        if (!est) {
            showToast("Indique un chrono valide pour calculer la VMA");
            return;
        }
        document.getElementById("prof-vma").value = est;
        showToast(`VMA estimée : ${est} km/h`);
    });

    document.getElementById("profil-form").addEventListener("submit", (e) => {
        e.preventDefault();
        profile = {
            prenom: document.getElementById("prof-prenom").value.trim(),
            objectifKm: parseFloat(document.getElementById("prof-objectif-km").value) || 40,
            vma: parseFloat(document.getElementById("prof-vma").value) || null,
            lieu: document.getElementById("prof-lieu").value
        };
        writeJSON(KEYS.profile, profile);
        renderProfileAndZones();
        renderCalendar();
        renderTemplates();
        showToast("Profil enregistré");
    });

    // ==================== TIMER & FRACTIONNÉ ====================
    function playBeep(freq = 880, duration = 0.18) {
        if (!settings.sound) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const ctx = new AudioCtx();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.18, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        } catch {
            // Audio bloqué tant qu'aucune interaction utilisateur n'a eu lieu
        }
    }

    document.querySelectorAll(".timer-mode-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            document.querySelectorAll(".timer-mode-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            const mode = btn.dataset.tmode;
            document.getElementById("timer-panel-interval").hidden = mode !== "interval";
            document.getElementById("timer-panel-chrono").hidden = mode !== "chrono";
        });
    });

    // 1) Fractionné
    let intTimer = null;
    let intState = { running: false, phase: "warmup", remaining: 45, totalPhase: 45, rep: 1, maxReps: 8 };

    function formatMMSS(sec) {
        const s = Math.max(0, Math.ceil(sec));
        const min = String(Math.floor(s / 60)).padStart(2, "0");
        const rem = String(s % 60).padStart(2, "0");
        return `${min}:${rem}`;
    }

    function updateIntervalUI() {
        const labels = { warmup: "Échauffement", work: "EFFORT", rest: "Récupération", done: "Terminé !" };
        document.getElementById("int-phase-label").textContent = labels[intState.phase] || "Prêt";
        document.getElementById("int-display").textContent = formatMMSS(intState.remaining);
        document.getElementById("int-rep-label").textContent = `Série ${intState.rep} / ${intState.maxReps}`;
        const pct = intState.totalPhase > 0 ? Math.max(0, (intState.remaining / intState.totalPhase) * 100) : 100;
        document.getElementById("int-progress-bar").style.width = `${pct}%`;
    }

    function resetIntervalTimer() {
        clearInterval(intTimer);
        intTimer = null;
        const work = parseInt(document.getElementById("int-work").value, 10) || 45;
        const reps = parseInt(document.getElementById("int-reps").value, 10) || 8;
        intState = { running: false, phase: "ready", remaining: work, totalPhase: work, rep: 1, maxReps: reps };
        document.getElementById("btn-int-start").textContent = "Démarrer";
        document.getElementById("int-phase-label").textContent = "Prêt";
        document.getElementById("int-display").textContent = formatMMSS(work);
        document.getElementById("int-rep-label").textContent = `Série 1 / ${reps}`;
        document.getElementById("int-progress-bar").style.width = "100%";
    }

    document.getElementById("btn-int-start").addEventListener("click", () => {
        const btn = document.getElementById("btn-int-start");
        if (intState.running) {
            clearInterval(intTimer);
            intState.running = false;
            btn.textContent = "Reprendre";
            return;
        }

        const warmup = parseInt(document.getElementById("int-warmup").value, 10) || 0;
        const work = parseInt(document.getElementById("int-work").value, 10) || 45;
        const rest = parseInt(document.getElementById("int-rest").value, 10) || 0;
        const reps = parseInt(document.getElementById("int-reps").value, 10) || 8;

        if (intState.phase === "ready" || intState.phase === "done") {
            intState.maxReps = reps;
            intState.rep = 1;
            if (warmup > 0) {
                intState.phase = "warmup";
                intState.remaining = warmup;
                intState.totalPhase = warmup;
            } else {
                intState.phase = "work";
                intState.remaining = work;
                intState.totalPhase = work;
            }
            playBeep(660, 0.2);
        }

        intState.running = true;
        btn.textContent = "Pause";
        updateIntervalUI();

        intTimer = setInterval(() => {
            intState.remaining -= 1;

            if (intState.remaining <= 3 && intState.remaining > 0) {
                playBeep(520, 0.1);
            }

            if (intState.remaining <= 0) {
                if (intState.phase === "warmup") {
                    intState.phase = "work";
                    intState.remaining = work;
                    intState.totalPhase = work;
                    playBeep(980, 0.25);
                } else if (intState.phase === "work") {
                    if (intState.rep >= intState.maxReps) {
                        intState.phase = "done";
                        intState.remaining = 0;
                        intState.running = false;
                        clearInterval(intTimer);
                        btn.textContent = "Recommencer";
                        playBeep(1100, 0.45);
                    } else if (rest > 0) {
                        intState.phase = "rest";
                        intState.remaining = rest;
                        intState.totalPhase = rest;
                        playBeep(440, 0.25);
                    } else {
                        intState.rep += 1;
                        intState.remaining = work;
                        intState.totalPhase = work;
                        playBeep(980, 0.25);
                    }
                } else if (intState.phase === "rest") {
                    intState.rep += 1;
                    intState.phase = "work";
                    intState.remaining = work;
                    intState.totalPhase = work;
                    playBeep(980, 0.25);
                }
            }

            updateIntervalUI();
        }, 1000);
    });

    document.getElementById("btn-int-reset").addEventListener("click", resetIntervalTimer);

    // 2) Chrono libre
    let chronoTimer = null;
    let chronoElapsed = 0;
    let chronoLastStart = 0;
    let chronoRunning = false;
    let lapCount = 0;

    function formatChrono(ms) {
        const tenths = Math.floor(ms / 100) % 10;
        const totalSec = Math.floor(ms / 1000);
        const min = String(Math.floor(totalSec / 60)).padStart(2, "0");
        const sec = String(totalSec % 60).padStart(2, "0");
        return `${min}:${sec}.${tenths}`;
    }

    document.getElementById("btn-chrono-start").addEventListener("click", () => {
        const btn = document.getElementById("btn-chrono-start");
        if (chronoRunning) {
            clearInterval(chronoTimer);
            chronoElapsed += Date.now() - chronoLastStart;
            chronoRunning = false;
            btn.textContent = "Reprendre";
        } else {
            chronoLastStart = Date.now();
            chronoRunning = true;
            btn.textContent = "Pause";
            chronoTimer = setInterval(() => {
                const current = chronoElapsed + (Date.now() - chronoLastStart);
                document.getElementById("chrono-display").textContent = formatChrono(current);
            }, 100);
        }
    });

    document.getElementById("btn-chrono-lap").addEventListener("click", () => {
        const current = chronoRunning ? chronoElapsed + (Date.now() - chronoLastStart) : chronoElapsed;
        if (current <= 0) return;
        lapCount += 1;
        const li = document.createElement("li");
        li.innerHTML = `<span>Tour ${lapCount}</span><strong>${formatChrono(current)}</strong>`;
        document.getElementById("chrono-laps").prepend(li);
    });

    document.getElementById("btn-chrono-reset").addEventListener("click", () => {
        clearInterval(chronoTimer);
        chronoRunning = false;
        chronoElapsed = 0;
        lapCount = 0;
        document.getElementById("chrono-display").textContent = "00:00.0";
        document.getElementById("btn-chrono-start").textContent = "Démarrer";
        document.getElementById("chrono-laps").innerHTML = "";
    });

    // ==================== SUPABASE CLOUD SYNC ====================
// ==================== SUPABASE CLOUD SYNC ====================
    let isProUser = false;

    function setSbStatus(msg) {
        const el = document.getElementById("sb-status");
        if (el) el.textContent = msg;
    }

    async function initSupabase() {
        if (!DEFAULT_SUPABASE_URL || !DEFAULT_SUPABASE_ANON_KEY || !window.supabase) {
            setSbStatus("Serveur Cloud non configuré dans app.js.");
            return;
        }

        try {
            supabaseClient = window.supabase.createClient(
                DEFAULT_SUPABASE_URL,
                DEFAULT_SUPABASE_ANON_KEY
            );
            const { data } = await supabaseClient.auth.getSession();
            updateAuthUI(data?.session?.user || null);

            supabaseClient.auth.onAuthStateChange((_event, session) => {
                updateAuthUI(session?.user || null);
            });
        } catch (err) {
            setSbStatus("Erreur Supabase : " + err.message);
        }
    }

    async function refreshProStatus(user) {
        if (!supabaseClient || !user) {
            isProUser = false;
            document.body.dataset.plan = "free";
            return;
        }

        const { data, error } = await supabaseClient
            .from("profiles")
            .select("is_pro, plan_type")
            .eq("id", user.id)
            .maybeSingle();

        isProUser = !error && Boolean(data?.is_pro);
        document.body.dataset.plan = isProUser ? "pro" : "free";

        const emailEl = document.getElementById("sb-user-email");
        if (emailEl) {
            emailEl.textContent = `${user.email} (${isProUser ? "Pro" : "Gratuit"})`;
        }
    }

    function updateAuthUI(user) {
        currentUser = user;
        const outBox = document.getElementById("sb-auth-logged-out");
        const inBox = document.getElementById("sb-auth-logged-in");
        if (user) {
            outBox.hidden = true;
            inBox.hidden = false;
            document.getElementById("sb-user-email").textContent = user.email;
            refreshProStatus(user);
        } else {
            isProUser = false;
            document.body.dataset.plan = "free";
            outBox.hidden = false;
            inBox.hidden = true;
        }
    }

    document.getElementById("btn-sb-login").addEventListener("click", async () => {
        if (!supabaseClient) return setSbStatus("Serveur Cloud non configuré.");
        const email = document.getElementById("sb-email").value.trim();
        const password = document.getElementById("sb-password").value;
        setSbStatus("Connexion en cours...");
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) return setSbStatus("Erreur : " + error.message);
        updateAuthUI(data.user);
        setSbStatus("Connecté avec succès.");
    });

    document.getElementById("btn-sb-signup").addEventListener("click", async () => {
        if (!supabaseClient) return setSbStatus("Serveur Cloud non configuré.");
        const email = document.getElementById("sb-email").value.trim();
        const password = document.getElementById("sb-password").value;
        setSbStatus("Création du compte...");
        const { data, error } = await supabaseClient.auth.signUp({ email, password });
        if (error) return setSbStatus("Erreur : " + error.message);
        updateAuthUI(data.user);
        setSbStatus("Compte créé. Vérifie tes e-mails si la confirmation est activée.");
    });

    document.getElementById("btn-sb-logout").addEventListener("click", async () => {
        if (supabaseClient) await supabaseClient.auth.signOut();
        updateAuthUI(null);
        setSbStatus("Déconnecté.");
    });

    document.getElementById("btn-sb-push").addEventListener("click", async () => {
        if (!requirePro("Synchro Cloud multi-appareils")) return;
        if (!supabaseClient || !currentUser) return;
        setSbStatus("Envoi vers le Cloud...");

        const { error } = await supabaseClient
            .from("user_data")
            .upsert(
                {
                    user_id: currentUser.id,
                    workouts,
                    profile,
                    custom_templates: customTemplates,
                    settings
                },
                { onConflict: "user_id" }
            );

        if (error) return setSbStatus("Erreur d'envoi : " + error.message);
        setSbStatus("Sauvegarde envoyée sur le Cloud !");
        showToast("Données enregistrées dans Supabase");
    });

    document.getElementById("btn-sb-pull").addEventListener("click", async () => {
        if (!requirePro("Synchro Cloud multi-appareils")) return;
        if (!supabaseClient || !currentUser) return;
        setSbStatus("Récupération depuis le Cloud...");

        const { data, error } = await supabaseClient
            .from("user_data")
            .select("workouts, profile, custom_templates, settings")
            .eq("user_id", currentUser.id)
            .maybeSingle();

        if (error) return setSbStatus("Erreur : " + error.message);
        if (!data) return setSbStatus("Aucune sauvegarde trouvée sur ce compte.");

        if (Array.isArray(data.workouts)) {
            workouts = data.workouts;
            writeJSON(KEYS.workouts, workouts);
        }
        if (data.profile && Object.keys(data.profile).length > 0) {
            profile = { ...DEFAULT_PROFILE, ...data.profile };
            writeJSON(KEYS.profile, profile);
        }
        if (Array.isArray(data.custom_templates)) {
            customTemplates = data.custom_templates;
            writeJSON(KEYS.templates, customTemplates);
        }
        if (data.settings && Object.keys(data.settings).length > 0) {
            settings = { ...DEFAULT_SETTINGS, ...data.settings };
            writeJSON(KEYS.settings, settings);
            applySettings();
        }

        renderCalendar();
        renderTemplates();
        renderProfileAndZones();
        setSbStatus("Données synchronisées depuis le Cloud !");
        showToast("Programme récupéré depuis Supabase");
    });

    // ==================== PARAMÈTRES & THÈMES ====================
    async function syncWakeLock(active) {
        if (!("wakeLock" in navigator)) return;
        try {
            if (active && !wakeLockRef) {
                wakeLockRef = await navigator.wakeLock.request("screen");
                wakeLockRef.addEventListener("release", () => {
                    wakeLockRef = null;
                });
            } else if (!active && wakeLockRef) {
                await wakeLockRef.release();
                wakeLockRef = null;
            }
        } catch {
            // Ignoré si refusé par le système
        }
    }

    function applySettings() {
        document.body.dataset.theme = settings.theme;
        document.documentElement.style.setProperty("--accent", settings.accent);
        document.body.classList.toggle("compact-mode", Boolean(settings.compact));

        document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.themeChoice === settings.theme);
        });

        document.querySelectorAll(".sp-swatch").forEach((sw) => {
            sw.classList.toggle("active", sw.dataset.color.toLowerCase() === settings.accent.toLowerCase());
        });

        const picker = document.getElementById("setting-accent-picker");
        if (picker) picker.value = settings.accent;

        document.getElementById("setting-compact").checked = settings.compact;
        document.getElementById("setting-wakelock").checked = settings.wakelock;
        document.getElementById("setting-sound").checked = settings.sound;

        syncWakeLock(settings.wakelock);
    }

    function saveSettings() {
        writeJSON(KEYS.settings, settings);
        applySettings();
    }

    const settingsModal = document.getElementById("settings-modal");
    document.getElementById("btn-open-settings").addEventListener("click", () => {
        settingsModal.hidden = false;
    });
    settingsModal.querySelectorAll("[data-close-settings]").forEach((el) => {
        el.addEventListener("click", () => {
            settingsModal.hidden = true;
        });
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            settingsModal.hidden = true;
            seanceModal.hidden = true;
            tplModal.hidden = true;
        }
    });

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
        btn.addEventListener("click", () => {
            settings.theme = btn.dataset.themeChoice;
            saveSettings();
        });
    });

    document.querySelectorAll(".sp-swatch").forEach((sw) => {
        sw.addEventListener("click", () => {
            if (sw.dataset.color.toLowerCase() !== "#ff6b00" && !requirePro("Couleurs personnalisées"))
            settings.accent = sw.dataset.color;
            saveSettings();
        });
    });

    document.getElementById("setting-accent-picker").addEventListener("input", (e) => {
        if (!requirePro("Couleurs personnalisées")) {
            e.target.value = settings.accent;
            return;
        }
        settings.accent = e.target.value;
        saveSettings();
    });

    document.getElementById("setting-compact").addEventListener("change", (e) => {
        settings.compact = e.target.checked;
        saveSettings();
    });

    document.getElementById("setting-wakelock").addEventListener("change", (e) => {
        settings.wakelock = e.target.checked;
        saveSettings();
    });

    document.getElementById("setting-sound").addEventListener("change", (e) => {
        settings.sound = e.target.checked;
        saveSettings();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible" && settings.wakelock) {
            syncWakeLock(true);
        }
    });

    // Export / Import JSON
    document.getElementById("btn-export-json").addEventListener("click", () => {
        if (!requirePro("Export de sauvegarde JSON")) return;
        const data = { workouts, profile, customTemplates, settings };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `sportplan-sauvegarde-${toISODate(new Date())}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Sauvegarde JSON téléchargée");
    });
    document.getElementById("input-import-json").addEventListener("click", (e) => {
        if (!requirePro("Import de sauvegarde JSON")) e.preventDefault();
    });
    document.getElementById("input-import-json").addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result));
                if (Array.isArray(parsed.workouts)) {
                    workouts = parsed.workouts;
                    writeJSON(KEYS.workouts, workouts);
                }
                if (parsed.profile) {
                    profile = { ...DEFAULT_PROFILE, ...parsed.profile };
                    writeJSON(KEYS.profile, profile);
                }
                if (Array.isArray(parsed.customTemplates)) {
                    customTemplates = parsed.customTemplates;
                    writeJSON(KEYS.templates, customTemplates);
                }
                if (parsed.settings) {
                    settings = { ...DEFAULT_SETTINGS, ...parsed.settings };
                    writeJSON(KEYS.settings, settings);
                }
                applySettings();
                renderCalendar();
                renderTemplates();
                renderProfileAndZones();
                showToast("Sauvegarde importée avec succès");
            } catch {
                showToast("Fichier JSON invalide");
            }
        };
        reader.readAsText(file);
    });

    // Vider le cache Service Worker
    document.getElementById("btn-force-refresh").addEventListener("click", async () => {
        if ("caches" in window) {
            const names = await caches.keys();
            await Promise.all(names.map((n) => caches.delete(n)));
        }
        if ("serviceWorker" in navigator) {
            const regs = await navigator.serviceWorker.getRegistrations();
            await Promise.all(regs.map((r) => r.update()));
        }
        location.reload();
    });

    // Réinitialiser l'apparence
    document.getElementById("btn-reset-settings").addEventListener("click", () => {
        settings = { ...DEFAULT_SETTINGS };
        saveSettings();
        showToast("Apparence réinitialisée");
    });

    // ==================== ENREGISTREMENT SERVICE WORKER ====================
    if ("serviceWorker" in navigator) {
        window.addEventListener("load", () => {
            navigator.serviceWorker.register("./sw.js").catch(() => {});
        });
    }

    // ==================== INITIALISATION ====================
    applySettings();
    renderProfileAndZones();
    renderTemplates();
    renderCalendar();
    initSupabase();
})();
// ==================== VERROUILLAGE PRO & PAYWALL ====================
const proModal = document.getElementById("pro-modal");

function openProModal(featureLabel = "") {
    if (!proModal) return;
    const reasonEl = document.getElementById("pro-modal-reason");
    const hintEl = document.getElementById("pro-checkout-hint");
    if (reasonEl) {
        reasonEl.textContent = featureLabel
            ? `La fonctionnalité « ${featureLabel} » est réservée aux membres SportPlan Pro.`
            : "Débloque tout le potentiel de SportPlan sur ton téléphone et ton PC.";
    }
    if (hintEl) {
        hintEl.textContent = currentUser
            ? `Compte lié : ${currentUser.email}`
            : "Tu devras d'abord créer un compte gratuit dans l'onglet Profil pour lier ton achat.";
    }
    proModal.hidden = false;
}

function requirePro(featureLabel) {
    if (isProUser) return true;
    openProModal(featureLabel);
    return false;
}

if (proModal) {
    proModal.querySelectorAll("[data-close-pro]").forEach((el) => {
        el.addEventListener("click", () => {
            proModal.hidden = true;
        });
    });
}

const proBannerBtn = document.getElementById("btn-open-pro-banner");
if (proBannerBtn) {
    proBannerBtn.addEventListener("click", () => openProModal());
}

const checkoutBtn = document.getElementById("btn-go-checkout");
if (checkoutBtn) {
    checkoutBtn.addEventListener("click", () => {
        if (!currentUser) {
            proModal.hidden = true;
            switchTab("profil");
            showToast("Crée ou connecte ton compte gratuit avant de passer Pro");
            return;
        }
        if (!STRIPE_PAYMENT_LINK) {
            showToast("Lien de paiement Stripe pas encore configuré");
            return;
        }
        const url = `${STRIPE_PAYMENT_LINK}?client_reference_id=${encodeURIComponent(currentUser.id)}&prefilled_email=${encodeURIComponent(currentUser.email)}`;
        window.open(url, "_blank", "noopener");
    });
}
const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_00w9AT15UgRh2V9cHw7Re00";
