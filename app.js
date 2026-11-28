const jours = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

const seancesParDefaut = [
    { id: 1, jour: "Lundi", titre: "Footing cool", details: "45 min • Endurance", type: "course", distance: 8, terminee: false },
    { id: 2, jour: "Mardi", titre: "Renfo Haut", details: "45 min • Poids du corps", type: "renfo", distance: 0, terminee: false },
    { id: 3, jour: "Mercredi", titre: "Fractionné", details: "10 x 400 m", type: "course", distance: 10, terminee: false },
    { id: 4, jour: "Vendredi", titre: "Renfo Bas & Gainage", details: "45 min • Maison", type: "renfo", distance: 0, terminee: false },
    { id: 5, jour: "Dimanche", titre: "Sortie longue", details: "1h30 • Allure cool", type: "course", distance: 18, terminee: false }
];

const moisCourts = ["jan.", "fév.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

function formaterDateISO(date) {
    const annee = date.getFullYear();
    const mois = String(date.getMonth() + 1).padStart(2, "0");
    const jour = String(date.getDate()).padStart(2, "0");
    return annee + "-" + mois + "-" + jour;
}

function parserDateISO(cle) {
    const parts = cle.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12, 0, 0);
}

function obtenirLundiISO(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    const jourSemaine = d.getDay();
    const decalage = jourSemaine === 0 ? -6 : 1 - jourSemaine;
    d.setDate(d.getDate() + decalage);
    return formaterDateISO(d);
}

function decalerSemaine(cleLundi, nbSemaines) {
    const d = parserDateISO(cleLundi);
    d.setDate(d.getDate() + nbSemaines * 7);
    return formaterDateISO(d);
}

function formaterPlageSemaine(cleLundi) {
    const debut = parserDateISO(cleLundi);
    const fin = parserDateISO(cleLundi);
    fin.setDate(fin.getDate() + 6);
    return debut.getDate() + " " + moisCourts[debut.getMonth()] + " – " +
        fin.getDate() + " " + moisCourts[fin.getMonth()] + " " + fin.getFullYear();
}

function formaterLabelCourt(cleLundi) {
    const d = parserDateISO(cleLundi);
    return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
}

const semaineCouranteCle = obtenirLundiISO(new Date());
let semaineActiveCle = semaineCouranteCle;

function initialiserSemaines() {
    const stock = JSON.parse(localStorage.getItem("sportplan_semaines"));
    if (stock && typeof stock === "object") {
        return stock;
    }
    const anciennes = JSON.parse(localStorage.getItem("sportplan_seances")) || seancesParDefaut;
    const depart = {};
    depart[semaineCouranteCle] = anciennes;
    localStorage.setItem("sportplan_semaines", JSON.stringify(depart));
    return depart;
}

let semaines = initialiserSemaines();
let seances = semaines[semaineActiveCle] || [];

function sauvegarderSeances() {
    semaines[semaineActiveCle] = seances;
    localStorage.setItem("sportplan_semaines", JSON.stringify(semaines));
    afficherGraphiques();

}

function arrondir(nombre) {
    return Math.round(nombre * 10) / 10;
}

function calculerAllure(distanceKm, minutes, secondes) {
    const dist = Number(distanceKm) || 0;
    const totalSec = (Number(minutes) || 0) * 60 + (Number(secondes) || 0);
    if (dist <= 0 || totalSec <= 0) return "";

    const secParKm = Math.round(totalSec / dist);
    const min = Math.floor(secParKm / 60);
    const sec = secParKm % 60;
    return min + ":" + (sec < 10 ? "0" : "") + sec + " /km";
}

function ouvrirVue(nomVue) {
    const boutonsNav = document.querySelectorAll(".nav-btn");
    const vues = document.querySelectorAll(".vue");

    boutonsNav.forEach(function (b) {
        if (b.dataset.view === nomVue) {
            b.classList.add("active");
        } else {
            b.classList.remove("active");
        }
    });

    vues.forEach(function (v) {
        v.classList.remove("active");
    });

    document.getElementById("vue-" + nomVue).classList.add("active");
}

function supprimerSeance(id) {
    seances = seances.filter(function (s) {
        return s.id !== id;
    });
    sauvegarderSeances();
    afficherCalendrier();
}

function basculerTerminee(id) {
    seances = seances.map(function (s) {
        if (s.id === id) {
            s.terminee = !s.terminee;
        }
        return s;
    });
    sauvegarderSeances();
    afficherCalendrier();
}

function mettreAJourProgression() {
    const total = seances.length;
    const faites = seances.filter(function (s) {
        return s.terminee;
    }).length;
    const nbCourse = seances.filter(function (s) {
        return s.type === "course";
    }).length;
    const nbRenfo = seances.filter(function (s) {
        return s.type === "renfo";
    }).length;
    const pourcent = total === 0 ? 0 : Math.round((faites / total) * 100);

    document.getElementById("progression-texte").textContent = faites + " / " + total + " séances terminées";
    document.getElementById("progression-pourcent").textContent = pourcent + "%";
    document.getElementById("barre-remplie").style.width = pourcent + "%";

    let kmFaits = 0;
    let kmPrevus = 0;

    seances.forEach(function (s) {
        if (s.type === "course") {
            const dist = Number(s.distance) || 0;
            kmPrevus += dist;
            if (s.terminee) {
                kmFaits += dist;
            }
        }
    });

    kmFaits = arrondir(kmFaits);
    kmPrevus = arrondir(kmPrevus);

    const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
    const objectifKm = Number(profil.volume) || 0;
    const referenceKm = objectifKm > 0 ? objectifKm : kmPrevus;
    const pourcentKm = referenceKm === 0 ? 0 : Math.round((kmFaits / referenceKm) * 100);

    if (objectifKm > 0) {
        document.getElementById("km-texte").textContent =
            "Volume course : " + kmFaits + " / " + objectifKm + " km (objectif profil • " + kmPrevus + " km prévus)";
        document.getElementById("stat-km").textContent = kmFaits + " / " + objectifKm + " km";
    } else {
        document.getElementById("km-texte").textContent =
            "Volume course : " + kmFaits + " / " + kmPrevus + " km prévus";
        document.getElementById("stat-km").textContent = kmFaits + " km";
    }

    document.getElementById("km-pourcent").textContent = pourcentKm + "%";
    document.getElementById("barre-km").style.width = Math.min(pourcentKm, 100) + "%";

    document.getElementById("stat-terminees").textContent = faites + " / " + total;
    document.getElementById("stat-course").textContent = String(nbCourse);
    document.getElementById("stat-renfo").textContent = String(nbRenfo);
    document.getElementById("stat-assiduite").textContent = pourcent + "%";
}

const grille = document.getElementById("grille-semaine");

function afficherCalendrier() {
    grille.innerHTML = "";

    jours.forEach(function (jour) {
        const carteJour = document.createElement("div");
        carteJour.className = "jour-carte";

        const titre = document.createElement("div");
        titre.className = "jour-titre";
        titre.textContent = jour;
        carteJour.appendChild(titre);

        const seancesDuJour = seances.filter(function (s) {
            return s.jour === jour;
        });

        seancesDuJour.forEach(function (seance) {
            const bloc = document.createElement("div");
            bloc.className = "seance-carte " + seance.type + (seance.terminee ? " terminee" : "");
            bloc.addEventListener("click", function () {
                ouvrirModaleSeance(seance.id);
            });

            const entete = document.createElement("div");
            entete.className = "seance-header";

            const nom = document.createElement("strong");
            nom.textContent = seance.titre;

            const actions = document.createElement("div");
            actions.className = "seance-actions";

            const btnCheck = document.createElement("button");
            btnCheck.className = "btn-check";
            btnCheck.textContent = "✓";
            btnCheck.addEventListener("click", function (event) {
                event.stopPropagation();
                basculerTerminee(seance.id);
            });

            const btnSuppr = document.createElement("button");
            btnSuppr.className = "btn-suppr";
            btnSuppr.textContent = "×";
            btnSuppr.addEventListener("click", function (event) {
                event.stopPropagation();
                supprimerSeance(seance.id);
            });

            actions.appendChild(btnCheck);
            actions.appendChild(btnSuppr);

            entete.appendChild(nom);
            entete.appendChild(actions);

            const details = document.createElement("div");
            details.className = "seance-details";
            details.textContent = seance.details;

            bloc.appendChild(entete);
            bloc.appendChild(details);

            // Badges (distance, allure calculée, RPE, présence de contenu/notes)
            const badges = document.createElement("div");
            badges.className = "seance-badges";

            const dist = Number(seance.distance) || 0;
            if (seance.type === "course" && dist > 0) {
                const badgeKm = document.createElement("span");
                badgeKm.className = "seance-km";
                badgeKm.textContent = dist + " km";
                badges.appendChild(badgeKm);
            }

            if (seance.type === "course") {
                const allure = calculerAllure(dist, seance.dureeMin, seance.dureeSec);
                if (allure) {
                    const badgeAllure = document.createElement("span");
                    badgeAllure.className = "badge-allure";
                    badgeAllure.textContent = allure;
                    badges.appendChild(badgeAllure);
                }
            }

            const rpe = Number(seance.rpe) || 0;
            if (rpe > 0) {
                const badgeRpe = document.createElement("span");
                badgeRpe.className = "badge-rpe";
                badgeRpe.textContent = "RPE " + rpe + "/10";
                badges.appendChild(badgeRpe);
            }

            if ((seance.contenu && seance.contenu.trim()) || (seance.notes && seance.notes.trim())) {
                const badgeNote = document.createElement("span");
                badgeNote.className = "badge-note";
                badgeNote.textContent = "Détails";
                badges.appendChild(badgeNote);
            }

            if (badges.children.length > 0) {
                bloc.appendChild(badges);
            }

            carteJour.appendChild(bloc);
        });

        grille.appendChild(carteJour);
    });

    mettreAJourProgression();
}

// --- Fenêtre modale (détails, modification, déplacement & bilan) ---
const modaleFond = document.getElementById("modale-seance");
const formModale = document.getElementById("form-modale");
const modaleType = document.getElementById("modale-type");
const modaleChampDistance = document.getElementById("modale-champ-distance");
const modaleDistance = document.getElementById("modale-distance");
const modaleDureeMin = document.getElementById("modale-duree-min");
const modaleDureeSec = document.getElementById("modale-duree-sec");
const modaleAllureBloc = document.getElementById("modale-allure-bloc");
const modaleAllure = document.getElementById("modale-allure");

let seanceEnCoursId = null;

function mettreAJourChampsCourseModale() {
    if (modaleType.value === "course") {
        modaleChampDistance.classList.remove("cache");
        modaleAllureBloc.classList.remove("cache");
    } else {
        modaleChampDistance.classList.add("cache");
        modaleAllureBloc.classList.add("cache");
    }
    mettreAJourApercuAllure();
}

function mettreAJourApercuAllure() {
    const allure = calculerAllure(modaleDistance.value, modaleDureeMin.value, modaleDureeSec.value);
    modaleAllure.textContent = allure || "--:-- /km";
}

function ouvrirModaleSeance(id) {
    const seance = seances.find(function (s) {
        return s.id === id;
    });
    if (!seance) return;

    seanceEnCoursId = id;
    document.getElementById("modale-jour").value = seance.jour;
    modaleType.value = seance.type;
    document.getElementById("modale-titre").value = seance.titre || "";
    document.getElementById("modale-details").value = seance.details || "";
    modaleDistance.value = seance.distance > 0 ? String(seance.distance) : "";
    document.getElementById("modale-contenu").value = seance.contenu || "";
    modaleDureeMin.value = seance.dureeMin > 0 ? String(seance.dureeMin) : "";
    modaleDureeSec.value = seance.dureeSec > 0 ? String(seance.dureeSec) : "";
    document.getElementById("modale-rpe").value = String(seance.rpe || 0);
    document.getElementById("modale-notes").value = seance.notes || "";
    document.getElementById("modale-terminee").checked = Boolean(seance.terminee);

    mettreAJourChampsCourseModale();
    modaleFond.classList.remove("cache");
}

function fermerModaleSeance() {
    modaleFond.classList.add("cache");
    seanceEnCoursId = null;
}

modaleType.addEventListener("change", mettreAJourChampsCourseModale);
modaleDistance.addEventListener("input", mettreAJourApercuAllure);
modaleDureeMin.addEventListener("input", mettreAJourApercuAllure);
modaleDureeSec.addEventListener("input", mettreAJourApercuAllure);

document.getElementById("btn-fermer-modale").addEventListener("click", fermerModaleSeance);

modaleFond.addEventListener("click", function (event) {
    if (event.target === modaleFond) {
        fermerModaleSeance();
    }
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modaleFond.classList.contains("cache")) {
        fermerModaleSeance();
    }
});

formModale.addEventListener("submit", function (event) {
    event.preventDefault();
    if (seanceEnCoursId === null) return;

    const type = modaleType.value;
    seances = seances.map(function (s) {
        if (s.id === seanceEnCoursId) {
            return {
                id: s.id,
                jour: document.getElementById("modale-jour").value,
                type: type,
                titre: document.getElementById("modale-titre").value.trim(),
                details: document.getElementById("modale-details").value.trim(),
                distance: type === "course" ? (Number(modaleDistance.value) || 0) : 0,
                contenu: document.getElementById("modale-contenu").value.trim(),
                dureeMin: Number(modaleDureeMin.value) || 0,
                dureeSec: Number(modaleDureeSec.value) || 0,
                rpe: Number(document.getElementById("modale-rpe").value) || 0,
                notes: document.getElementById("modale-notes").value.trim(),
                terminee: document.getElementById("modale-terminee").checked
            };
        }
        return s;
    });

    sauvegarderSeances();
    afficherCalendrier();
    fermerModaleSeance();
});

document.getElementById("btn-modale-suppr").addEventListener("click", function () {
    if (seanceEnCoursId === null) return;
    supprimerSeance(seanceEnCoursId);
    fermerModaleSeance();
});

// Bouton "Nouvelle semaine"
document.getElementById("btn-reset-semaine").addEventListener("click", function () {
    seances = seances.map(function (s) {
        s.terminee = false;
        return s;
    });
    sauvegarderSeances();
    afficherCalendrier();
});

// Afficher / masquer le champ distance selon le type de séance
const selectType = document.getElementById("type-seance");
const champDistance = document.getElementById("champ-distance");
const inputDistance = document.getElementById("distance-seance");

function mettreAJourChampDistance() {
    if (selectType.value === "course") {
        champDistance.classList.remove("cache");
    } else {
        champDistance.classList.add("cache");
        inputDistance.value = "";
    }
}

selectType.addEventListener("change", mettreAJourChampDistance);
mettreAJourChampDistance();

// Formulaire d'ajout de séance
const formSeance = document.getElementById("form-seance");
const msgConfirmation = document.getElementById("msg-confirmation");

formSeance.addEventListener("submit", function (event) {
    event.preventDefault();

    const type = selectType.value;
    const distance = type === "course" ? (Number(inputDistance.value) || 0) : 0;

    const nouvelleSeance = {
        id: Date.now(),
        jour: document.getElementById("jour-seance").value,
        titre: document.getElementById("titre-seance").value.trim(),
        details: document.getElementById("details-seance").value.trim(),
        type: type,
        distance: distance,
        contenu: "",
        dureeMin: 0,
        dureeSec: 0,
        rpe: 0,
        notes: "",
        terminee: false
    };

    seances.push(nouvelleSeance);
    sauvegarderSeances();
    afficherCalendrier();
    formSeance.reset();
    mettreAJourChampDistance();

    msgConfirmation.textContent = "Séance ajoutée au calendrier !";
    setTimeout(function () {
        msgConfirmation.textContent = "";
    }, 2500);
});

// Gestion du profil athlète
const formProfil = document.getElementById("form-profil");
const msgProfil = document.getElementById("msg-profil");

function lireFormulaireProfil() {
    return {
        nom: document.getElementById("profil-nom").value.trim(),
        objectif: document.getElementById("profil-objectif").value,
        volume: document.getElementById("profil-volume").value,
        materiel: document.getElementById("profil-materiel").value
    };
}

