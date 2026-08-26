// UltraCylinder — Mobile-only helpers (Android/iOS WebView)
"use strict";
const isMobileUI = matchMedia("(pointer:coarse)").matches || innerWidth <= 700;
if (isMobileUI) {
    // 1) Regrouper Série + Alésage (droite) pour notre grille 2x2
    (function () {
        const firstCard = document.querySelector("main.layout > section.card"); // Série & Dimensions
        if (!firstCard)
            return;
        const rows = firstCard.querySelectorAll(":scope > .row");
        if (rows.length >= 2 && !firstCard.querySelector(".kv2")) {
            const kv = document.createElement("div");
            kv.className = "kv2";
            kv.appendChild(rows[0]); // Série
            kv.appendChild(rows[1]); // Alésage
            const before = firstCard.querySelector(":scope > .row.two"); // (Course | Tige)
            firstCard.insertBefore(kv, before || rows[2] || null);
        }
    })();
    // 5) Accordéon mobile dans la 1re carte (h2.sec → <details><summary>…)
    (function () {
        const card = document.querySelector("main.layout > section.card");
        if (!card)
            return;
        // Récupère tous les H2 de la carte, dans l'ordre
        const headers = Array.from(card.querySelectorAll(":scope > h2.sec"));
        if (headers.length === 0)
            return;
        headers.forEach((h, i) => {
            // Crée <details> + <summary> + conteneur
            const det = document.createElement("details");
            det.className = "acc"; // pour le CSS
            // Ouvert par défaut si c'est le premier H2 (Série & Dimensions)
            if (i === 0)
                det.open = true;
            const sum = document.createElement("summary");
            sum.className = "acc-sum";
            sum.textContent = h.textContent || ""; // même libellé
            det.appendChild(sum);
            const body = document.createElement("div");
            body.className = "acc-body";
            // Déplace tout ce qui suit le H2 jusqu'au prochain H2 (ou fin de carte)
            let n = h.nextSibling;
            while (n && !(n.nodeType === 1 && n.matches("h2.sec"))) {
                const next = n.nextSibling;
                body.appendChild(n);
                n = next;
            }
            det.appendChild(body);
            // Insère <details> à la place du H2
            card.insertBefore(det, h);
            h.remove();
        });
    })();
    // 2) HUD "signet" (fermé → ouvre/ferme sans gêner les gestes du canvas)
    (function () {
        const wrap = document.getElementById("viewWrap");
        const hud = document.getElementById("dimHud");
        if (!wrap || !hud)
            return;
        const tab = document.createElement("button");
        tab.className = "hudBookmark";
        tab.type = "button";
        tab.setAttribute("aria-label", "Infos");
        wrap.appendChild(tab);
        tab.addEventListener("click", () => {
            wrap.classList.toggle("hud-open");
        });
        document.addEventListener("click", (e) => {
            const t = e.target;
            if (!wrap.classList.contains("hud-open"))
                return;
            if ((t && hud.contains(t)) || (t && tab.contains(t)))
                return;
            wrap.classList.remove("hud-open");
        }, { passive: true });
    })();
    // 3) Stepper (+ / -) — anti double incrément (tap = touch + click)
    document.addEventListener("click", (e) => {
        const target = e.target;
        if (!target)
            return;
        const btn = target.closest(".input-stepper .step");
        if (!btn)
            return;
        // anti double incrément (tap mobile = event click répété)
        const now = performance.now();
        const last = Number(btn.dataset.lastStepTs || "0");
        if (now - last < 320) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        btn.dataset.lastStepTs = String(now);
        // logique : récupérer l'input et appliquer delta
        const wrap = btn.closest(".input-stepper");
        if (!wrap)
            return;
        const input = wrap.querySelector('input[type="number"]');
        if (!input)
            return;
        const delta = Number(btn.dataset.delta || "0");
        const step = Number(input.step || "1");
        const min = input.min === "" ? -Infinity : Number(input.min);
        const max = input.max === "" ? Infinity : Number(input.max);
        // accepte "1,25" saisi par l'utilisateur
        const cur = Number((input.value || "0").replace(",", ".")) || 0;
        let next = cur + delta;
        // Si tu veux arrondir au step :
        // next = Math.round(next / step) * step;
        if (Number.isFinite(min))
            next = Math.max(min, next);
        if (Number.isFinite(max))
            next = Math.min(max, next);
        // force un nombre valide (ignore la locale)
        input.valueAsNumber = next;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
    }, { passive: true });
    // 4) Range fluide : empêcher le parent scrollable de "voler" le geste pendant le drag
    (function () {
        const range = document.getElementById("extend");
        if (!range)
            return;
        const scroller = range.closest("section.card");
        const set = (v) => {
            if (scroller)
                scroller.style.overscrollBehavior = v;
        };
        range.addEventListener("pointerdown", () => set("none"), { passive: true });
        range.addEventListener("pointerup", () => set("contain"), { passive: true });
        range.addEventListener("pointercancel", () => set("contain"), { passive: true });
    })();
}
