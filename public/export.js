// Export JSON "NX-ready" + presets, découplé de app.ts
import { derived as computeDerived } from "./models.front.js";
export const SCENE_UNIT_PER_INCH = 0.4;
export const IN2MM = 25.4;
const PRESET_KEY = "ultracylinder.presets.v1";
// Utilitaires
function toIn(u) { return u / SCENE_UNIT_PER_INCH; }
export function buildNXPayload(spec, acc, meta) {
    const d = computeDerived(spec);
    // Rappels "scène"
    const IN2U = SCENE_UNIT_PER_INCH;
    const boreU = spec.bore_in * IN2U;
    const wallU = Math.max(0.18, boreU * 0.12);
    const rOutU = boreU + wallU;
    // Ports & montages: on reprend les mêmes placement paramétriques que dans app.ts
    const pin_in = spec.pin_in || (spec.bore_in <= 4 ? 1.0 : 1.25);
    const pinU = pin_in * IN2U;
    // Positions (monde) employées dans app.ts
    const pos = {
        npt: { x: rOutU * 1.05, y: +meta.bodyLen / 2 - meta.capH * 0.25, z: 0 },
        orb90: { x: 0, y: +meta.bodyLen / 2 - meta.capH * 0.22, z: rOutU * 0.95 },
        sae: { x: -rOutU * 1.05, y: +meta.bodyLen / 2 - meta.capH * 0.22, z: 0 },
        baseClevisY: -meta.bodyLen / 2 - meta.capH * 0.75,
        crossTubeY: -meta.bodyLen / 2 - meta.capH * 0.60,
        trunnionY: -meta.bodyLen * 0.05
    };
    // Tailles accessoires, calquées sur app.ts
    const sizes = {
        base_clevis: {
            lugT: meta.rOuter * 0.35,
            jawW: meta.rOuter * 0.95,
            jawH: meta.rOuter * 0.38,
            gap: meta.rOuter * 0.55,
            pinR: Math.max(pinU * 0.5, meta.rOuter * 0.20)
        },
        base_cross_tube: {
            rOutT: meta.rOuter * 0.46,
            rInT: Math.max(meta.rOuter * 0.20, pinU * 0.55),
            lenT: meta.rOuter * 1.30
        },
        base_trunnion: {
            collar_h: meta.rOuter * 0.8,
            collar_ro: meta.rOuter * 1.15,
            collar_ri: meta.rOuter * 0.85,
            stub_len: meta.rOuter * 1.2,
            stub_dia: meta.rOuter * 0.70
        },
        rod_clevis: {
            lugT: meta.rOuter * 0.28,
            jawW: meta.rOuter * 0.80,
            jawH: meta.rOuter * 0.32,
            gap: meta.rOuter * 0.65,
            pinR: Math.max(pinU * 0.45, meta.rOuter * 0.16)
        },
        rod_eye: (() => {
            const rodU = spec.rod_in * IN2U;
            const ro = Math.max(rodU * 1.65, pinU * 0.95);
            const ri = Math.max(rodU * 0.80, pinU * 0.70);
            const t = Math.max(rodU * 1.00, meta.rOuter * 0.40);
            return { ro, ri, t };
        })(),
        ports: {
            npt: { boss_h: meta.rOuter * 0.55, boss_d: meta.rOuter * 0.44, hex_AF: meta.rOuter * 0.42, hex_h: meta.rOuter * 0.18 },
            orb90: { hex_in_AF: meta.rOuter * 0.50, out_AF: meta.rOuter * 0.46, or_thick: meta.rOuter * 0.06, or_diam: meta.rOuter * 0.48 },
            sae: { plate_a: meta.rOuter * 0.9, plate_t: meta.rOuter * 0.18 }
        }
    };
    // 1) Construire UNIQUEMENT les features
    const featuresArr = [
        ...(acc.base_clevis ? [{
                name: "base_clevis",
                type: "base_clevis",
                frame: "world",
                position_in: { x: 0, y: toIn(pos.baseClevisY), z: 0 },
                orientation: { axis: "Y", dir: 1 },
                size: {
                    lug_thickness_in: toIn(sizes.base_clevis.lugT),
                    jaw_width_in: toIn(sizes.base_clevis.jawW),
                    jaw_height_in: toIn(sizes.base_clevis.jawH),
                    jaw_gap_in: toIn(sizes.base_clevis.gap),
                    pin_diam_in: toIn(sizes.base_clevis.pinR * 2)
                }
            }] : []),
        ...(acc.base_trunnion ? [{
                name: "base_trunnion",
                type: "base_trunnion",
                frame: "world",
                position_in: { x: 0, y: toIn(pos.trunnionY), z: 0 },
                orientation: { axis: "Y", dir: 1 },
                size: {
                    collar_height_in: toIn(sizes.base_trunnion.collar_h),
                    collar_outer_diam_in: toIn(sizes.base_trunnion.collar_ro * 2),
                    collar_inner_diam_in: toIn(sizes.base_trunnion.collar_ri * 2),
                    stub_length_in: toIn(sizes.base_trunnion.stub_len),
                    stub_diam_in: toIn(sizes.base_trunnion.stub_dia)
                }
            }] : []),
        // (base_cross_tube) à activer si tu ajoutes un flag acc dédié
        ...(acc.rod_clevis ? [{
                name: "rod_clevis",
                type: "rod_clevis",
                frame: "world",
                position_in: { x: 0, y: 0, z: 0 },
                orientation: { axis: "Y", dir: 1 },
                size: {
                    lug_thickness_in: toIn(sizes.rod_clevis.lugT),
                    jaw_width_in: toIn(sizes.rod_clevis.jawW),
                    jaw_height_in: toIn(sizes.rod_clevis.jawH),
                    jaw_gap_in: toIn(sizes.rod_clevis.gap),
                    pin_diam_in: toIn(sizes.rod_clevis.pinR * 2)
                },
                notes: "Placer à y = rod_end_y selon l’état (rétracté/étendu)."
            }] : []),
        ...(acc.rod_eye ? [{
                name: "rod_eye",
                type: "rod_eye",
                frame: "world",
                position_in: { x: 0, y: 0, z: 0 },
                orientation: { axis: "Y", dir: 1 },
                size: {
                    outer_radius_in: toIn(sizes.rod_eye.ro),
                    inner_radius_in: toIn(sizes.rod_eye.ri),
                    thickness_in: toIn(sizes.rod_eye.t)
                },
                notes: "Placer à y = rod_end_y selon l’état (rétracté/étendu)."
            }] : []),
        ...(acc.port_npt ? [{
                name: "port_npt",
                type: "port_npt",
                frame: "world",
                position_in: { x: toIn(pos.npt.x), y: toIn(pos.npt.y), z: toIn(pos.npt.z) },
                orientation: { axis: "X", dir: 1 },
                size: {
                    boss_height_in: toIn(sizes.ports.npt.boss_h),
                    boss_diam_in: toIn(sizes.ports.npt.boss_d),
                    hex_AF_in: toIn(sizes.ports.npt.hex_AF),
                    hex_height_in: toIn(sizes.ports.npt.hex_h)
                }
            }] : []),
        ...(acc.ports_orb_90 ? [{
                name: "port_orb_90",
                type: "port_orb_90",
                frame: "world",
                position_in: { x: toIn(pos.orb90.x), y: toIn(pos.orb90.y), z: toIn(pos.orb90.z) },
                orientation: { axis: "Z", dir: 1 },
                size: {
                    hex_in_AF_in: toIn(sizes.ports.orb90.hex_in_AF),
                    out_AF_in: toIn(sizes.ports.orb90.out_AF),
                    or_diam_in: toIn(sizes.ports.orb90.or_diam),
                    or_thick_in: toIn(sizes.ports.orb90.or_thick)
                }
            }] : [])
    ];
    // 2) Construire le payload complet en y injectant les features
    const payload = {
        schema: "ultracylinder-nx/v1",
        app: { name: "UltraCylinder", version: window.__APP_VERSION__ || undefined, timestamp_iso: new Date().toISOString() },
        units: { primary: "in", secondary: "mm", in2mm: IN2MM, sceneUnitPerInch: IN2U },
        spec: { ...spec },
        accessories: { ...acc },
        derived: {
            ...d,
            wall_thickness_in: toIn(wallU),
            body_outer_diam_in: toIn(rOutU * 2)
        },
        meta: {
            capH_in: toIn(meta.capH),
            bodyLen_in: toIn(meta.bodyLen),
            rOuter_in: toIn(meta.rOuter),
            yFace_in: toIn(meta.yFace),
            notes: "Issu du modèle paramétrique; tolérances à appliquer dans NX."
        },
        state: {
            extend_ratio: spec.extend_ratio,
            extended_len_in: d.extended_len_in,
            retracted_len_in: d.retracted_len_in
        },
        material: {
            name: spec.material_name || "Acier (A36)",
            density_kg_m3: spec.material_density_kg_m3 ?? 7850,
            color_rgb: spec.color_rgb
        },
        mounting: {
            base: acc.base_clevis ? "clevis" :
                acc.base_trunnion ? "trunnion" :
                    "none", // cross_tube pas encore piloté par un flag UI
            rod_end: acc.rod_clevis ? "clevis" : (acc.rod_eye ? "eye" : "none"),
            pin_in: spec.pin_in || undefined
        },
        ports: {
            npt: !!acc.port_npt,
            orb_90: !!acc.ports_orb_90,
            sae_flange: false // pas d’interrupteur dédié dans l’UI actuelle
        },
        axes: {
            axis_along_cylinder: "Y",
            origin: "world_0_0_0",
            note: "Rod positive Y, body centered"
        },
        features: featuresArr
    };
    return payload;
}
export function downloadJSON(filename, obj) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 0);
}
export function exportNXJSON(spec, acc, meta) {
    if (!meta) {
        alert("Export NX impossible: meta manquante. Lance d’abord un rebuild.");
        return;
    }
    const payload = buildNXPayload(spec, acc, meta);
    const s = spec;
    const fname = `UC-${s.series}-${s.bore_in}in-rod${s.rod_in}in-stk${s.stroke_in}in.json`.replace(/\s+/g, "");
    downloadJSON(fname, payload);
}
export function savePreset(spec, acc, name) {
    const suggested = `${spec.series}-${spec.bore_in}x${spec.rod_in}-${spec.stroke_in}`;
    const final = (name ?? prompt("Nom du preset :", suggested) ?? "").trim();
    if (!final)
        return;
    const store = JSON.parse(localStorage.getItem(PRESET_KEY) || "[]");
    const entry = { name: final, saved_at: new Date().toISOString(), spec: { ...spec }, accessories: { ...acc } };
    const idx = store.findIndex(p => p.name.toLowerCase() === final.toLowerCase());
    if (idx >= 0)
        store[idx] = entry;
    else
        store.push(entry);
    localStorage.setItem(PRESET_KEY, JSON.stringify(store));
    alert(`Preset "${final}" sauvegardé.`);
}
// Hook UI: attach les boutons par ID, en lisant l’état via callbacks
export function initExportUI(getters) {
    const bSave = document.getElementById("btnSavePreset");
    if (bSave && !bSave.dataset.bound) {
        bSave.dataset.bound = "1";
        bSave.addEventListener("click", () => savePreset(getters.getSpec(), getters.getAcc()));
    }
    const bExport = document.getElementById("btnExportJSON");
    if (bExport && !bExport.dataset.bound) {
        bExport.dataset.bound = "1";
        bExport.addEventListener("click", () => exportNXJSON(getters.getSpec(), getters.getAcc(), getters.getMeta()));
    }
}