function chargerProfil() {
    const profil = JSON.parse(localStorage.getItem("sportplan_profil"));
    if (!profil) return;

    document.getElementById("profil-nom").value = profil.nom || "";
    document.getElementById("profil-objectif").value = profil.objectif || "10 km";
    document.getElementById("profil-volume").value = profil.volume || "";
    document.getElementById("profil-materiel").value = profil.materiel || "Poids du corps (sans matériel)";
}

formProfil.addEventListener("submit", function (event) {
    event.preventDefault();
    const profil = lireFormulaireProfil();
    localStorage.setItem("sportplan_profil", JSON.stringify(profil));
    mettreAJourProgression();

    msgProfil.textContent = "Profil enregistré !";
    setTimeout(function () {
        msgProfil.textContent = "";
    }, 2500);
});

// Générateur de semaine type selon objectif, matériel et volume cible
function detailRenfoSelonMateriel(materiel) {
    if (materiel === "Salle de sport") {
        return "50 min • Machines & charges";
    }
    if (materiel === "Maison (haltères / élastiques)") {
        return "45 min • Haltères & élastiques";
    }
    return "45 min • Poids du corps";
}

function creerPlanType(objectif, materiel, volumeCible) {
    const renfoDetail = detailRenfoSelonMateriel(materiel);
    const vma = lireVmaSauvegardee();

    const allureEF = vma > 0 ? " • " + vitesseVersAllure(vma * 0.68) : "";
    const allureMar = vma > 0 ? " • " + vitesseVersAllure(vma * 0.78) : "";
    const allureSemi = vma > 0 ? " • " + vitesseVersAllure(vma * 0.83) : "";
    const allure10k = vma > 0 ? " • " + vitesseVersAllure(vma * 0.88) : "";
    const allureVma = vma > 0 ? " • " + vitesseVersAllure(vma * 1.0) : "";

    let modele;

    if (objectif === "10 km") {
        modele = [
            { jour: "Lundi", titre: "Footing endurance", details: "45 min • EF" + allureEF, contenu: "Allure souple en aisance respiratoire" + allureEF, type: "course", distance: 8 },
            { jour: "Mardi", titre: "Renfo Haut & Gainage", details: renfoDetail, contenu: "4 séries : pompes, tractions/rowing, gainage face & côté", type: "renfo", distance: 0 },
            { jour: "Mercredi", titre: "Fractionné court", details: "10 x 400 m" + allureVma, contenu: "15 min échauffement + 10 x 400 m (récup 1 min)" + allureVma + " + 10 min retour au calme", type: "course", distance: 10 },
            { jour: "Vendredi", titre: "Renfo Bas & Prévention", details: renfoDetail, contenu: "4 séries : squats, fentes, mollets, gainage", type: "renfo", distance: 0 },
            { jour: "Samedi", titre: "Footing + lignes droites", details: "40 min • EF" + allureEF, contenu: "35 min souple" + allureEF + " + 6 lignes droites dynamiques", type: "course", distance: 7 },
            { jour: "Dimanche", titre: "Sortie longue", details: "1h10 • Endurance" + allureEF, contenu: "Sortie régulière en endurance fondamentale" + allureEF, type: "course", distance: 13 }
        ];
    } else if (objectif === "Semi-marathon") {
        modele = [
            { jour: "Lundi", titre: "Footing endurance", details: "50 min • EF" + allureEF, contenu: "Allure confortable" + allureEF, type: "course", distance: 9 },
            { jour: "Mardi", titre: "Renfo Full Body", details: renfoDetail, contenu: "Circuit complet haut + bas + gainage (4 tours)", type: "renfo", distance: 0 },
            { jour: "Mercredi", titre: "Allure semi-marathon", details: "3 x 2000 m" + allureSemi, contenu: "15 min échauffement + 3 x 2000 m" + allureSemi + " (récup 2 min) + 10 min calme", type: "course", distance: 12 },
            { jour: "Vendredi", titre: "Renfo Bas & Gainage", details: renfoDetail, contenu: "Renforcement jambes, stabilité chevilles/genoux et gainage", type: "renfo", distance: 0 },
            { jour: "Samedi", titre: "Footing récupération", details: "45 min • Souple" + allureEF, contenu: "Footing très facile" + allureEF, type: "course", distance: 8 },
            { jour: "Dimanche", titre: "Sortie longue", details: "1h35 • Endurance" + allureEF, contenu: "Endurance fondamentale" + allureEF + " avec 15 min finales à allure semi" + allureSemi, type: "course", distance: 18 }
        ];
    } else if (objectif === "Marathon") {
        modele = [
            { jour: "Lundi", titre: "Footing récupération", details: "55 min • Souple" + allureEF, contenu: "Récupération active" + allureEF, type: "course", distance: 10 },
            { jour: "Mardi", titre: "Renfo Haut & Gainage", details: renfoDetail, contenu: "Haut du corps + gainage posture de course", type: "renfo", distance: 0 },
            { jour: "Mercredi", titre: "Allure marathon", details: "2 x 4000 m" + allureMar, contenu: "15 min échauffement + 2 x 4000 m" + allureMar + " (récup 3 min) + 10 min calme", type: "course", distance: 14 },
            { jour: "Jeudi", titre: "Renfo Bas & Mobilité", details: renfoDetail, contenu: "Fentes, squats contrôlés, mollets et mobilité hanches", type: "renfo", distance: 0 },
            { jour: "Vendredi", titre: "Footing endurance", details: "55 min • EF" + allureEF, contenu: "Endurance fondamentale" + allureEF, type: "course", distance: 10 },
            { jour: "Dimanche", titre: "Sortie longue", details: "2h10 • Endurance" + allureEF, contenu: "Sortie longue progressive avec blocs à allure marathon" + allureMar, type: "course", distance: 24 }
        ];
    } else if (objectif === "Hybride (Course + Renfo)") {
        modele = [
            { jour: "Lundi", titre: "Renfo Haut (Push / Pull)", details: renfoDetail, contenu: "Poussée + tirage + gainage (45 min)", type: "renfo", distance: 0 },
            { jour: "Mardi", titre: "Footing endurance", details: "50 min • EF" + allureEF, contenu: "Endurance fondamentale" + allureEF, type: "course", distance: 9 },
            { jour: "Mercredi", titre: "Renfo Bas & Gainage", details: renfoDetail, contenu: "Force jambes + gainage dynamique (45 min)", type: "renfo", distance: 0 },
            { jour: "Jeudi", titre: "Fractionné", details: "8 x 500 m" + allure10k, contenu: "15 min échauffement + 8 x 500 m" + allure10k + " (récup 1 min 15) + 10 min calme", type: "course", distance: 10 },
            { jour: "Vendredi", titre: "Renfo Full Body", details: renfoDetail, contenu: "Circuit métabolique complet (45 min)", type: "renfo", distance: 0 },
            { jour: "Dimanche", titre: "Sortie longue", details: "1h20 • Endurance" + allureEF, contenu: "Endurance cool" + allureEF, type: "course", distance: 15 }
        ];
    } else {
        modele = [
            { jour: "Lundi", titre: "Footing découverte", details: "30 min • Facile" + allureEF, contenu: "Allure tranquille" + allureEF, type: "course", distance: 5 },
            { jour: "Mercredi", titre: "Renfo Full Body", details: renfoDetail, contenu: "Circuit global accessible (3 tours)", type: "renfo", distance: 0 },
            { jour: "Vendredi", titre: "Footing + gainage", details: "35 min • Progressif" + allureEF, contenu: "Course souple + 5 min gainage", type: "course", distance: 6 },
            { jour: "Dimanche", titre: "Sortie souple", details: "45 min • Tranquille" + allureEF, contenu: "Sortie plaisir en aisance respiratoire", type: "course", distance: 7 }
        ];
    }

    if (volumeCible > 0) {
        let totalBase = 0;
        modele.forEach(function (s) {
            if (s.type === "course") {
                totalBase += s.distance;
            }
        });

        if (totalBase > 0) {
            const ratio = volumeCible / totalBase;
            modele.forEach(function (s) {
                if (s.type === "course") {
                    s.distance = Math.max(1, arrondir(s.distance * ratio));
                }
            });
        }
    }

    const baseId = Date.now();
    return modele.map(function (s, index) {
        return {
            id: baseId + index,
            jour: s.jour,
            titre: s.titre,
            details: s.details,
            type: s.type,
            distance: s.distance,
            contenu: s.contenu || "",
            dureeMin: 0,
            dureeSec: 0,
            rpe: 0,
            notes: "",
            terminee: false
        };
    });
}
document.getElementById("btn-generer-plan").addEventListener("click", function () {
    const confirmation = confirm("Remplacer ton calendrier actuel par une semaine type adaptée à ton profil ?");
    if (!confirmation) return;

    const profil = lireFormulaireProfil();
    localStorage.setItem("sportplan_profil", JSON.stringify(profil));

    seances = creerPlanType(profil.objectif, profil.materiel, Number(profil.volume) || 0);
    sauvegarderSeances();
    afficherCalendrier();
    ouvrirVue("calendrier");
});

// Bibliothèque de séances rapides personnalisable
const modelesParDefaut = [
    { titre: "Footing endurance", details: "45 min • Endurance fondamentale", type: "course", distance: 8 },
    { titre: "Fractionné 10 x 400 m", details: "Échauffement + 10 x 400 m", type: "course", distance: 10 },
    { titre: "Sortie longue", details: "1h35 • Allure cool", type: "course", distance: 18 },
    { titre: "Renfo Haut", details: "45 min • Poids du corps", type: "renfo", distance: 0 },
    { titre: "Renfo Bas & Gainage", details: "45 min • Poids du corps", type: "renfo", distance: 0 },
    { titre: "Routine matinale", details: "20 min • Gainage & mobilité", type: "renfo", distance: 0 }
];

function chargerModeles() {
    const stock = JSON.parse(localStorage.getItem("sportplan_modeles"));
    if (Array.isArray(stock)) {
        return stock;
    }
    return modelesParDefaut.map(function (m) {
        return Object.assign({}, m);
    });
}

let modelesSeances = chargerModeles();

function sauvegarderModeles() {
    localStorage.setItem("sportplan_modeles", JSON.stringify(modelesSeances));
}

const listeModeles = document.getElementById("liste-modeles");
const selectJourRapide = document.getElementById("jour-rapide");
const msgRapide = document.getElementById("msg-rapide");

function afficherBibliotheque() {
    listeModeles.innerHTML = "";

    if (modelesSeances.length === 0) {
        listeModeles.innerHTML = "<p class=\"note-gen\">Aucun modèle enregistré. Remplis le formulaire à gauche et clique sur « ★ Enregistrer en séance rapide ».</p>";
        return;
    }

    modelesSeances.forEach(function (modele, index) {
        const item = document.createElement("div");
        item.className = "modele-item " + modele.type;

        const infos = document.createElement("div");
        infos.className = "modele-infos";

        const titre = document.createElement("strong");
        titre.textContent = modele.titre;

        const details = document.createElement("span");
        details.textContent = modele.distance > 0
            ? modele.details + " • " + modele.distance + " km"
            : modele.details;

        infos.appendChild(titre);
        infos.appendChild(details);

        const actions = document.createElement("div");
        actions.className = "modele-actions";

        const btnAjouter = document.createElement("button");
        btnAjouter.type = "button";
        btnAjouter.className = "btn-rapide";
        btnAjouter.textContent = "+ Ajouter";

        btnAjouter.addEventListener("click", function () {
            const jourChoisi = selectJourRapide.value;

            seances.push({
                id: Date.now(),
                jour: jourChoisi,
                titre: modele.titre,
                details: modele.details,
                type: modele.type,
                distance: modele.distance || 0,
                contenu: "",
                dureeMin: 0,
                dureeSec: 0,
                rpe: 0,
                notes: "",
                terminee: false
            });

            sauvegarderSeances();
            afficherCalendrier();

            msgRapide.textContent = modele.titre + " ajouté le " + jourChoisi + " !";
            setTimeout(function () {
                msgRapide.textContent = "";
            }, 2500);
        });

        const btnSuppr = document.createElement("button");
        btnSuppr.type = "button";
        btnSuppr.className = "btn-suppr-modele";
        btnSuppr.title = "Supprimer ce modèle";
        btnSuppr.textContent = "×";
        btnSuppr.addEventListener("click", function () {
            modelesSeances.splice(index, 1);
            sauvegarderModeles();
            afficherBibliotheque();
        });

        actions.appendChild(btnAjouter);
        actions.appendChild(btnSuppr);

        item.appendChild(infos);
        item.appendChild(actions);
        listeModeles.appendChild(item);
    });
}

// Navigation entre les onglets
document.querySelectorAll(".nav-btn").forEach(function (bouton) {
    bouton.addEventListener("click", function () {
        ouvrirVue(bouton.dataset.view);
    });
});

afficherCalendrier();
chargerProfil();
afficherBibliotheque();

// --- Module 2 : Calculateur d'allures multi-chronos & zones ---
const selectSourceAllures = document.getElementById("allures-source");
const blocChronoRef = document.getElementById("bloc-chrono-ref");
const blocVmaDirecte = document.getElementById("bloc-vma-directe");
const inputRefHeures = document.getElementById("ref-heures");
const inputRefMin = document.getElementById("ref-min");
const inputRefSec = document.getElementById("ref-sec");
const inputRefVma = document.getElementById("ref-vma");
const inputRefLabel = document.getElementById("ref-label");
const selectModeAllures = document.getElementById("allures-mode");
const listeChronosEl = document.getElementById("liste-chronos");
const vmaResultat = document.getElementById("vma-resultat");
const vmaDetail = document.getElementById("vma-detail");
const grilleZones = document.getElementById("grille-zones");
const msgAllures = document.getElementById("msg-allures");

const configDistances = {
    "3km": { nom: "3 km", distance: 3, facteur: 0.95 },
    "5km": { nom: "5 km", distance: 5, facteur: 0.92 },
    "10km": { nom: "10 km", distance: 10, facteur: 0.85 },
    "15km": { nom: "15 km", distance: 15, facteur: 0.82 },
    "semi": { nom: "Semi-marathon", distance: 21.1, facteur: 0.80 },
    "marathon": { nom: "Marathon", distance: 42.195, facteur: 0.75 },
    "vma": { nom: "Test VMA", distance: 0, facteur: 1 }
};

let alluresData = {
    mode: "moyenne",
    vma: 0,
    chronos: []
};

function vitesseVersAllure(kmh) {
    if (!kmh || kmh <= 0) return "--:-- /km";
    const secParKm = Math.round(3600 / kmh);
    const min = Math.floor(secParKm / 60);
    const sec = secParKm % 60;
    return min + ":" + (sec < 10 ? "0" : "") + sec + " /km";
}

function formaterTempsChrono(totalSec) {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
        return h + "h" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
}

function calculerVmaChrono(chrono) {
    if (chrono.source === "vma") {
        return arrondir(Number(chrono.vmaDirecte) || 0);
    }
    const cfg = configDistances[chrono.source];
    if (!cfg || !chrono.totalSec || chrono.totalSec <= 0) return 0;

    const vitesseCourse = cfg.distance / (chrono.totalSec / 3600);
    return arrondir(vitesseCourse / cfg.facteur);
}

function calculerVmaGlobale(chronos, mode) {
    const valeurs = chronos
        .map(function (c) {
            return calculerVmaChrono(c);
        })
        .filter(function (v) {
            return v > 0;
        });

    if (valeurs.length === 0) return 0;

    if (mode === "max") {
        return arrondir(Math.max.apply(null, valeurs));
    }

    const somme = valeurs.reduce(function (acc, val) {
        return acc + val;
    }, 0);
    return arrondir(somme / valeurs.length);
}

function lireVmaSauvegardee() {
    const data = JSON.parse(localStorage.getItem("sportplan_allures"));
    return data && data.vma ? Number(data.vma) : 0;
}

