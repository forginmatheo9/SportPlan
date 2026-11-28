exports.handler = async function (event) {
    if (event.httpMethod !== "POST") {
        return {
            statusCode: 405,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Méthode non autorisée." })
        };
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: "Clé GEMINI_API_KEY manquante dans les réglages Netlify." })
        };
    }

    try {
        const body = JSON.parse(event.body || "{}");
       const modelesSecours = [
            "gemini-3.8-flash",
            "gemini-3.8-flash",
            "gemini-flash-latest",
            "gemini-2.5-flash-lite"
        ];

        let modele = modelesSecours[0];
        let reponse;

        for (let i = 0; i < modelesSecours.length; i++) {
            modele = modelesSecours[i];
            const url =
                "https://generativelanguage.googleapis.com/v1beta/models/" +
                encodeURIComponent(modele) +
                ":generateContent?key=" +
                encodeURIComponent(apiKey);

            reponse = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    systemInstruction: body.systemInstruction,
                    contents: body.contents,
                    generationConfig: body.generationConfig
                })
            });

            if (reponse.ok) break;
            if (![404, 429, 500, 503].includes(reponse.status)) break;
            if (i < modelesSecours.length - 1) {
                await new Promise((r) => setTimeout(r, 1200));
            }
        }
            encodeURIComponent(apiKey);

        const reponse = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                systemInstruction: body.systemInstruction,
                contents: body.contents,
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 1000
                }
            })
        });

        const data = await reponse.json();
        if (!reponse.ok) {
            const msg = data && data.error && data.error.message ? data.error.message : "Erreur Gemini";
            return {
                statusCode: reponse.status,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ error: msg })
            };
        }

        const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
        const reply = (parts || []).map(function (p) { return p.text || ""; }).join("").trim();

        return {
            statusCode: 200,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reply: reply || "Réponse vide." })
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ error: err.message || "Erreur serveur." })
        };
    }
};
