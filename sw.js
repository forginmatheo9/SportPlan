const CACHE_NAME = "sportplan-v4";
const FICHIERS_A_CACHER = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json",
    "./icon.svg"
];

self.addEventListener("install", function (event) {
    event.waitUntil(
        caches.open(CACHE_NAME).then(function (cache) {
            return cache.addAll(FICHIERS_A_CACHER);
        })
    );
    self.skipWaiting();
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys().then(function (cles) {
            return Promise.all(
                cles.map(function (cle) {
                    if (cle !== CACHE_NAME) {
                        return caches.delete(cle);
                    }
                    return null;
                })
            );
        })
    );
    self.clients.claim();
});

self.addEventListener("fetch", function (event) {
    if (event.request.method !== "GET") return;

    const url = event.request.url;
    if (url.includes("/.netlify/") || url.includes("supabase.co") || url.includes("googleapis.com")) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then(function (reponse) {
                const copie = reponse.clone();
                caches.open(CACHE_NAME).then(function (cache) {
                    cache.put(event.request, copie);
                });
                return reponse;
            })
            .catch(function () {
                return caches.match(event.request);
            })
    );
});