function sauvegarderAllures() {
    alluresData.vma = calculerVmaGlobale(alluresData.chronos, alluresData.mode);
    localStorage.setItem("sportplan_allures", JSON.stringify(alluresData));
}

function mettreAJourChampsAllures() {
    if (selectSourceAllures.value === "vma") {
        blocChronoRef.classList.add("cache");
        blocVmaDirecte.classList.remove("cache");
    } else {
        blocChronoRef.classList.remove("cache");
        blocVmaDirecte.classList.add("cache");
    }
}

function afficherChronos() {
    listeChronosEl.innerHTML = "";

    if (alluresData.chronos.length === 0) {
        listeChronosEl.innerHTML = "<p class=\"note-gen\">Aucun chrono ajouté pour le moment.</p>";
        return;
    }

    alluresData.chronos.forEach(function (chrono) {
        const cfg = configDistances[chrono.source] || { nom: chrono.source, distance: 0 };
        const vmaEstimee = calculerVmaChrono(chrono);

        const item = document.createElement("div");
        item.className = "chrono-item";

        const infos = document.createElement("div");
        infos.className = "chrono-infos";

        const badgeDist = document.createElement("span");
        badgeDist.className = "chrono-badge-dist";
        badgeDist.textContent = cfg.nom;

        const temps = document.createElement("span");
        temps.className = "chrono-temps";
        temps.textContent = chrono.source === "vma"
            ? vmaEstimee + " km/h"
            : formaterTempsChrono(chrono.totalSec);

        infos.appendChild(badgeDist);
        infos.appendChild(temps);

        if (chrono.source !== "vma" && cfg.distance > 0) {
            const vitesse = cfg.distance / (chrono.totalSec / 3600);
            const allureEl = document.createElement("span");
            allureEl.className = "chrono-meta";
            allureEl.textContent = vitesseVersAllure(vitesse);
            infos.appendChild(allureEl);
        }

        if (chrono.label) {
            const labelEl = document.createElement("span");
            labelEl.className = "chrono-meta";
            labelEl.textContent = "• " + chrono.label;
            infos.appendChild(labelEl);
        }

        const droite = document.createElement("div");
        droite.className = "chrono-droite";

        const vmaEl = document.createElement("span");
        vmaEl.className = "chrono-vma";
        vmaEl.textContent = "VMA " + vmaEstimee + " km/h";

        const btnSuppr = document.createElement("button");
        btnSuppr.type = "button";
        btnSuppr.className = "btn-suppr-modele";
        btnSuppr.title = "Supprimer ce chrono";
        btnSuppr.textContent = "×";
        btnSuppr.addEventListener("click", function () {
            alluresData.chronos = alluresData.chronos.filter(function (c) {
                return c.id !== chrono.id;
            });
            sauvegarderAllures();
            afficherChronos();
            afficherZones(alluresData.vma);
        });

        droite.appendChild(vmaEl);
        droite.appendChild(btnSuppr);

        item.appendChild(infos);
        item.appendChild(droite);
        listeChronosEl.appendChild(item);
    });
}

function afficherZones(vma) {
    grilleZones.innerHTML = "";
    const nb = alluresData.chronos.length;

    if (!vma || vma <= 0) {
        vmaResultat.textContent = "-- km/h";
        vmaDetail.textContent = "Aucun chrono";
        grilleZones.innerHTML = "<p class=\"note-gen\">Ajoute au moins un chrono ou ta VMA pour afficher tes 5 zones.</p>";
        return;
    }

    vmaResultat.textContent = vma + " km/h";
    if (nb === 1) {
        vmaDetail.textContent = "Basée sur 1 chrono";
    } else {
        vmaDetail.textContent = (alluresData.mode === "max" ? "Meilleur sur " : "Moyenne de ") + nb + " chronos";
    }

    const zones = [
        { classe: "z1", nom: "Z1 • Endurance fondamentale", minPct: 0.65, maxPct: 0.72, desc: "Footings & sorties longues (65–72% VMA)" },
        { classe: "z2", nom: "Z2 • Allure Marathon", minPct: 0.75, maxPct: 0.80, desc: "Rythme marathon / tempo doux (75–80% VMA)" },
        { classe: "z3", nom: "Z3 • Allure Semi / Seuil", minPct: 0.80, maxPct: 0.85, desc: "Travail au seuil aérobie (80–85% VMA)" },
        { classe: "z4", nom: "Z4 • Allure 10 km", minPct: 0.85, maxPct: 0.90, desc: "Fractionné long & rythme 10 km (85–90% VMA)" },
        { classe: "z5", nom: "Z5 • Fractionné VMA", minPct: 0.95, maxPct: 1.05, desc: "Intervalles courts 200–500 m (95–105% VMA)" }
    ];

    zones.forEach(function (z) {
        const carte = document.createElement("div");
        carte.className = "zone-carte " + z.classe;

        const allureLente = vitesseVersAllure(vma * z.minPct);
        const allureRapide = vitesseVersAllure(vma * z.maxPct);

        carte.innerHTML =
            "<div class=\"zone-nom\">" + z.nom + "</div>" +
            "<div class=\"zone-allure\">" + allureRapide + " – " + allureLente + "</div>" +
            "<div class=\"zone-meta\">" + z.desc + "</div>";

        grilleZones.appendChild(carte);
    });
}

function chargerAllures() {
    const data = JSON.parse(localStorage.getItem("sportplan_allures"));

    if (data && Array.isArray(data.chronos)) {
        alluresData = {
            mode: data.mode || "moyenne",
            chronos: data.chronos,
            vma: 0
        };
    } else if (data && Number(data.vma) > 0) {
        // Migration automatique de l'ancien format mono-chrono
        const source = data.source || "10km";
        const totalSec = (Number(data.refMin) || 0) * 60 + (Number(data.refSec) || 0);
        alluresData = {
            mode: "moyenne",
            vma: Number(data.vma),
            chronos: [
                {
                    id: Date.now(),
                    source: source,
                    totalSec: source === "vma" ? 0 : totalSec,
                    vmaDirecte: source === "vma" ? Number(data.vma) : 0,
                    label: "Chrono importé"
                }
            ]
        };
    } else {
        alluresData = { mode: "moyenne", vma: 0, chronos: [] };
    }

    selectModeAllures.value = alluresData.mode;
    sauvegarderAllures();
    mettreAJourChampsAllures();
    afficherChronos();
    afficherZones(alluresData.vma);
}

selectSourceAllures.addEventListener("change", mettreAJourChampsAllures);

selectModeAllures.addEventListener("change", function () {
    alluresData.mode = selectModeAllures.value;
    sauvegarderAllures();
    afficherZones(alluresData.vma);
});

document.getElementById("btn-ajouter-chrono").addEventListener("click", function () {
    const source = selectSourceAllures.value;
    const label = inputRefLabel.value.trim();

    let nouveauChrono;

    if (source === "vma") {
        const vmaDirecte = arrondir(Number(inputRefVma.value) || 0);
        if (vmaDirecte < 8 || vmaDirecte > 26) {
            msgAllures.textContent = "Entre une VMA réaliste (entre 8 et 26 km/h).";
            return;
        }
        nouveauChrono = {
            id: Date.now(),
            source: "vma",
            totalSec: 0,
            vmaDirecte: vmaDirecte,
            label: label
        };
        inputRefVma.value = "";
    } else {
        const heures = Math.max(0, Number(inputRefHeures.value) || 0);
        const minutes = Math.max(0, Number(inputRefMin.value) || 0);
        const secondes = Math.max(0, Math.min(59, Number(inputRefSec.value) || 0));
        const totalSec = heures * 3600 + minutes * 60 + secondes;

        if (totalSec <= 0) {
            msgAllures.textContent = "Entre un temps valide avant d'ajouter le chrono.";
            return;
        }
        nouveauChrono = {
            id: Date.now(),
            source: source,
            totalSec: totalSec,
            vmaDirecte: 0,
            label: label
        };
        inputRefHeures.value = "";
        inputRefMin.value = "";
        inputRefSec.value = "";
    }

    inputRefLabel.value = "";
    alluresData.chronos.push(nouveauChrono);
    sauvegarderAllures();
    afficherChronos();
    afficherZones(alluresData.vma);

    msgAllures.textContent = "Chrono ajouté et zones mises à jour !";
    setTimeout(function () {
        msgAllures.textContent = "";
    }, 2500);
});

chargerAllures();

// --- Module 3 : Historique multi-semaines & Graphiques ---
function mettreAJourEnteteSemaine() {
    const label = document.getElementById("label-semaine");
    if (!label) return;

    const plage = formaterPlageSemaine(semaineActiveCle);
    label.textContent = semaineActiveCle === semaineCouranteCle
        ? "Semaine en cours • " + plage
        : plage;
}

function chargerSemaine(cleLundi) {
    semaineActiveCle = cleLundi;
    seances = semaines[semaineActiveCle] || [];
    mettreAJourEnteteSemaine();
    afficherCalendrier();
    afficherGraphiques();
}

function copierSemainePrecedente() {
    const clePrec = decalerSemaine(semaineActiveCle, -1);
    const seancesPrec = semaines[clePrec] || [];

    if (seancesPrec.length === 0) {
        alert("Aucune séance enregistrée sur la semaine précédente.");
        return;
    }

    if (seances.length > 0) {
        const ok = confirm("Remplacer les séances de cette semaine par celles de la semaine précédente ?");
        if (!ok) return;
    }

    const baseId = Date.now();
    seances = seancesPrec.map(function (s, idx) {
        return {
            id: baseId + idx,
            jour: s.jour,
            titre: s.titre,
            details: s.details,
            type: s.type,
            distance: s.distance || 0,
            contenu: s.contenu || "",
            dureeMin: 0,
            dureeSec: 0,
            rpe: 0,
            notes: "",
            terminee: false
        };
    });

    sauvegarderSeances();
    afficherCalendrier();
}

function afficherGraphiques() {
    const conteneurKm = document.getElementById("graphique-km");
    const conteneurSeances = document.getElementById("graphique-seances");
    if (!conteneurKm || !conteneurSeances) return;

    const donnees = [];
    let totalKm8 = 0;
    let totalFaites8 = 0;
    let totalPrevues8 = 0;
    let maxKm = 10;
    let maxSeances = 4;

    for (let i = -7; i <= 0; i++) {
        const cle = decalerSemaine(semaineActiveCle, i);
        const liste = semaines[cle] || [];
        let kmFaits = 0;
        let kmPrevus = 0;
        let faites = 0;

        liste.forEach(function (s) {
            if (s.terminee) {
                faites += 1;
            }
            if (s.type === "course") {
                const dist = Number(s.distance) || 0;
                kmPrevus += dist;
                if (s.terminee) {
                    kmFaits += dist;
                }
            }
        });

        kmFaits = arrondir(kmFaits);
        kmPrevus = arrondir(kmPrevus);

        totalKm8 += kmFaits;
        totalFaites8 += faites;
        totalPrevues8 += liste.length;

        if (kmPrevus > maxKm) maxKm = kmPrevus;
        if (kmFaits > maxKm) maxKm = kmFaits;
        if (liste.length > maxSeances) maxSeances = liste.length;

        donnees.push({
            cle: cle,
            label: formaterLabelCourt(cle),
            kmFaits: kmFaits,
            kmPrevus: kmPrevus,
            faites: faites,
            total: liste.length
        });
    }

    document.getElementById("kpi-total-km").textContent = arrondir(totalKm8) + " km";
    document.getElementById("kpi-moy-km").textContent = arrondir(totalKm8 / 8) + " km";
    document.getElementById("kpi-total-seances").textContent = totalFaites8 + " / " + totalPrevues8;

    conteneurKm.innerHTML = "";
    conteneurSeances.innerHTML = "";

    donnees.forEach(function (d) {
        // Colonne Volume km
        const colKm = document.createElement("div");
        colKm.className = "barre-colonne" + (d.cle === semaineActiveCle ? " actif" : "");
        colKm.title = formaterPlageSemaine(d.cle) + " : " + d.kmFaits + " / " + d.kmPrevus + " km";
        colKm.addEventListener("click", function () {
            chargerSemaine(d.cle);
            ouvrirVue("calendrier");
        });

        const valKm = document.createElement("span");
        valKm.className = "barre-valeur";
        valKm.textContent = d.kmFaits > 0 ? String(d.kmFaits) : (d.kmPrevus > 0 ? "(" + d.kmPrevus + ")" : "0");

        const pisteKm = document.createElement("div");
        pisteKm.className = "barre-piste";

        const prevKm = document.createElement("div");
        prevKm.className = "barre-prevue";
        prevKm.style.height = Math.round((d.kmPrevus / maxKm) * 100) + "%";

        const doneKm = document.createElement("div");
        doneKm.className = "barre-validee";
        doneKm.style.height = Math.round((d.kmFaits / maxKm) * 100) + "%";

        pisteKm.appendChild(prevKm);
        pisteKm.appendChild(doneKm);

        const dateKm = document.createElement("span");
        dateKm.className = "barre-date";
        dateKm.textContent = d.label;

        colKm.appendChild(valKm);
        colKm.appendChild(pisteKm);
        colKm.appendChild(dateKm);
        conteneurKm.appendChild(colKm);

        // Colonne Séances
        const colSeances = document.createElement("div");
        colSeances.className = "barre-colonne" + (d.cle === semaineActiveCle ? " actif" : "");
        colSeances.title = formaterPlageSemaine(d.cle) + " : " + d.faites + " / " + d.total + " séances";
        colSeances.addEventListener("click", function () {
            chargerSemaine(d.cle);
            ouvrirVue("calendrier");
        });

        const valS = document.createElement("span");
        valS.className = "barre-valeur";
        valS.textContent = d.total > 0 ? d.faites + "/" + d.total : "0";

        const pisteS = document.createElement("div");
        pisteS.className = "barre-piste";

        const prevS = document.createElement("div");
        prevS.className = "barre-prevue vert";
        prevS.style.height = Math.round((d.total / maxSeances) * 100) + "%";

        const doneS = document.createElement("div");
        doneS.className = "barre-validee vert";
        doneS.style.height = Math.round((d.faites / maxSeances) * 100) + "%";

        pisteS.appendChild(prevS);
        pisteS.appendChild(doneS);

        const dateS = document.createElement("span");
        dateS.className = "barre-date";
        dateS.textContent = d.label;

        colSeances.appendChild(valS);
        colSeances.appendChild(pisteS);
        colSeances.appendChild(dateS);
        conteneurSeances.appendChild(colSeances);
    });
}

document.getElementById("btn-semaine-prec").addEventListener("click", function () {
    chargerSemaine(decalerSemaine(semaineActiveCle, -1));
});

document.getElementById("btn-semaine-suiv").addEventListener("click", function () {
    chargerSemaine(decalerSemaine(semaineActiveCle, 1));
});

document.getElementById("btn-semaine-actuelle").addEventListener("click", function () {
    chargerSemaine(semaineCouranteCle);
});

document.getElementById("btn-copier-prec").addEventListener("click", copierSemainePrecedente);

mettreAJourEnteteSemaine();
afficherGraphiques();
// --- Module 4 : Chrono & Minuteur avec bip sonore ---
(function () {
    const ecran = document.getElementById("timer-ecran");
    const statut = document.getElementById("timer-statut");
    const affichage = document.getElementById("timer-affichage");
    const barreFond = document.getElementById("timer-barre-fond");
    const barreRemplie = document.getElementById("timer-barre-remplie");
    const btnStart = document.getElementById("btn-timer-start");
    const btnTour = document.getElementById("btn-timer-tour");
    const btnReset = document.getElementById("btn-timer-reset");
    const btnSon = document.getElementById("btn-timer-son");

    const inputRecupMin = document.getElementById("recup-min");
    const inputRecupSec = document.getElementById("recup-sec");
    const inputIntEffort = document.getElementById("int-effort");
    const inputIntRecup = document.getElementById("int-recup");
    const inputIntTours = document.getElementById("int-tours");
    const listeTours = document.getElementById("liste-tours");

    if (!ecran) return;

    let modeActif = "recup";
    let enCours = false;
    let intervalId = null;
    let sonActive = true;
    let audioCtx = null;

    // État Récup
    let recupTotalMs = 90000;
    let recupRestantMs = 90000;
    let recupFinTs = 0;

    // État Intervalles
    let intPhase = "pret";
    let intTourActuel = 1;
    let intNbTours = 6;
    let intEffortMs = 45000;
    let intRecupMs = 15000;
    let intPhaseTotalMs = 5000;
    let intRestantMs = 5000;
    let intFinTs = 0;

    // État Chrono
    let chronoEcouleMs = 0;
    let chronoDebutTs = 0;
    let dernierTourMs = 0;
    let toursEnregistres = [];

    let dernierBipSec = -1;

    function jouerBip(frequence, dureeMs) {
        if (!sonActive) return;
        const AudioClass = window.AudioContext || window["webkitAudioContext"];
        if (!AudioClass) return;

        if (!audioCtx) {
            audioCtx = new AudioClass();
        }
        if (audioCtx.state === "suspended") {
            audioCtx.resume();
        }

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = frequence;

        gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dureeMs / 1000);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + dureeMs / 1000);
    }

    function jouerBipFin() {
        jouerBip(880, 140);
        setTimeout(function () {
            jouerBip(1046, 160);
        }, 180);
        setTimeout(function () {
            jouerBip(1318, 280);
        }, 380);
    }

    function formaterMinSec(ms) {
        const totalSec = Math.max(0, Math.ceil(ms / 1000));
        const min = Math.floor(totalSec / 60);
        const sec = totalSec % 60;
        return String(min).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
    }

    function formaterChrono(ms) {
        const totalDixiemes = Math.floor(Math.max(0, ms) / 100);
        const dixiemes = totalDixiemes % 10;
        const totalSec = Math.floor(totalDixiemes / 10);
        const min = Math.floor(totalSec / 60);
        const sec = totalSec % 60;
        return String(min).padStart(2, "0") + ":" + String(sec).padStart(2, "0") + "." + String(dixiemes);
    }

    function definirEtatVisuel(classeEtat, texteStatut) {
        ecran.classList.remove("etat-prep", "etat-effort", "etat-recup", "etat-fini");
        if (classeEtat) {
            ecran.classList.add(classeEtat);
        }
        statut.textContent = texteStatut;
    }

    function arreterBoucle() {
        if (intervalId !== null) {
            clearInterval(intervalId);
            intervalId = null;
        }
        enCours = false;
    }

    function lireConfigRecup() {
        const min = Math.max(0, Number(inputRecupMin.value) || 0);
        const sec = Math.max(0, Math.min(59, Number(inputRecupSec.value) || 0));
        const total = (min * 60 + sec) * 1000;
        recupTotalMs = total > 0 ? total : 60000;
        recupRestantMs = recupTotalMs;
    }

    function lireConfigIntervalles() {
        intEffortMs = Math.max(5, Number(inputIntEffort.value) || 45) * 1000;
        intRecupMs = Math.max(0, Number(inputIntRecup.value) || 0) * 1000;
        intNbTours = Math.max(1, Number(inputIntTours.value) || 6);
    }

    function afficherTours() {
        listeTours.innerHTML = "";
        if (toursEnregistres.length === 0) {
            listeTours.innerHTML = "<p class=\"note-gen\">Lance le chrono et clique sur « Tour » pour enregistrer tes temps intermédiaires.</p>";
            return;
        }

        toursEnregistres.slice().reverse().forEach(function (t) {
            const ligne = document.createElement("div");
            ligne.className = "tour-ligne";
            ligne.innerHTML =
                "<span class=\"tour-num\">Tour #" + t.num + "</span>" +
                "<span class=\"tour-split\">+" + formaterChrono(t.tourMs) + "</span>" +
                "<span class=\"tour-total\">Total " + formaterChrono(t.totalMs) + "</span>";
            listeTours.appendChild(ligne);
        });
    }

    function reinitialiserTimer() {
        arreterBoucle();
        dernierBipSec = -1;
        btnStart.textContent = "Démarrer";

        if (modeActif === "recup") {
            lireConfigRecup();
            affichage.textContent = formaterMinSec(recupRestantMs);
            barreFond.classList.remove("cache");
            barreRemplie.style.width = "100%";
            btnTour.classList.add("cache");
            definirEtatVisuel("", "PRÊT");
        } else if (modeActif === "intervalles") {
            lireConfigIntervalles();
            intPhase = "pret";
            intTourActuel = 1;
            intPhaseTotalMs = intEffortMs;
            intRestantMs = intEffortMs;
            affichage.textContent = formaterMinSec(intEffortMs);
            barreFond.classList.remove("cache");
            barreRemplie.style.width = "100%";
            btnTour.classList.add("cache");
            definirEtatVisuel("", "PRÊT • " + intNbTours + " TOURS");
        } else {
            chronoEcouleMs = 0;
            dernierTourMs = 0;
            toursEnregistres = [];
            affichage.textContent = "00:00.0";
            barreFond.classList.add("cache");
            btnTour.classList.remove("cache");
            definirEtatVisuel("", "CHRONOMÈTRE");
            afficherTours();
        }
    }

    function verifierBipDecompte(restantMs) {
        const sec = Math.ceil(restantMs / 1000);
        if (sec !== dernierBipSec) {
            if (sec >= 1 && sec <= 3) {
                jouerBip(620, 110);
            }
            dernierBipSec = sec;
        }
    }

    function lancerPhaseIntervalle(nouvellePhase) {
        intPhase = nouvellePhase;
        dernierBipSec = -1;

        if (nouvellePhase === "prep") {
            intPhaseTotalMs = 5000;
            intRestantMs = 5000;
            definirEtatVisuel("etat-prep", "PRÉPARATION");
            jouerBip(520, 120);
        } else if (nouvellePhase === "effort") {
            intPhaseTotalMs = intEffortMs;
            intRestantMs = intEffortMs;
            definirEtatVisuel("etat-effort", "EFFORT • TOUR " + intTourActuel + " / " + intNbTours);
            jouerBip(980, 220);
        } else if (nouvellePhase === "recup") {
            intPhaseTotalMs = intRecupMs;
            intRestantMs = intRecupMs;
            definirEtatVisuel("etat-recup", "RÉCUP • TOUR " + intTourActuel + " / " + intNbTours);
            jouerBip(580, 220);
        } else {
            arreterBoucle();
            affichage.textContent = "00:00";
            barreRemplie.style.width = "0%";
            btnStart.textContent = "Recommencer";
            definirEtatVisuel("etat-fini", "SÉANCE TERMINÉE !");
            jouerBipFin();
            return;
        }

        intFinTs = Date.now() + intRestantMs;
    }

    function tick() {
        const maintenant = Date.now();

        if (modeActif === "recup") {
            const restant = Math.max(0, recupFinTs - maintenant);
            recupRestantMs = restant;
            affichage.textContent = formaterMinSec(restant);
            barreRemplie.style.width = Math.round((restant / recupTotalMs) * 100) + "%";

            if (restant <= 0) {
                arreterBoucle();
                btnStart.textContent = "Recommencer";
                definirEtatVisuel("etat-fini", "TERMINÉ !");
                jouerBipFin();
            } else {
                verifierBipDecompte(restant);
            }
        } else if (modeActif === "intervalles") {
            const restant = Math.max(0, intFinTs - maintenant);
            intRestantMs = restant;
            affichage.textContent = formaterMinSec(restant);
            barreRemplie.style.width = Math.round((restant / intPhaseTotalMs) * 100) + "%";

            if (restant <= 0) {
                if (intPhase === "prep") {
                    lancerPhaseIntervalle("effort");
                } else if (intPhase === "effort") {
                    if (intTourActuel >= intNbTours) {
                        lancerPhaseIntervalle("fini");
                    } else if (intRecupMs > 0) {
                        lancerPhaseIntervalle("recup");
                    } else {
                        intTourActuel += 1;
                        lancerPhaseIntervalle("effort");
                    }
                } else if (intPhase === "recup") {
                    intTourActuel += 1;
                    lancerPhaseIntervalle("effort");
                }
            } else {
                verifierBipDecompte(restant);
            }
        } else {
            const total = chronoEcouleMs + (maintenant - chronoDebutTs);
            affichage.textContent = formaterChrono(total);
        }
    }

    function demarrerOuPause() {
        if (enCours) {
            if (modeActif === "chrono") {
                chronoEcouleMs += Date.now() - chronoDebutTs;
            } else if (modeActif === "recup") {
                recupRestantMs = Math.max(0, recupFinTs - Date.now());
            } else if (modeActif === "intervalles") {
                intRestantMs = Math.max(0, intFinTs - Date.now());
            }
            arreterBoucle();
            btnStart.textContent = "Reprendre";
            statut.textContent = "EN PAUSE";
            return;
        }

        enCours = true;
        btnStart.textContent = "Pause";

        if (modeActif === "recup") {
            if (recupRestantMs <= 0) {
                lireConfigRecup();
                dernierBipSec = -1;
            }
            recupFinTs = Date.now() + recupRestantMs;
            definirEtatVisuel("etat-recup", "RÉCUPÉRATION");
            jouerBip(740, 110);
        } else if (modeActif === "intervalles") {
            if (intPhase === "pret" || intPhase === "fini") {
                lireConfigIntervalles();
                intTourActuel = 1;
                lancerPhaseIntervalle("prep");
            } else {
                intFinTs = Date.now() + intRestantMs;
                if (intPhase === "prep") definirEtatVisuel("etat-prep", "PRÉPARATION");
                if (intPhase === "effort") definirEtatVisuel("etat-effort", "EFFORT • TOUR " + intTourActuel + " / " + intNbTours);
                if (intPhase === "recup") definirEtatVisuel("etat-recup", "RÉCUP • TOUR " + intTourActuel + " / " + intNbTours);
            }
        } else {
            chronoDebutTs = Date.now();
            definirEtatVisuel("etat-effort", "EN COURS");
        }

        intervalId = setInterval(tick, 100);
    }

    // Changement de mode
    document.querySelectorAll(".timer-mode-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
            modeActif = btn.dataset.mode;

            document.querySelectorAll(".timer-mode-btn").forEach(function (b) {
                b.classList.toggle("active", b === btn);
            });

            document.getElementById("panel-recup").classList.toggle("cache", modeActif !== "recup");
            document.getElementById("panel-intervalles").classList.toggle("cache", modeActif !== "intervalles");
            document.getElementById("panel-chrono").classList.toggle("cache", modeActif !== "chrono");

            reinitialiserTimer();
        });
    });

    // Presets Récup
    document.querySelectorAll(".btn-preset-recup").forEach(function (btn) {
        btn.addEventListener("click", function () {
            const totalSec = Number(btn.dataset.sec) || 60;
            inputRecupMin.value = String(Math.floor(totalSec / 60));
            inputRecupSec.value = String(totalSec % 60);
            reinitialiserTimer();
        });
    });

    // Presets Intervalles
    document.querySelectorAll(".btn-preset-int").forEach(function (btn) {
        btn.addEventListener("click", function () {
            inputIntEffort.value = btn.dataset.effort;
            inputIntRecup.value = btn.dataset.recup;
            inputIntTours.value = btn.dataset.tours;
            reinitialiserTimer();
        });
    });

    [inputRecupMin, inputRecupSec, inputIntEffort, inputIntRecup, inputIntTours].forEach(function (champ) {
        champ.addEventListener("change", function () {
            if (!enCours) {
                reinitialiserTimer();
            }
        });
    });

    btnStart.addEventListener("click", demarrerOuPause);
    btnReset.addEventListener("click", reinitialiserTimer);

    btnTour.addEventListener("click", function () {
        if (modeActif !== "chrono") return;
        const total = enCours ? chronoEcouleMs + (Date.now() - chronoDebutTs) : chronoEcouleMs;
        if (total <= 0) return;

        toursEnregistres.push({
            num: toursEnregistres.length + 1,
            tourMs: total - dernierTourMs,
            totalMs: total
        });
        dernierTourMs = total;
        afficherTours();
    });

    btnSon.addEventListener("click", function () {
        sonActive = !sonActive;
        btnSon.textContent = sonActive ? "Son : Activé" : "Son : Coupé";
        if (sonActive) {
            jouerBip(780, 100);
        }
    });

    reinitialiserTimer();
})();
// Enregistrement du Service Worker (PWA hors-ligne)
if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {
            // Ignoré en ouverture directe sans serveur
        });
    });
}
// --- Module 6 : Coach SportPlan (Bilan auto + Chat IA connecté au calendrier) ---
(function () {
    const vueCoach = document.getElementById("vue-coach");
    if (!vueCoach) return;

    const statutIaEl = document.getElementById("coach-statut-ia");
    const blocConfig = document.getElementById("coach-config");
    const inputCleIa = document.getElementById("coach-api-key");
    const selectModele = document.getElementById("coach-modele");
    const msgCleIa = document.getElementById("msg-cle-ia");

    const bilanVolumeEl = document.getElementById("bilan-volume");
    const bilanEvolutionEl = document.getElementById("bilan-evolution");
    const bilanRpeEl = document.getElementById("bilan-rpe");
    const bilanEquilibreEl = document.getElementById("bilan-equilibre");
    const suggestionEl = document.getElementById("coach-suggestion");
    const alertesEl = document.getElementById("coach-alertes");

    const messagesEl = document.getElementById("coach-messages");
    const formChat = document.getElementById("form-coach-chat");
    const inputChat = document.getElementById("coach-input");
    const btnEnvoyer = document.getElementById("btn-coach-envoyer");

    const CLE_STORAGE_KEY = "sportplan_gemini_key";
    const MODELE_STORAGE_KEY = "sportplan_gemini_modele";
    const CHAT_STORAGE_KEY = "sportplan_coach_chat";

    let historiqueChat = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY)) || [];
    let envoiEnCours = false;

    function lireCleApi() {
        return (localStorage.getItem(CLE_STORAGE_KEY) || "").trim();
    }

    function lireModeleApi() {
        return localStorage.getItem(MODELE_STORAGE_KEY) || "gemini-2.5-flash";
    }

    function mettreAJourStatutIa() {
        const cle = lireCleApi();
        if (cle) {
            statutIaEl.textContent = "Coach IA connecté (Gemini)";
            statutIaEl.classList.add("ia-active");
        } else {
            statutIaEl.textContent = "Mode local (hors-ligne) • Ajoute une clé IA pour le chat complet";
            statutIaEl.classList.remove("ia-active");
        }
        inputCleIa.value = cle;
        selectModele.value = lireModeleApi();
    }

    function analyserSemaine(liste) {
        let kmFaits = 0;
        let kmPrevus = 0;
        let nbCourse = 0;
        let nbRenfo = 0;
        let faites = 0;
        let sommeRpe = 0;
        let nbRpe = 0;

        liste.forEach(function (s) {
            if (s.terminee) faites += 1;
            if (s.type === "course") {
                nbCourse += 1;
                const d = Number(s.distance) || 0;
                kmPrevus += d;
                if (s.terminee) kmFaits += d;
            } else {
                nbRenfo += 1;
            }
            const rpe = Number(s.rpe) || 0;
            if (rpe > 0) {
                sommeRpe += rpe;
                nbRpe += 1;
            }
        });

        return {
            kmFaits: arrondir(kmFaits),
            kmPrevus: arrondir(kmPrevus),
            nbCourse: nbCourse,
            nbRenfo: nbRenfo,
            faites: faites,
            total: liste.length,
            rpeMoyen: nbRpe > 0 ? arrondir(sommeRpe / nbRpe) : 0
        };
    }

    function obtenirNomJourAujourdhui() {
        const idxJs = new Date().getDay();
        const idxFr = idxJs === 0 ? 6 : idxJs - 1;
        return jours[idxFr];
    }

    function genererBilanLocal() {
        const statsActuelles = analyserSemaine(seances);
        const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
        const vma = lireVmaSauvegardee();

        let sommeKm4 = 0;
        let semainesAvecKm = 0;
        for (let i = -4; i <= -1; i++) {
            const cle = decalerSemaine(semaineActiveCle, i);
            const st = analyserSemaine(semaines[cle] || []);
            if (st.kmFaits > 0) {
                sommeKm4 += st.kmFaits;
                semainesAvecKm += 1;
            }
        }
        const moyKm4 = semainesAvecKm > 0 ? arrondir(sommeKm4 / semainesAvecKm) : 0;

        bilanVolumeEl.textContent = statsActuelles.kmFaits + " / " + statsActuelles.kmPrevus + " km";
        bilanRpeEl.textContent = statsActuelles.rpeMoyen > 0 ? statsActuelles.rpeMoyen + " / 10" : "Non noté";
        bilanEquilibreEl.textContent = statsActuelles.nbCourse + " / " + statsActuelles.nbRenfo;

        let evolutionPct = null;
        if (moyKm4 > 0) {
            const refActuelle = statsActuelles.kmFaits > 0 ? statsActuelles.kmFaits : statsActuelles.kmPrevus;
            evolutionPct = Math.round(((refActuelle - moyKm4) / moyKm4) * 100);
            bilanEvolutionEl.textContent = (evolutionPct >= 0 ? "+" : "") + evolutionPct + "%";
        } else {
            bilanEvolutionEl.textContent = "Référence en cours";
        }

        const jourAuj = obtenirNomJourAujourdhui();
        const seancesAuj = seances.filter(function (s) {
            return s.jour === jourAuj;
        });

        if (seancesAuj.length === 0) {
            suggestionEl.innerHTML = "<strong>Conseil du jour (" + jourAuj + ") :</strong> Journée de repos planifiée. Profite-en pour récupérer, bien t'hydrater ou faire 15 min de mobilité/gainage léger.";
        } else {
            const noms = seancesAuj.map(function (s) {
                return s.titre + (s.distance > 0 ? " (" + s.distance + " km)" : "");
            }).join(" + ");
            const allureEf = vma > 0 ? " Garde tes footings cool autour de " + vitesseVersAllure(vma * 0.68) + "." : "";
            const noteFatigue = statsActuelles.rpeMoyen >= 7.5
                ? " Attention : RPE moyen élevé cette semaine, lève le pied si les jambes tirent."
                : "";
            suggestionEl.innerHTML = "<strong>Programme du jour (" + jourAuj + ") :</strong> " + noms + "." + allureEf + noteFatigue;
        }

        const alertes = [];
        if (evolutionPct !== null && evolutionPct > 20) {
            alertes.push({ niveau: "danger", titre: "Pic de volume (+" + evolutionPct + "%)", texte: "Montée rapide par rapport à ta moyenne (" + moyKm4 + " km/sem). Reste idéalement sous +15% pour limiter le risque de blessure." });
        } else if (evolutionPct !== null && evolutionPct > 10) {
            alertes.push({ niveau: "warn", titre: "Semaine en hausse (+" + evolutionPct + "%)", texte: "Belle montée en charge par rapport à ta moyenne (" + moyKm4 + " km/sem). Surveille tes sensations." });
        } else if (statsActuelles.kmFaits > 0) {
            alertes.push({ niveau: "ok", titre: "Progression maîtrisée", texte: "Ton volume course (" + statsActuelles.kmFaits + " km validés) reste cohérent." });
        }

        if (statsActuelles.rpeMoyen >= 8) {
            alertes.push({ niveau: "danger", titre: "Fatigue élevée (RPE " + statsActuelles.rpeMoyen + "/10)", texte: "Transforme ta prochaine séance intense en footing souple ou prends un jour de repos." });
        } else if (statsActuelles.rpeMoyen >= 6.5) {
            alertes.push({ niveau: "warn", titre: "Charge soutenue (RPE " + statsActuelles.rpeMoyen + "/10)", texte: "Soigne le sommeil et les footings lents pour bien assimiler." });
        } else if (statsActuelles.rpeMoyen === 0 && statsActuelles.faites > 0) {
            alertes.push({ niveau: "warn", titre: "RPE non renseigné", texte: "Note ton RPE dans tes séances terminées pour activer le suivi de fatigue." });
        }

        if (statsActuelles.nbCourse >= 3 && statsActuelles.nbRenfo === 0) {
            alertes.push({ niveau: "warn", titre: "Renforcement absent", texte: "Ajoute 1 à 2 séances de renfo/gainage pour protéger tes articulations." });
        } else if (statsActuelles.nbCourse > 0 && statsActuelles.nbRenfo > 0) {
            alertes.push({ niveau: "ok", titre: "Bon équilibre hybride", texte: statsActuelles.nbCourse + " séances course + " + statsActuelles.nbRenfo + " séances renfo cette semaine." });
        }

        const objectifKm = Number(profil.volume) || 0;
        if (objectifKm > 0 && statsActuelles.kmPrevus < objectifKm * 0.75) {
            alertes.push({ niveau: "warn", titre: "Sous ton volume cible", texte: "Tu as planifié " + statsActuelles.kmPrevus + " km pour un objectif profil de " + objectifKm + " km/sem." });
        }

        if (vma <= 0) {
            alertes.push({ niveau: "warn", titre: "VMA non configurée", texte: "Ajoute un chrono dans Profil pour débloquer tes allures précises." });
        }

        alertesEl.innerHTML = "";
        alertes.forEach(function (a) {
            const div = document.createElement("div");
            div.className = "coach-alerte " + a.niveau;
            div.innerHTML = "<strong>" + a.titre + " :</strong> " + a.texte;
            alertesEl.appendChild(div);
        });
    }

    function construireContexteSportPlan() {
        const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
        const obj = JSON.parse(localStorage.getItem("sportplan_objectif")) || null;
        const vma = lireVmaSauvegardee();
        const stats = analyserSemaine(seances);

        const lignes = [];
        lignes.push("Tu es le coach sportif intégré à l'application SportPlan. Réponds en français, de façon claire, concrète, bienveillante et structurée. Appuie-toi sur les données réelles ci-dessous.");
        lignes.push("IMPORTANT : Dès que tu proposes ou adaptes une séance concrète à faire, ajoute à la toute fin de ta réponse un bloc JSON strict entouré de [SEANCE] et [/SEANCE] (sans bloc markdown) au format exact :");
        lignes.push('[SEANCE]{"jour":"Lundi","titre":"Titre court","details":"45 min • Allure EF","type":"course","distance":8,"contenu":"Échauffement + corps de séance + retour au calme"}[/SEANCE]');
        lignes.push('Valeurs valides pour "jour" : Lundi, Mardi, Mercredi, Jeudi, Vendredi, Samedi, Dimanche. Valeurs valides pour "type" : "course" ou "renfo" (distance = 0 pour renfo).');
        lignes.push("");
        lignes.push("=== PROFIL ===");
        lignes.push("Prénom : " + (profil.nom || "Non précisé"));
        lignes.push("Objectif : " + (profil.objectif || "Non précisé"));
        lignes.push("Volume cible : " + (profil.volume ? profil.volume + " km/semaine" : "Non précisé"));
        lignes.push("Matériel renfo : " + (profil.materiel || "Poids du corps"));
        lignes.push("Aujourd'hui : " + obtenirNomJourAujourdhui() + " (" + formaterDateISO(new Date()) + ")");

        if (obj && obj.date) {
            lignes.push("Course objectif : " + (obj.nom || obj.distance) + " le " + obj.date + (obj.allureCible ? " (allure cible " + obj.allureCible + " /km)" : ""));
        }

        if (vma > 0) {
            lignes.push("");
            lignes.push("=== VMA & ZONES ===");
            lignes.push("VMA : " + vma + " km/h");
            lignes.push("Z1 EF : " + vitesseVersAllure(vma * 0.72) + " à " + vitesseVersAllure(vma * 0.65));
            lignes.push("Z2 Marathon : " + vitesseVersAllure(vma * 0.80) + " à " + vitesseVersAllure(vma * 0.75));
            lignes.push("Z3 Semi/Seuil : " + vitesseVersAllure(vma * 0.85) + " à " + vitesseVersAllure(vma * 0.80));
            lignes.push("Z4 10 km : " + vitesseVersAllure(vma * 0.90) + " à " + vitesseVersAllure(vma * 0.85));
            lignes.push("Z5 VMA : " + vitesseVersAllure(vma * 1.05) + " à " + vitesseVersAllure(vma * 0.95));
        }

        lignes.push("");
        lignes.push("=== SEMAINE AFFICHÉE (" + formaterPlageSemaine(semaineActiveCle) + ") ===");
        lignes.push("Résumé : " + stats.faites + "/" + stats.total + " séances validées, " + stats.kmFaits + "/" + stats.kmPrevus + " km, RPE moyen : " + (stats.rpeMoyen || "non noté"));

        seances.forEach(function (s) {
            const allure = s.type === "course" ? calculerAllure(s.distance, s.dureeMin, s.dureeSec) : "";
            let desc = "- " + s.jour + " | " + s.titre + " (" + s.type + ") | " + s.details;
            if (s.distance > 0) desc += " | " + s.distance + " km";
            if (allure) desc += " | Allure réelle : " + allure;
            if (s.rpe > 0) desc += " | RPE : " + s.rpe + "/10";
            desc += s.terminee ? " | [TERMINÉE]" : " | [À FAIRE]";
            if (s.notes) desc += " | Notes : " + s.notes;
            lignes.push(desc);
        });

        return lignes.join("\n");
    }

    function extraireSeancesDuTexte(texte) {
        const propositions = [];
        const textePropre = String(texte).replace(/\[SEANCE\]([\s\S]*?)\[\/SEANCE\]/g, function (_, blocJson) {
            try {
                const obj = JSON.parse(blocJson.trim());
                if (obj && obj.titre) {
                    propositions.push({
                        jour: jours.indexOf(obj.jour) !== -1 ? obj.jour : obtenirNomJourAujourdhui(),
                        titre: String(obj.titre),
                        details: String(obj.details || "Séance Coach IA"),
                        type: obj.type === "renfo" ? "renfo" : "course",
                        distance: obj.type === "renfo" ? 0 : (Number(obj.distance) || 0),
                        contenu: String(obj.contenu || "")
                    });
                }
            } catch (e) {
                // Ignore un bloc JSON mal formé
            }
            return "";
        }).trim();

        return { textePropre: textePropre, propositions: propositions };
    }

    function creerCartePropositionSeance(prop) {
        const carte = document.createElement("div");
        carte.className = "coach-seance-carte " + prop.type;

        const top = document.createElement("div");
        top.className = "coach-seance-top";

        const titre = document.createElement("strong");
        titre.textContent = prop.titre;

        const tag = document.createElement("span");
        tag.className = "coach-seance-tag";
        tag.textContent = prop.type === "renfo" ? "Renforcement" : ("Course" + (prop.distance > 0 ? " • " + prop.distance + " km" : ""));

        top.appendChild(titre);
        top.appendChild(tag);

        const details = document.createElement("div");
        details.className = "coach-seance-details";
        details.textContent = prop.details + (prop.contenu ? " — " + prop.contenu : "");

        const actions = document.createElement("div");
        actions.className = "coach-seance-actions";

        const selectJour = document.createElement("select");
        jours.forEach(function (j) {
            const opt = document.createElement("option");
            opt.value = j;
            opt.textContent = j;
            if (j === prop.jour) opt.selected = true;
            selectJour.appendChild(opt);
        });

        const btnAjout = document.createElement("button");
        btnAjout.type = "button";
        btnAjout.className = "btn-principal";
        btnAjout.textContent = "+ Ajouter au calendrier";
        btnAjout.addEventListener("click", function () {
            seances.push({
                id: Date.now(),
                jour: selectJour.value,
                titre: prop.titre,
                details: prop.details,
                type: prop.type,
                distance: prop.distance,
                contenu: prop.contenu,
                dureeMin: 0,
                dureeSec: 0,
                rpe: 0,
                notes: "Créée par le Coach SportPlan",
                terminee: false
            });
            sauvegarderSeances();
            afficherCalendrier();
            genererBilanLocal();

            btnAjout.textContent = "✓ Ajoutée le " + selectJour.value;
            btnAjout.disabled = true;
        });

        actions.appendChild(selectJour);
        actions.appendChild(btnAjout);

        carte.appendChild(top);
        carte.appendChild(details);
        carte.appendChild(actions);
        return carte;
    }

    function formaterTexteBulle(texte) {
        let safe = String(texte)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        safe = safe.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
        safe = safe.replace(/\n/g, "<br>");
        return safe;
    }

    function afficherChat() {
        messagesEl.innerHTML = "";

        if (historiqueChat.length === 0) {
            const accueil = document.createElement("div");
            accueil.className = "coach-bulle ia";
            accueil.innerHTML = "Salut ! Je lis ton profil, ta VMA, ton objectif et ton calendrier. Demande-moi d'analyser ta semaine ou de créer une séance : tu pourras l'ajouter au calendrier en 1 clic.";
            messagesEl.appendChild(accueil);
            return;
        }

        historiqueChat.forEach(function (m) {
            const bulle = document.createElement("div");
            bulle.className = "coach-bulle " + (m.role === "user" ? "user" : "ia");

            if (m.role === "user") {
                bulle.innerHTML = formaterTexteBulle(m.texte);
            } else {
                const extrait = extraireSeancesDuTexte(m.texte);
                const texteDiv = document.createElement("div");
                texteDiv.innerHTML = formaterTexteBulle(extrait.textePropre);
                bulle.appendChild(texteDiv);

                extrait.propositions.forEach(function (prop) {
                    bulle.appendChild(creerCartePropositionSeance(prop));
                });
            }

            messagesEl.appendChild(bulle);
        });

        messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function sauvegarderChat() {
        historiqueChat = historiqueChat.slice(-24);
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(historiqueChat));
    }

    function genererReponseLocaleSecours(question) {
        const stats = analyserSemaine(seances);
        const vma = lireVmaSauvegardee();
        const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
        const q = question.toLowerCase();

        if (q.indexOf("jambes") !== -1 || q.indexOf("fatigu") !== -1 || q.indexOf("lourd") !== -1) {
            const ef = vma > 0 ? vitesseVersAllure(vma * 0.65) : "très souple";
            return "**Mode local** — Si tes jambes sont lourdes, bascule sur une séance courte de récupération active (" + ef + ") :\n[SEANCE]{\"jour\":\"" + obtenirNomJourAujourdhui() + "\",\"titre\":\"Footing récupération\",\"details\":\"35 min • Très souple (" + ef + ")\",\"type\":\"course\",\"distance\":6,\"contenu\":\"Course très facile sans forcer + 5 min mobilité\"}[/SEANCE]";
        }

        if (q.indexOf("renfo") !== -1) {
            const mat = profil.materiel || "Poids du corps";
            return "**Mode local** — Séance renfo 45 min adaptée à ton matériel (**" + mat + "**) :\n[SEANCE]{\"jour\":\"" + obtenirNomJourAujourdhui() + "\",\"titre\":\"Renfo Full Body Coach\",\"details\":\"45 min • " + mat + "\",\"type\":\"renfo\",\"distance\":0,\"contenu\":\"6 min échauffement + 4 tours (45s/20s) : squats, pompes, fentes, gainage face & côté, pont fessier\"}[/SEANCE]";
        }

        return "**Mode local** — Bilan rapide : **" + stats.faites + "/" + stats.total + " séances** validées (" + stats.kmFaits + "/" + stats.kmPrevus + " km), RPE moyen **" + (stats.rpeMoyen || "-") + "/10**, VMA **" + (vma > 0 ? vma + " km/h" : "non réglée") + "**. Ajoute une clé dans **⚙ Clé IA** pour débloquer le chat Gemini complet.";
    }

    async function appelerGemini(question) {
        const modele = lireModeleApi();
        const recents = historiqueChat.slice(-10).map(function (m) {
            return {
                role: m.role === "user" ? "user" : "model",
                parts: [{ text: m.texte }]
            };
        });

        const corps = {
            systemInstruction: { parts: [{ text: construireContexteSportPlan() }] },
            contents: recents,
            generationConfig: { temperature: 0.7, maxOutputTokens: 1000 }
        };

        const estLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.protocol === "file:";
        const cle = lireCleApi();

        // En ligne (Netlify) : passe par la fonction serveur sécurisée
        if (!estLocal && !cle) {
            const repServeur = await fetch("/.netlify/functions/coach", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    model: modele,
                    systemInstruction: corps.systemInstruction,
                    contents: corps.contents
                })
            });
            const dataServeur = await repServeur.json();
            if (!repServeur.ok) {
                throw new Error(dataServeur.error || "Erreur serveur IA (" + repServeur.status + ")");
            }
            return dataServeur.reply;
        }

        // En local (PhpStorm) ou avec clé personnelle
        if (!cle) {
            return genererReponseLocaleSecours(question);
        }

        const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modele) + ":generateContent?key=" + encodeURIComponent(cle);
        const reponse = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(corps)
        });

        const data = await reponse.json();
        if (!reponse.ok) {
            const detail = data && data.error && data.error.message ? data.error.message : "Erreur API (" + reponse.status + ")";
            throw new Error(detail);
        }

        const candidat = data.candidates && data.candidates[0];
        const parts = candidat && candidat.content && candidat.content.parts;
        if (!parts || parts.length === 0) {
            throw new Error("Réponse vide du modèle.");
        }

        return parts.map(function (p) { return p.text || ""; }).join("").trim();
    }

    async function envoyerMessage(texte) {
        const question = texte.trim();
        if (!question || envoiEnCours) return;

        envoiEnCours = true;
        btnEnvoyer.disabled = true;
        inputChat.value = "";

        historiqueChat.push({ role: "user", texte: question });
        sauvegarderChat();
        afficherChat();

        const bulleAttente = document.createElement("div");
        bulleAttente.className = "coach-bulle ia chargement";
        bulleAttente.textContent = "Le coach analyse tes données...";
        messagesEl.appendChild(bulleAttente);
        messagesEl.scrollTop = messagesEl.scrollHeight;

        try {
            const reponseIa = await appelerGemini(question);
            historiqueChat.push({ role: "model", texte: reponseIa });
        } catch (err) {
            historiqueChat.push({
                role: "model",
                texte: "Impossible de joindre l'IA (" + err.message + "). Vérifie ta clé dans **⚙ Clé IA**."
            });
        }

        sauvegarderChat();
        afficherChat();
        envoiEnCours = false;
        btnEnvoyer.disabled = false;
        inputChat.focus();
    }

    document.getElementById("btn-toggle-config-ia").addEventListener("click", function () {
        blocConfig.classList.toggle("cache");
    });

    document.getElementById("btn-sauver-cle-ia").addEventListener("click", function () {
        const cle = inputCleIa.value.trim();
        if (!cle) {
            msgCleIa.textContent = "Colle ta clé API Gemini avant d'enregistrer.";
            return;
        }
        localStorage.setItem(CLE_STORAGE_KEY, cle);
        localStorage.setItem(MODELE_STORAGE_KEY, selectModele.value);
        mettreAJourStatutIa();
        msgCleIa.textContent = "Clé enregistrée !";
        setTimeout(function () {
            msgCleIa.textContent = "";
            blocConfig.classList.add("cache");
        }, 1600);
    });

    document.getElementById("btn-suppr-cle-ia").addEventListener("click", function () {
        localStorage.removeItem(CLE_STORAGE_KEY);
        mettreAJourStatutIa();
        msgCleIa.textContent = "Clé supprimée.";
        setTimeout(function () { msgCleIa.textContent = ""; }, 2000);
    });

    document.getElementById("btn-refresh-bilan").addEventListener("click", genererBilanLocal);
    document.getElementById("btn-clear-chat").addEventListener("click", function () {
        historiqueChat = [];
        localStorage.removeItem(CHAT_STORAGE_KEY);
        afficherChat();
    });

    document.querySelectorAll(".coach-chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
            envoyerMessage(chip.dataset.prompt || chip.textContent);
        });
    });

    formChat.addEventListener("submit", function (event) {
        event.preventDefault();
        envoyerMessage(inputChat.value);
    });

    const btnOngletCoach = document.querySelector(".nav-btn[data-view='coach']");
    if (btnOngletCoach) {
        btnOngletCoach.addEventListener("click", genererBilanLocal);
    }

    mettreAJourStatutIa();
    genererBilanLocal();
    afficherChat();
})();

// --- Module 7 : Compte à rebours Objectif, Prédicteur, Splits & Export PNG ---
(function () {
    const banniereObj = document.getElementById("banniere-objectif");
    const inputObjNom = document.getElementById("obj-nom");
    const inputObjDate = document.getElementById("obj-date");
    const selectObjDist = document.getElementById("obj-distance");
    const inputObjAllure = document.getElementById("obj-allure-cible");
    const objJMoins = document.getElementById("objectif-j-moins");
    const objResume = document.getElementById("objectif-resume");
    const msgObjectif = document.getElementById("msg-objectif");

    const grillePredictions = document.getElementById("grille-predictions");
    const selectSplitsDist = document.getElementById("splits-distance");
    const inputSplitsAllure = document.getElementById("splits-allure");
    const tableauSplits = document.getElementById("tableau-splits");

    if (!banniereObj || !grillePredictions) return;

    const OBJ_KEY = "sportplan_objectif";

    function parserAllureEnSec(texte) {
        const propre = String(texte || "").trim().replace(",", ":");
        if (!propre) return 0;
        const parts = propre.split(":");
        if (parts.length !== 2) return 0;
        const min = Number(parts[0]);
        const sec = Number(parts[1]);
        if (isNaN(min) || isNaN(sec) || min < 2 || min > 15 || sec < 0 || sec >= 60) return 0;
        return min * 60 + sec;
    }

    function calculerJoursRestants(dateISO) {
        if (!dateISO) return null;
        const auj = new Date();
        const debutAuj = new Date(auj.getFullYear(), auj.getMonth(), auj.getDate(), 12, 0, 0);
        const cible = parserDateISO(dateISO);
        return Math.round((cible.getTime() - debutAuj.getTime()) / (1000 * 60 * 60 * 24));
    }

    function secParKmVersTexte(secParKm) {
        const arr = Math.round(secParKm);
        const m = Math.floor(arr / 60);
        const s = arr % 60;
        return m + ":" + (s < 10 ? "0" : "") + s + " /km";
    }

    function afficherObjectif() {
        const obj = JSON.parse(localStorage.getItem(OBJ_KEY));

        if (!obj || !obj.date) {
            banniereObj.classList.add("cache");
            objJMoins.textContent = "--";
            objResume.textContent = "Aucun objectif fixé";
            return;
        }

        const jRestants = calculerJoursRestants(obj.date);
        const cfg = configDistances[obj.distance] || { nom: obj.distance, distance: 10, facteur: 0.85 };
        const nomAffiche = obj.nom || cfg.nom;

        let badgeTxt = "Jour J !";
        let detailSem = "C'est aujourd'hui";
        if (jRestants > 0) {
            badgeTxt = "J-" + jRestants;
            const sem = Math.floor(jRestants / 7);
            detailSem = sem > 0 ? sem + " sem. et " + (jRestants % 7) + " j" : jRestants + " jours";
        } else if (jRestants < 0) {
            badgeTxt = "J+" + Math.abs(jRestants);
            detailSem = "Course passée";
        }

        objJMoins.textContent = badgeTxt;
        objResume.textContent = nomAffiche + " • " + detailSem;

        let infoTemps = "";
        const allurePersoSec = parserAllureEnSec(obj.allureCible);
        const vma = lireVmaSauvegardee();
        if (allurePersoSec > 0 && cfg.distance > 0) {
            const total = Math.round(allurePersoSec * cfg.distance);
            infoTemps = "Objectif : " + formaterTempsChrono(total) + " (" + secParKmVersTexte(allurePersoSec) + ")";
        } else if (vma > 0 && cfg.distance > 0) {
            const vitesse = vma * cfg.facteur;
            const total = Math.round((cfg.distance / vitesse) * 3600);
            infoTemps = "Estimation VMA : " + formaterTempsChrono(total) + " (" + vitesseVersAllure(vitesse) + ")";
        }

        banniereObj.classList.remove("cache");
        banniereObj.innerHTML =
            "<div class=\"banniere-obj-gauche\">" +
            "<span class=\"banniere-j-badge\">" + badgeTxt + "</span>" +
            "<div class=\"banniere-obj-texte\">" +
            "<strong>" + nomAffiche + " (" + cfg.nom + ")</strong>" +
            "<span>Le " + obj.date.split("-").reverse().join("/") + " • " + detailSem + "</span>" +
            "</div>" +
            "</div>" +
            (infoTemps ? "<div class=\"banniere-obj-droite\">" + infoTemps + "</div>" : "");
    }

    function afficherPredictions() {
        const vma = lireVmaSauvegardee();
        grillePredictions.innerHTML = "";

        if (vma <= 0) {
            grillePredictions.innerHTML = "<p class=\"note-gen\">Ajoute au moins un chrono dans le calculateur VMA au-dessus pour afficher tes temps potentiels.</p>";
            return;
        }

        ["5km", "10km", "15km", "semi", "marathon"].forEach(function (cle) {
            const cfg = configDistances[cle];
            const vitesse = vma * cfg.facteur;
            const totalSec = Math.round((cfg.distance / vitesse) * 3600);

            const carte = document.createElement("div");
            carte.className = "pred-carte";
            carte.innerHTML =
                "<span class=\"pred-dist\">" + cfg.nom + "</span>" +
                "<strong class=\"pred-temps\">" + formaterTempsChrono(totalSec) + "</strong>" +
                "<span class=\"pred-allure\">" + vitesseVersAllure(vitesse) + "</span>";
            grillePredictions.appendChild(carte);
        });
    }

    function afficherSplits() {
        const cle = selectSplitsDist.value;
        const cfg = configDistances[cle];
        if (!cfg) return;

        let secParKm = parserAllureEnSec(inputSplitsAllure.value);
        if (secParKm <= 0) {
            const vma = lireVmaSauvegardee();
            if (vma > 0) {
                secParKm = 3600 / (vma * cfg.facteur);
            }
        }

        tableauSplits.innerHTML = "";
        if (secParKm <= 0) {
            tableauSplits.innerHTML = "<p class=\"note-gen\">Renseigne ta VMA ou entre une allure (ex : 4:30) pour générer tes temps de passage.</p>";
            return;
        }

        let jalons;
        if (cle === "5km") jalons = [1, 2, 3, 4, 5];
        else if (cle === "10km") jalons = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
        else if (cle === "15km") jalons = [3, 5, 8, 10, 12, 15];
        else if (cle === "semi") jalons = [5, 10, 15, 20, 21.1];
        else jalons = [5, 10, 15, 20, 21.1, 25, 30, 35, 40, 42.195];

        jalons.forEach(function (km, idx) {
            const estArrivee = idx === jalons.length - 1;
            const totalSec = Math.round(km * secParKm);
            const cell = document.createElement("div");
            cell.className = "split-cell" + (estArrivee ? " arrivee" : "");
            const labelKm = estArrivee ? "Arrivée" : ("Km " + km);
            cell.innerHTML =
                "<span class=\"split-km\">" + labelKm + "</span>" +
                "<span class=\"split-temps\">" + formaterTempsChrono(totalSec) + "</span>";
            tableauSplits.appendChild(cell);
        });
    }

    function chargerObjectif() {
        const obj = JSON.parse(localStorage.getItem(OBJ_KEY));
        if (obj) {
            inputObjNom.value = obj.nom || "";
            inputObjDate.value = obj.date || "";
            selectObjDist.value = obj.distance || "10km";
            inputObjAllure.value = obj.allureCible || "";
            selectSplitsDist.value = obj.distance || "10km";
            if (obj.allureCible) inputSplitsAllure.value = obj.allureCible;
        }
        afficherObjectif();
        afficherPredictions();
        afficherSplits();
    }

    banniereObj.addEventListener("click", function () {
        ouvrirVue("profil");
    });

    document.getElementById("btn-sauver-objectif").addEventListener("click", function () {
        if (!inputObjDate.value) {
            msgObjectif.textContent = "Choisis une date de course.";
            return;
        }
        const obj = {
            nom: inputObjNom.value.trim(),
            date: inputObjDate.value,
            distance: selectObjDist.value,
            allureCible: inputObjAllure.value.trim()
        };
        localStorage.setItem(OBJ_KEY, JSON.stringify(obj));
        selectSplitsDist.value = obj.distance;
        inputSplitsAllure.value = obj.allureCible;
        afficherObjectif();
        afficherSplits();
        msgObjectif.textContent = "Objectif enregistré et affiché dans ton calendrier !";
        setTimeout(function () { msgObjectif.textContent = ""; }, 2500);
    });

    document.getElementById("btn-suppr-objectif").addEventListener("click", function () {
        localStorage.removeItem(OBJ_KEY);
        inputObjNom.value = "";
        inputObjDate.value = "";
        inputObjAllure.value = "";
        afficherObjectif();
    });

    document.getElementById("btn-calculer-splits").addEventListener("click", afficherSplits);
    selectSplitsDist.addEventListener("change", afficherSplits);

    const btnAjoutChrono = document.getElementById("btn-ajouter-chrono");
    if (btnAjoutChrono) {
        btnAjoutChrono.addEventListener("click", function () {
            setTimeout(function () {
                afficherObjectif();
                afficherPredictions();
                afficherSplits();
            }, 50);
        });
    }

    const btnProfilNav = document.querySelector(".nav-btn[data-view='profil']");
    if (btnProfilNav) {
        btnProfilNav.addEventListener("click", function () {
            afficherObjectif();
            afficherPredictions();
            afficherSplits();
        });
    }

    // --- Export PNG de la semaine ---
    function tracerRectArrondi(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function exporterSemainePNG() {
        const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
        const vma = lireVmaSauvegardee();
        const obj = JSON.parse(localStorage.getItem(OBJ_KEY));

        let kmFaits = 0;
        let kmPrevus = 0;
        let faites = 0;
        seances.forEach(function (s) {
            if (s.terminee) faites += 1;
            if (s.type === "course") {
                kmPrevus += Number(s.distance) || 0;
                if (s.terminee) kmFaits += Number(s.distance) || 0;
            }
        });

        const largeur = 1080;
        const hauteur = 1350;
        const canvas = document.createElement("canvas");
        canvas.width = largeur;
        canvas.height = hauteur;
        const ctx = canvas.getContext("2d");

        // Fond bleu nuit
        ctx.fillStyle = "#0A192F";
        ctx.fillRect(0, 0, largeur, hauteur);

        // Barre accent haut
        ctx.fillStyle = "#FF6B00";
        ctx.fillRect(0, 0, largeur, 10);

        // Titre SportPlan
        ctx.font = "900 52px Arial, sans-serif";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillText("Sport", 60, 95);
        const wSport = ctx.measureText("Sport").width;
        ctx.fillStyle = "#FF6B00";
        ctx.fillText("Plan", 60 + wSport, 95);

        // Plage semaine + prénom
        ctx.font = "bold 26px Arial, sans-serif";
        ctx.fillStyle = "#CBD5E1";
        ctx.fillText("Semaine : " + formaterPlageSemaine(semaineActiveCle), 60, 140);

        if (profil.nom) {
            ctx.textAlign = "right";
            ctx.fillStyle = "#94A3B8";
            ctx.font = "bold 26px Arial, sans-serif";
            ctx.fillText(profil.nom, largeur - 60, 92);
            ctx.textAlign = "left";
        }

        // 3 cartes KPI
        const kpis = [
            { label: "SÉANCES VALIDÉES", val: faites + " / " + seances.length, couleur: "#4ADE80" },
            { label: "VOLUME COURSE", val: arrondir(kmFaits) + " / " + arrondir(kmPrevus) + " km", couleur: "#FF6B00" },
            {
                label: obj && obj.date ? "OBJECTIF" : "VMA ESTIMÉE",
                val: obj && obj.date
                    ? ("J-" + Math.max(0, calculerJoursRestants(obj.date)) + " • " + (obj.nom || obj.distance))
                    : (vma > 0 ? vma + " km/h" : "--"),
                couleur: "#38BDF8"
            }
        ];

        kpis.forEach(function (k, idx) {
            const x = 60 + idx * 328;
            const y = 175;
            tracerRectArrondi(ctx, x, y, 304, 105, 14);
            ctx.fillStyle = "#112240";
            ctx.fill();
            ctx.strokeStyle = "#1E3A5F";
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.font = "bold 16px Arial, sans-serif";
            ctx.fillStyle = "#94A3B8";
            ctx.fillText(k.label, x + 20, y + 36);

            ctx.font = "bold 28px Arial, sans-serif";
            ctx.fillStyle = k.couleur;
            ctx.fillText(k.val.slice(0, 18), x + 20, y + 78);
        });

        // 7 jours
        let yJour = 315;
        const hauteurJour = 132;
        jours.forEach(function (jour) {
            const duJour = seances.filter(function (s) { return s.jour === jour; });

            tracerRectArrondi(ctx, 60, yJour, largeur - 120, hauteurJour - 14, 14);
            ctx.fillStyle = "#112240";
            ctx.fill();
            ctx.strokeStyle = "#1E3A5F";
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Nom du jour à gauche
            ctx.font = "bold 24px Arial, sans-serif";
            ctx.fillStyle = "#FF6B00";
            ctx.fillText(jour, 86, yJour + 46);

            if (duJour.length === 0) {
                ctx.font = "22px Arial, sans-serif";
                ctx.fillStyle = "#64748B";
                ctx.fillText("Repos", 250, yJour + 46);
            } else {
                duJour.slice(0, 2).forEach(function (s, idxS) {
                    const yLigne = yJour + 40 + idxS * 44;
                    const couleur = s.type === "renfo" ? "#38BDF8" : "#FF6B00";

                    ctx.fillStyle = couleur;
                    ctx.fillRect(245, yLigne - 20, 6, 28);

                    const coche = s.terminee ? "✓ " : "○ ";
                    ctx.font = "bold 23px Arial, sans-serif";
                    ctx.fillStyle = s.terminee ? "#4ADE80" : "#FFFFFF";
                    const distTxt = s.distance > 0 ? " (" + s.distance + " km)" : "";
                    ctx.fillText((coche + s.titre + distTxt).slice(0, 44), 266, yLigne);

                    ctx.font = "18px Arial, sans-serif";
                    ctx.fillStyle = "#94A3B8";
                    ctx.fillText(String(s.details || "").slice(0, 58), 266, yLigne + 22);
                });
            }

            yJour += hauteurJour;
        });

        // Pied de page
        ctx.font = "20px Arial, sans-serif";
        ctx.fillStyle = "#64748B";
        ctx.fillText("SportPlan • Suivi d'entraînement personnalisé", 60, hauteur - 42);

        const lien = document.createElement("a");
        lien.download = "sportplan-semaine-" + semaineActiveCle + ".png";
        lien.href = canvas.toDataURL("image/png");
        document.body.appendChild(lien);
        lien.click();
        document.body.removeChild(lien);
    }

    const btnExportPng = document.getElementById("btn-export-png");
    if (btnExportPng) {
        btnExportPng.addEventListener("click", exporterSemainePNG);
    }

    chargerObjectif();
})();
// --- Module 8 (Pack 2) : Drag & Drop calendrier + Cycle multi-semaines + Multisport ---
(function () {
    // 1. Glisser-déposer (Drag & Drop) des séances entre les jours
    const grille = document.getElementById("grille-semaine");
    let idEnDeplacement = null;

    function activerDragAndDrop() {
        if (!grille) return;
        const colonnes = Array.from(grille.children);

        colonnes.forEach(function (col, colIndex) {
            const jourCol = jours[colIndex];
            if (!jourCol) return;

            if (!col.dataset.dndPret) {
                col.dataset.dndPret = "1";
                col.classList.add("jour-colonne");

                col.addEventListener("dragover", function (e) {
                    e.preventDefault();
                    if (e.dataTransfer) {
                        e.dataTransfer.dropEffect = "move";
                    }
                    col.classList.add("drop-cible");
                });

                col.addEventListener("dragleave", function (e) {
                    if (!col.contains(e.relatedTarget)) {
                        col.classList.remove("drop-cible");
                    }
                });

                col.addEventListener("drop", function (e) {
                    e.preventDefault();
                    col.classList.remove("drop-cible");

                    const idRecu = (e.dataTransfer && e.dataTransfer.getData("text/plain")) || String(idEnDeplacement || "");
                    idEnDeplacement = null;
                    if (!idRecu) return;

                    const seance = seances.find(function (s) {
                        return String(s.id) === idRecu;
                    });

                    if (seance && seance.jour !== jourCol) {
                        seance.jour = jourCol;
                        sauvegarderSeances();
                        afficherCalendrier();
                    }
                });
            }

            const seancesDuJour = seances.filter(function (s) {
                return s.jour === jourCol;
            });
            const cartes = col.querySelectorAll(".seance-carte");

            cartes.forEach(function (carte, idx) {
                const s = seancesDuJour[idx];
                if (!s || carte.dataset.dndCarte) return;

                carte.dataset.dndCarte = "1";
                carte.setAttribute("draggable", "true");
                carte.dataset.seanceId = String(s.id);

                carte.addEventListener("dragstart", function (e) {
                    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "BUTTON")) {
                        e.preventDefault();
                        return;
                    }
                    idEnDeplacement = s.id;
                    if (e.dataTransfer) {
                        e.dataTransfer.setData("text/plain", String(s.id));
                        e.dataTransfer.effectAllowed = "move";
                    }
                    carte.classList.add("en-deplacement");
                });

                carte.addEventListener("dragend", function () {
                    carte.classList.remove("en-deplacement");
                    grille.querySelectorAll(".drop-cible").forEach(function (c) {
                        c.classList.remove("drop-cible");
                    });
                });
            });
        });
    }

    if (grille) {
        const observateur = new MutationObserver(activerDragAndDrop);
        observateur.observe(grille, { childList: true });
        activerDragAndDrop();
    }

    // 2. Générateur de cycle multi-semaines (4, 8 ou 12 semaines)
    const selectGenDuree = document.getElementById("gen-duree");
    const btnGenererCycle = document.getElementById("btn-generer-cycle");
    const msgCycle = document.getElementById("msg-cycle");

    if (btnGenererCycle && selectGenDuree) {
        btnGenererCycle.addEventListener("click", function () {
            const nbSemaines = Number(selectGenDuree.value) || 8;
            const profil = JSON.parse(localStorage.getItem("sportplan_profil")) || {};
            const objectif = profil.objectif || document.getElementById("profil-objectif").value;
            const materiel = profil.materiel || document.getElementById("profil-materiel").value;
            const volumeBase = Number(profil.volume || document.getElementById("profil-volume").value) || 35;

            const ok = confirm(
                "Générer un cycle progressif de " + nbSemaines + " semaines à partir de la semaine affichée (" +
                formaterPlageSemaine(semaineActiveCle) + ") ?\nLes séances de ces " + nbSemaines + " semaines seront remplacées."
            );
            if (!ok) return;

            const baseTs = Date.now();

            for (let w = 0; w < nbSemaines; w++) {
                const cle = decalerSemaine(semaineActiveCle, w);
                const numeroSem = w + 1;

                let facteur = 1;
                let phase = "Semaine de charge";

                if (w === nbSemaines - 1) {
                    facteur = 0.65;
                    phase = "Affûtage / Fraîcheur";
                } else if (numeroSem % 4 === 0) {
                    facteur = 0.80;
                    phase = "Semaine d'assimilation";
                } else {
                    const bloc = Math.floor(w / 4);
                    const posDansBloc = w % 4;
                    const departBloc = Math.min(0.98, 0.85 + bloc * 0.07);
                    facteur = arrondir(departBloc + posDansBloc * 0.075);
                    if (posDansBloc === 0) phase = "Montée progressive";
                    else if (posDansBloc === 2) phase = "Pic de bloc";
                }

                const volumeSemaine = Math.max(10, arrondir(volumeBase * facteur));
                const plan = creerPlanType(objectif, materiel, volumeSemaine);

                plan.forEach(function (s, idx) {
                    s.id = baseTs + w * 100 + idx;
                    s.notes = "Cycle S" + numeroSem + "/" + nbSemaines + " • " + phase + " (cible ~" + volumeSemaine + " km)";
                });

                semaines[cle] = plan;
            }

            localStorage.setItem("sportplan_semaines", JSON.stringify(semaines));
            chargerSemaine(semaineActiveCle);

            msgCycle.textContent = "Cycle de " + nbSemaines + " semaines créé ! Utilise ‹ › dans le calendrier pour le parcourir.";
            setTimeout(function () {
                msgCycle.textContent = "";
            }, 4500);
        });
    }
})();
// --- Module 9 (Pack 3) : Import GPX, Carnet d'exercices renfo & Usure des chaussures ---
(function () {
    const CHAUSSURES_KEY = "sportplan_chaussures";

    const inputChaussureNom = document.getElementById("chaussure-nom");
    const inputChaussureDepart = document.getElementById("chaussure-depart");
    const inputChaussureMax = document.getElementById("chaussure-max");
    const btnAjouterChaussure = document.getElementById("btn-ajouter-chaussure");
    const listeChaussuresEl = document.getElementById("liste-chaussures");
    const msgChaussures = document.getElementById("msg-chaussures");

    const modale = document.getElementById("modale-seance");
    const formModale = document.getElementById("form-modale");
    const selectModaleType = document.getElementById("modale-type");
    const inputModaleDist = document.getElementById("modale-distance");
    const inputModaleMin = document.getElementById("modale-duree-min");
    const inputModaleSec = document.getElementById("modale-duree-sec");
    const inputModaleDenivele = document.getElementById("modale-denivele");
    const selectModaleChaussure = document.getElementById("modale-chaussure");

    const blocExos = document.getElementById("modale-bloc-exos");
    const listeExosEl = document.getElementById("modale-liste-exos");
    const exosResumeEl = document.getElementById("exos-resume");
    const btnAjouterExo = document.getElementById("btn-ajouter-exo");

    const blocGpx = document.getElementById("modale-bloc-gpx");
    const blocChaussure = document.getElementById("modale-bloc-chaussure");
    const btnImportGpx = document.getElementById("btn-import-gpx");
    const inputImportGpx = document.getElementById("input-import-gpx");
    const msgGpx = document.getElementById("msg-gpx");

    if (!listeChaussuresEl || !modale || !formModale) return;

    let chaussures = JSON.parse(localStorage.getItem(CHAUSSURES_KEY)) || [];
    let seanceOuverteId = null;

    function sauvegarderChaussures() {
        localStorage.setItem(CHAUSSURES_KEY, JSON.stringify(chaussures));
    }

    function calculerKmChaussure(paire) {
        let total = Number(paire.kmDepart) || 0;
        Object.keys(semaines).forEach(function (cle) {
            const liste = semaines[cle] || [];
            liste.forEach(function (s) {
                if (s.type === "course" && s.terminee && s.chaussureId === paire.id) {
                    total += Number(s.distance) || 0;
                }
            });
        });
        return arrondir(total);
    }

    function remplirSelectChaussures(selectionId) {
        selectModaleChaussure.innerHTML = "<option value=\"\">Aucune paire sélectionnée</option>";
        chaussures.forEach(function (p) {
            const opt = document.createElement("option");
            opt.value = p.id;
            const km = calculerKmChaussure(p);
            opt.textContent = p.nom + " (" + km + " / " + p.kmMax + " km)";
            selectModaleChaussure.appendChild(opt);
        });

        if (selectionId) {
            selectModaleChaussure.value = selectionId;
        } else {
            const def = chaussures.find(function (p) { return p.parDefaut; });
            selectModaleChaussure.value = def ? def.id : "";
        }
    }

    function afficherChaussures() {
        listeChaussuresEl.innerHTML = "";

        if (chaussures.length === 0) {
            listeChaussuresEl.innerHTML = "<p class=\"note-gen\">Aucune paire enregistrée. Ajoute ta paire principale au-dessus pour suivre son usure.</p>";
            return;
        }

        chaussures.forEach(function (p) {
            const km = calculerKmChaussure(p);
            const max = Math.max(100, Number(p.kmMax) || 700);
            const pct = Math.min(100, Math.round((km / max) * 100));
            const restant = Math.max(0, arrondir(max - km));

            let etatClasse = "";
            let etatTxt = "En forme";
            if (pct >= 95) {
                etatClasse = "danger";
                etatTxt = "À remplacer";
            } else if (pct >= 75) {
                etatClasse = "warn";
                etatTxt = "À surveiller";
            }

            const item = document.createElement("div");
            item.className = "chaussure-item";

            const top = document.createElement("div");
            top.className = "chaussure-top";

            const titreBloc = document.createElement("div");
            titreBloc.className = "chaussure-titre-bloc";
            titreBloc.innerHTML =
                "<strong>" + p.nom + "</strong>" +
                "<span class=\"chaussure-badge " + etatClasse + "\">" + etatTxt + " (" + pct + "%)</span>" +
                (p.parDefaut ? "<span class=\"chaussure-badge defaut\">★ Par défaut</span>" : "");

            const actions = document.createElement("div");
            actions.className = "chaussure-actions";

            const btnDefaut = document.createElement("button");
            btnDefaut.type = "button";
            btnDefaut.className = "btn-defaut-chaussure" + (p.parDefaut ? " actif" : "");
            btnDefaut.textContent = p.parDefaut ? "★ Principale" : "Définir par défaut";
            btnDefaut.addEventListener("click", function () {
                chaussures.forEach(function (c) {
                    c.parDefaut = c.id === p.id;
                });
                sauvegarderChaussures();
                afficherChaussures();
            });

            const btnSuppr = document.createElement("button");
            btnSuppr.type = "button";
            btnSuppr.className = "btn-suppr-modele";
            btnSuppr.title = "Supprimer cette paire";
            btnSuppr.textContent = "×";
            btnSuppr.addEventListener("click", function () {
                const ok = confirm("Supprimer « " + p.nom + " » de ton suivi chaussures ?");
                if (!ok) return;
                chaussures = chaussures.filter(function (c) { return c.id !== p.id; });
                sauvegarderChaussures();
                afficherChaussures();
            });

            actions.appendChild(btnDefaut);
            actions.appendChild(btnSuppr);

            top.appendChild(titreBloc);
            top.appendChild(actions);

            const meta = document.createElement("div");
            meta.className = "chaussure-meta";
            meta.innerHTML =
                "<span><strong>" + km + " km</strong> / " + max + " km</span>" +
                "<span>" + (restant > 0 ? restant + " km restants" : "Limite atteinte") + "</span>";

            const barreFond = document.createElement("div");
            barreFond.className = "barre-fond";
            const barreRemplie = document.createElement("div");
            barreRemplie.className = "barre-remplie " + etatClasse;
            barreRemplie.style.width = pct + "%";
            barreFond.appendChild(barreRemplie);

            item.appendChild(top);
            item.appendChild(meta);
            item.appendChild(barreFond);
            listeChaussuresEl.appendChild(item);
        });
    }

    btnAjouterChaussure.addEventListener("click", function () {
        const nom = inputChaussureNom.value.trim();
        const kmDepart = Math.max(0, Number(inputChaussureDepart.value) || 0);
        const kmMax = Math.max(200, Number(inputChaussureMax.value) || 700);

        if (!nom) {
            msgChaussures.textContent = "Indique le nom de la paire avant d'ajouter.";
            return;
        }

        chaussures.push({
            id: "shoe_" + Date.now(),
            nom: nom,
            kmDepart: kmDepart,
            kmMax: kmMax,
            parDefaut: chaussures.length === 0
        });

        sauvegarderChaussures();
        afficherChaussures();

        inputChaussureNom.value = "";
        inputChaussureDepart.value = "0";
        msgChaussures.textContent = "Paire ajoutée !";
        setTimeout(function () { msgChaussures.textContent = ""; }, 2500);
    });

    // --- Carnet d'exercices dans la modale ---
    function mettreAJourResumeExos() {
        const lignes = listeExosEl.querySelectorAll(".exo-ligne");
        let totalSeries = 0;
        let nbValides = 0;
        lignes.forEach(function (l) {
            const nom = l.querySelector(".exo-nom").value.trim();
            const ser = Number(l.querySelector(".exo-series").value) || 0;
            if (nom) {
                nbValides += 1;
                totalSeries += ser;
            }
        });
        exosResumeEl.textContent = nbValides + " exo" + (nbValides > 1 ? "s" : "") + " • " + totalSeries + " séries";
    }

    function ajouterLigneExo(exo) {
        const data = exo || { nom: "", series: "4", reps: "12", charge: "PDC" };
        const ligne = document.createElement("div");
        ligne.className = "exo-ligne";

        ligne.innerHTML =
            "<input type=\"text\" class=\"exo-nom\" aria-label=\"Nom exercice\" placeholder=\"Exercice (ex : Pompes)\" value=\"" + String(data.nom || "").replace(/"/g, "&quot;") + "\">" +
            "<input type=\"number\" class=\"exo-series\" aria-label=\"Séries\" min=\"1\" max=\"30\" placeholder=\"Sér.\" value=\"" + String(data.series || "") + "\">" +
            "<input type=\"text\" class=\"exo-reps\" aria-label=\"Reps ou durée\" placeholder=\"Reps / 45s\" value=\"" + String(data.reps || "").replace(/"/g, "&quot;") + "\">" +
            "<input type=\"text\" class=\"exo-charge\" aria-label=\"Charge\" placeholder=\"PDC / kg\" value=\"" + String(data.charge || "").replace(/"/g, "&quot;") + "\">";

        const btnSuppr = document.createElement("button");
        btnSuppr.type = "button";
        btnSuppr.className = "btn-suppr-modele";
        btnSuppr.title = "Retirer l'exercice";
        btnSuppr.textContent = "×";
        btnSuppr.addEventListener("click", function () {
            ligne.remove();
            mettreAJourResumeExos();
        });

        ligne.querySelectorAll("input").forEach(function (inp) {
            inp.addEventListener("input", mettreAJourResumeExos);
        });

        ligne.appendChild(btnSuppr);
        listeExosEl.appendChild(ligne);
        mettreAJourResumeExos();
    }

    function lireExercicesModale() {
        const result = [];
        listeExosEl.querySelectorAll(".exo-ligne").forEach(function (l) {
            const nom = l.querySelector(".exo-nom").value.trim();
            if (!nom) return;
            result.push({
                nom: nom,
                series: l.querySelector(".exo-series").value.trim(),
                reps: l.querySelector(".exo-reps").value.trim(),
                charge: l.querySelector(".exo-charge").value.trim()
            });
        });
        return result;
    }

    btnAjouterExo.addEventListener("click", function () {
        ajouterLigneExo({ nom: "", series: "4", reps: "", charge: "" });
    });

    function mettreAJourVisibiliteExtrasModale() {
        const type = selectModaleType.value;
        blocGpx.classList.toggle("cache", type !== "course" && type !== "velo");
        blocChaussure.classList.toggle("cache", type !== "course");
        blocExos.classList.toggle("cache", type !== "renfo" && type !== "mobilite");
    }

    selectModaleType.addEventListener("change", mettreAJourVisibiliteExtrasModale);

    // Repère automatiquement quelle séance est ouverte dans la modale
    const grilleSemaine = document.getElementById("grille-semaine");
    if (grilleSemaine) {
        grilleSemaine.addEventListener("click", function (e) {
            const carte = e.target.closest(".seance-carte");
            if (!carte) return;
            if (carte.dataset.seanceId) {
                seanceOuverteId = carte.dataset.seanceId;
            }
        }, true);
    }

    function chargerExtrasModale() {
        msgGpx.textContent = "";
        const s = seances.find(function (item) {
            return String(item.id) === String(seanceOuverteId);
        });

        inputModaleDenivele.value = s && s.denivele ? String(s.denivele) : "";
        remplirSelectChaussures(s ? s.chaussureId : "");

        listeExosEl.innerHTML = "";
        if (s && Array.isArray(s.exercices) && s.exercices.length > 0) {
            s.exercices.forEach(function (ex) {
                ajouterLigneExo(ex);
            });
        } else {
            mettreAJourResumeExos();
        }

        mettreAJourVisibiliteExtrasModale();
    }

    const obsModale = new MutationObserver(function () {
        if (!modale.classList.contains("cache")) {
            chargerExtrasModale();
        }
    });
    obsModale.observe(modale, { attributes: true, attributeFilter: ["class"] });

    // Enregistre les extras après le submit principal de la modale
    formModale.addEventListener("submit", function () {
        const s = seances.find(function (item) {
            return String(item.id) === String(seanceOuverteId);
        });
        if (!s) return;

        s.chaussureId = selectModaleType.value === "course" ? (selectModaleChaussure.value || "") : "";
        s.denivele = (selectModaleType.value === "course" || selectModaleType.value === "velo")
            ? Math.max(0, Number(inputModaleDenivele.value) || 0)
            : 0;
        s.exercices = (selectModaleType.value === "renfo" || selectModaleType.value === "mobilite")
            ? lireExercicesModale()
            : [];

        sauvegarderSeances();
        afficherChaussures();
    });

    // --- Import & analyse de fichiers .GPX ---
    function distanceHaversineKm(lat1, lon1, lat2, lon2) {
        const R = 6371;
        const rad = Math.PI / 180;
        const dLat = (lat2 - lat1) * rad;
        const dLon = (lon2 - lon1) * rad;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function parserGPX(xmlText) {
        const doc = new DOMParser().parseFromString(xmlText, "application/xml");
        if (doc.querySelector("parsererror")) {
            throw new Error("Fichier XML/GPX invalide.");
        }

        let points = Array.from(doc.getElementsByTagName("trkpt"));
        if (points.length < 2) {
            points = Array.from(doc.getElementsByTagName("rtept"));
        }
        if (points.length < 2) {
            throw new Error("Aucun tracé GPS trouvé dans ce fichier.");
        }

        let totalKm = 0;
        let dPlus = 0;
        let prevLat = null;
        let prevLon = null;
        let refEle = null;
        let premierTs = null;
        let dernierTs = null;

        points.forEach(function (pt) {
            const lat = Number(pt.getAttribute("lat"));
            const lon = Number(pt.getAttribute("lon"));

            if (!isNaN(lat) && !isNaN(lon)) {
                if (prevLat !== null && prevLon !== null) {
                    const seg = distanceHaversineKm(prevLat, prevLon, lat, lon);
                    if (seg < 1) {
                        totalKm += seg;
                    }
                }
                prevLat = lat;
                prevLon = lon;
            }

            const eleNode = pt.getElementsByTagName("ele")[0];
            if (eleNode) {
                const ele = Number(eleNode.textContent);
                if (!isNaN(ele)) {
                    if (refEle === null) {
                        refEle = ele;
                    } else if (ele - refEle >= 3) {
                        dPlus += (ele - refEle);
                        refEle = ele;
                    } else if (refEle - ele >= 3) {
                        refEle = ele;
                    }
                }
            }

            const timeNode = pt.getElementsByTagName("time")[0];
            if (timeNode) {
                const ts = Date.parse(timeNode.textContent);
                if (!isNaN(ts)) {
                    if (premierTs === null) premierTs = ts;
                    dernierTs = ts;
                }
            }
        });

        const dureeSec = (premierTs !== null && dernierTs !== null && dernierTs > premierTs)
            ? Math.round((dernierTs - premierTs) / 1000)
            : 0;

        return {
            distanceKm: Math.round(totalKm * 100) / 100,
            dureeSec: dureeSec,
            dPlus: Math.round(dPlus)
        };
    }

    btnImportGpx.addEventListener("click", function () {
        inputImportGpx.value = "";
        inputImportGpx.click();
    });

    inputImportGpx.addEventListener("change", function () {
        const fichier = inputImportGpx.files[0];
        if (!fichier) return;

        const lecteur = new FileReader();
        lecteur.onload = function () {
            try {
                const res = parserGPX(String(lecteur.result));
                inputModaleDist.value = String(arrondir(res.distanceKm));

                if (res.dureeSec > 0) {
                    inputModaleMin.value = String(Math.floor(res.dureeSec / 60));
                    inputModaleSec.value = String(res.dureeSec % 60);
                }

                inputModaleDenivele.value = String(res.dPlus);

                inputModaleDist.dispatchEvent(new Event("input", { bubbles: true }));
                inputModaleMin.dispatchEvent(new Event("input", { bubbles: true }));

                const infoTemps = res.dureeSec > 0 ? " • " + formaterTempsChrono(res.dureeSec) : "";
                msgGpx.textContent = "GPX importé : " + arrondir(res.distanceKm) + " km" + infoTemps + " • D+ " + res.dPlus + " m";
            } catch (err) {
                msgGpx.textContent = "Erreur GPX : " + err.message;
            }
        };
        lecteur.readAsText(fichier);
    });

    // Rafraîchit les km chaussures quand on va dans Profil
    const btnProfilNav = document.querySelector(".nav-btn[data-view='profil']");
    if (btnProfilNav) {
        btnProfilNav.addEventListener("click", afficherChaussures);
    }

    afficherChaussures();
})();
// --- Module 10 (Pack 4) : Synchro Cloud Supabase & Statut Serveur IA ---
(function () {
    // 1. Affiche le badge vert "Serveur sécurisé" automatiquement une fois en ligne sur Netlify
    const estLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.protocol === "file:";
    const badgeIa = document.getElementById("coach-statut-ia");
    if (!estLocal && badgeIa && !localStorage.getItem("sportplan_gemini_key")) {
        badgeIa.textContent = "Coach IA connecté (Serveur sécurisé)";
        badgeIa.classList.add("ia-active");
    }

    // 2. Configuration Supabase (à remplir à l'étape 3 — la clé "anon" publique est sécurisée par RLS)
    const SUPABASE_URL = "https://vglyebmpseqerizmirvw.supabase.co";
    const SUPABASE_ANON_KEY = "sb_publishable_Vrk-w5gN81sEjX-hVtQmog_XjRlGByr";

    const CLES_A_SYNCHRONISER = [
        "sportplan_semaines",
        "sportplan_profil",
        "sportplan_allures",
        "sportplan_modeles",
        "sportplan_objectif",
        "sportplan_chaussures"
    ];

    const statutEl = document.getElementById("cloud-statut");
    const blocAuth = document.getElementById("cloud-auth-bloc");
    const blocConnecte = document.getElementById("cloud-connecte-bloc");
    const userEmailEl = document.getElementById("cloud-user-email");
    const inputEmail = document.getElementById("cloud-email");
    const inputPassword = document.getElementById("cloud-password");
    const msgCloud = document.getElementById("msg-cloud");

    if (!statutEl || !blocAuth || !blocConnecte) return;

    const estConfigure =
        SUPABASE_URL.indexOf("https://") === 0 &&
        SUPABASE_ANON_KEY.indexOf("COLLE_") === -1 &&
        typeof window.supabase !== "undefined";

    if (!estConfigure) {
        statutEl.textContent = "Cloud en attente de configuration";
        ["btn-cloud-login", "btn-cloud-signup"].forEach(function (id) {
            const btn = document.getElementById(id);
            if (btn) {
                btn.addEventListener("click", function () {
                    msgCloud.textContent = "Renseigne SUPABASE_URL et SUPABASE_ANON_KEY en bas de app.js (Étape 3 du Pack 4).";
                });
            }
        });
        return;
    }

    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

    function afficherMessage(txt) {
        msgCloud.textContent = txt;
    }

    function lireToutesLesDonnees() {
        const payload = {};
        CLES_A_SYNCHRONISER.forEach(function (cle) {
            const brut = localStorage.getItem(cle);
            if (brut !== null) {
                try {
                    payload[cle] = JSON.parse(brut);
                } catch (e) {
                    payload[cle] = brut;
                }
            }
        });
        return payload;
    }

    function appliquerDonneesCloud(payload) {
        if (!payload || typeof payload !== "object") return;
        CLES_A_SYNCHRONISER.forEach(function (cle) {
            if (payload[cle] !== undefined) {
                localStorage.setItem(cle, JSON.stringify(payload[cle]));
            }
        });
    }

    function mettreAJourUiCloud(session) {
        if (session && session.user) {
            statutEl.textContent = "Cloud connecté";
            statutEl.classList.add("ia-active");
            userEmailEl.textContent = session.user.email || "";
            blocAuth.classList.add("cache");
            blocConnecte.classList.remove("cache");
        } else {
            statutEl.textContent = "Non connecté";
            statutEl.classList.remove("ia-active");
            blocAuth.classList.remove("cache");
            blocConnecte.classList.add("cache");
        }
    }

    document.getElementById("btn-cloud-signup").addEventListener("click", async function () {
        const email = inputEmail.value.trim();
        const password = inputPassword.value;
        if (!email || password.length < 6) {
            afficherMessage("Entre un e-mail valide et un mot de passe d'au moins 6 caractères.");
            return;
        }
        afficherMessage("Création du compte...");
        const res = await client.auth.signUp({ email: email, password: password });
        if (res.error) {
            afficherMessage("Erreur : " + res.error.message);
            return;
        }
        afficherMessage("Compte créé ! Vérifie tes e-mails si la confirmation est activée, ou connecte-toi.");
        mettreAJourUiCloud(res.data.session);
    });

    document.getElementById("btn-cloud-login").addEventListener("click", async function () {
        const email = inputEmail.value.trim();
        const password = inputPassword.value;
        if (!email || !password) {
            afficherMessage("Entre ton e-mail et ton mot de passe.");
            return;
        }
        afficherMessage("Connexion en cours...");
        const res = await client.auth.signInWithPassword({ email: email, password: password });
        if (res.error) {
            afficherMessage("Erreur : " + res.error.message);
            return;
        }
        mettreAJourUiCloud(res.data.session);
        afficherMessage("Connecté ! Clique sur ↑ Envoyer ou ↓ Récupérer pour synchroniser.");
    });

    document.getElementById("btn-cloud-logout").addEventListener("click", async function () {
        await client.auth.signOut();
        mettreAJourUiCloud(null);
        afficherMessage("Déconnecté.");
    });

    document.getElementById("btn-cloud-push").addEventListener("click", async function () {
        const sessionRes = await client.auth.getSession();
        const user = sessionRes.data.session && sessionRes.data.session.user;
        if (!user) return;

        afficherMessage("Envoi vers le cloud...");
        const res = await client.from("sportplan_sync").upsert({
            user_id: user.id,
            payload: lireToutesLesDonnees(),
            updated_at: new Date().toISOString()
        });

        if (res.error) {
            afficherMessage("Erreur d'envoi : " + res.error.message);
            return;
        }
        afficherMessage("Sauvegardé dans le cloud à " + new Date().toLocaleTimeString("fr-FR") + " !");
    });

    document.getElementById("btn-cloud-pull").addEventListener("click", async function () {
        const sessionRes = await client.auth.getSession();
        const user = sessionRes.data.session && sessionRes.data.session.user;
        if (!user) return;

        afficherMessage("Récupération depuis le cloud...");
        const res = await client
            .from("sportplan_sync")
            .select("payload, updated_at")
            .eq("user_id", user.id)
            .maybeSingle();

        if (res.error) {
            afficherMessage("Erreur de récupération : " + res.error.message);
            return;
        }
        if (!res.data || !res.data.payload) {
            afficherMessage("Aucune sauvegarde cloud trouvée pour ce compte. Clique d'abord sur ↑ Envoyer.");
            return;
        }

        appliquerDonneesCloud(res.data.payload);
        afficherMessage("Données restaurées ! Rechargement...");
        setTimeout(function () {
            location.reload();
        }, 700);
    });

    client.auth.getSession().then(function (res) {
        mettreAJourUiCloud(res.data.session);
    });
})();
