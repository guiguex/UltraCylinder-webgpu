import { build, updateRod } from "./parts.js";
import { derived as computeDerived, SERIES_UI, MATERIALS, getBores, getDefaultRodFor } from "./models.front.js";
import { initExportUI } from "./export.js";
import "./api.js";
const api = window.UCAPI;
const $ = (q) => document.querySelector(q);
const clamp01 = (x) => Math.max(0, Math.min(1, Number(x || 0)));
const IN2U = 0.4;
const DB = {
    series_db: { HC: { bores_in: [1.5, 2, 2.5, 3, 4] }, HD: { bores_in: [2, 2.5, 3, 4, 5] } },
    materials: { "Acier (A36)": 7850, "Alu (6061-T6)": 2700, "Inox (304)": 8000 }
};
const S = {
    spec: {
        series: "HC", bore_in: 2.0, rod_in: 1.0, stroke_in: 24, extend_ratio: 0.35,
        color_rgb: [0.06, 0.30, 0.60], material_name: "Acier (A36)", material_density_kg_m3: 7850,
        port: "NPT", pin_in: 0.75, work_pressure_psi: 2000, rod_internal_allow_in: 0
    },
    acc: { port_npt: false, ports_orb_90: false, sensor_top: false, base_clevis: false, base_trunnion: false, rod_eye: false, rod_clevis: false },
    meshes: {}, engine: null, scene: null, camera: null, shadowGen: null
};
function rgbFloatToHex([r, g, b]) { const n = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0"); return "#" + n(r) + n(g) + n(b); }
function hexToRgbFloat(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m)
    return [0.06, 0.3, 0.6]; const v = parseInt(m[1], 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; }
function renderDerived() {
    const d = computeDerived(S.spec);
    $("#derived").textContent =
        `Surface piston     : ${d.piston_area_in2.toFixed(2)} in²
Surface annulaire  : ${d.annulus_area_in2.toFixed(2)} in²
Force extension    : ${Math.round(d.force_extend_lb).toLocaleString()} lbf
Force rétraction   : ${Math.round(d.force_retract_lb).toLocaleString()} lbf
Longueur rétractée : ${d.retracted_len_in.toFixed(2)}"
Longueur étendue   : ${d.extended_len_in.toFixed(2)}"
Volume matière     : ${d.volume_m3.toFixed(5)} m³
Poids estimé       : ${d.mass_lb.toFixed(1)} lb (${d.mass_kg.toFixed(1)} kg)`;
    updateDimHud();
}
function updateHUD() {
    const s = S.spec;
    $("#hud").textContent = `${s.series} | Bore ${s.bore_in.toFixed(2)}"  Rod ${s.rod_in.toFixed(2)}"  Stroke ${s.stroke_in.toFixed(2)}"`;
}
function updatePortPinWp() {
    const s = S.spec;
    const port = s.port || "—";
    const pin = s.pin_in ? `${s.pin_in.toFixed(3)}"` : "—";
    const wp = s.work_pressure_psi ? `${s.work_pressure_psi} psi` : "—";
    $("#portPinWp").textContent = `${port}  |  pin ${pin}  |  ${wp}`;
}
function updateDimHud() {
    const hud = document.getElementById("dimHud");
    if (!hud)
        return;
    const d = computeDerived(S.spec);
    const ext = S.spec.extend_ratio * S.spec.stroke_in;
    const boreU = S.spec.bore_in * IN2U;
    const wallU = Math.max(0.18, boreU * 0.12);
    const rOutU = boreU + wallU;
    const width_in = (rOutU * 2) / IN2U;
    hud.innerHTML = `
    <div><strong>Extension</strong> ${ext.toFixed(2)} in</div>
    <div><strong>Longueur actuelle</strong> ${(d.retracted_len_in + ext).toFixed(2)} in</div>
    <div><strong>Largeur ext.</strong> ${width_in.toFixed(2)} in</div>
    <div><strong>Poids</strong> ${d.mass_lb.toFixed(1)} lb (${d.mass_kg.toFixed(1)} kg)</div>
    <div><strong>Forces</strong> +${Math.round(d.force_extend_lb).toLocaleString()} / -${Math.round(d.force_retract_lb).toLocaleString()} lbf</div>
  `;
}
function fillSeries() {
    const sel = document.querySelector("#series");
    sel.innerHTML = "";
    Object.keys(SERIES_UI).forEach(name => {
        const o = document.createElement("option");
        o.value = name;
        o.textContent = name;
        sel.appendChild(o);
    });
    sel.value = S.spec.series;
}
function fillBores() {
    const bores = getBores(S.spec.series);
    const sel = document.querySelector("#bore");
    sel.innerHTML = "";
    bores.forEach((b) => {
        const o = document.createElement("option");
        o.value = String(b);
        o.textContent = `${b.toFixed(2)}"`;
        sel.appendChild(o);
    });
    // choisit l’alésage UI le plus proche de l’actuel
    const cur = S.spec.bore_in;
    const closest = (bores.length ? bores.reduce((a, b) => Math.abs(b - cur) < Math.abs(a - cur) ? b : a, bores[0]) : cur);
    sel.value = String(closest);
}
function fillMaterials() {
    const sel = document.getElementById("mat");
    sel.innerHTML = "";
    Object.keys(MATERIALS).forEach((k) => {
        const o = document.createElement("option");
        o.value = k;
        o.textContent = k;
        sel.appendChild(o);
    });
    sel.value = S.spec.material_name || "Acier (A36)";
    const rhoInput = document.getElementById("rho");
    const rhoDefault = MATERIALS[sel.value] ?? 7850;
    rhoInput.value = String(S.spec.material_density_kg_m3 ?? rhoDefault);
}
function bindUI() {
    document.getElementById("series").addEventListener("change", (e) => {
        const nextSeries = e.target.value;
        S.spec.series = nextSeries;
        fillBores(); // recharge la liste d’alésages
        const bore = parseFloat(document.getElementById("bore").value);
        S.spec.rod_in = getDefaultRodFor(nextSeries, bore, S.spec.rod_in); // optionnel : proposer une tige par défaut
        rebuild();
    });
    document.getElementById("bore").addEventListener("change", (e) => {
        const bore = parseFloat(e.target.value);
        S.spec.bore_in = bore;
        S.spec.rod_in = getDefaultRodFor(S.spec.series, bore, S.spec.rod_in); // optionnel
        rebuild();
    });
    const onNum = (sel, fn) => {
        const el = document.querySelector(sel);
        const h = (e) => fn(parseFloat(e.target.value || "0"));
        el.addEventListener("input", h);
    };
    onNum("#stroke", v => { S.spec.stroke_in = v; rebuild(); });
    onNum("#rod", v => { S.spec.rod_in = v; rebuild(); });
    onNum("#rho", v => { S.spec.material_density_kg_m3 = v; renderDerived(); });
    onNum("#rod_allow", v => { S.spec.rod_internal_allow_in = v; rebuild(); });
    if (!S.view || !S.view.framedOnce) {
        if (!S.view)
            S.view = {};
        S.view.framedOnce = true;
        fitCameraToAssembly();
    }
    {
        const el = document.getElementById('extend');
        const out = document.getElementById('extendOut');
        const clamp01 = (x) => Math.max(0, Math.min(1, x));
        const setOut = (v) => { if (out)
            out.textContent = v.toFixed(3); };
        el.addEventListener('input', e => setOut(clamp01(parseFloat(e.currentTarget.value))));
        el.addEventListener('change', e => {
            const v = clamp01(parseFloat(e.currentTarget.value));
            S.spec.extend_ratio = v;
            updateMeshes();
            renderDerived();
            setOut(v);
        });
    }
    $("#color").addEventListener("input", (e) => { S.spec.color_rgb = hexToRgbFloat(e.target.value); applyPaintColor(); });
    $("#color").addEventListener("change", (e) => { S.spec.color_rgb = hexToRgbFloat(e.target.value); applyPaintColor(); });
    ["port_npt", "ports_orb_90", "sensor_top", "base_clevis", "base_trunnion", "rod_eye", "rod_clevis"].forEach(k => {
        const el = document.getElementById("acc_" + k);
        if (!el)
            return;
        el.addEventListener("change", () => {
            if (k === "base_clevis" && el.checked) {
                S.acc.base_trunnion = false;
                const b = document.getElementById("acc_base_trunnion");
                if (b)
                    b.checked = false;
            }
            if (k === "base_trunnion" && el.checked) {
                S.acc.base_clevis = false;
                const b = document.getElementById("acc_base_clevis");
                if (b)
                    b.checked = false;
            }
            if (k === "rod_eye" && el.checked) {
                S.acc.rod_clevis = false;
                const b = document.getElementById("acc_rod_clevis");
                if (b)
                    b.checked = false;
            }
            if (k === "rod_clevis" && el.checked) {
                S.acc.rod_eye = false;
                const b = document.getElementById("acc_rod_eye");
                if (b)
                    b.checked = false;
            }
            S.acc[k] = el.checked;
            updateAccessoriesVisibility();
        });
    });
    document.getElementById("mat").addEventListener("change", (e) => {
        const name = e.target.value;
        S.spec.material_name = name;
        const rho = MATERIALS[name] ?? S.spec.material_density_kg_m3 ?? 7850;
        document.getElementById("rho").value = String(rho);
        S.spec.material_density_kg_m3 = rho;
        renderDerived();
    });
    initExportUI({
        getSpec: () => S.spec,
        getAcc: () => S.acc,
        getMeta: () => S.meta
    });
}
function initScene() {
    const canvas = document.getElementById("babylonCanvas");
    const engine = new BABYLON.Engine(canvas, true, { antialias: true, premultipliedAlpha: false });
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(1, 1, 1, 1);
    scene.imageProcessingConfiguration.toneMappingEnabled = true;
    scene.imageProcessingConfiguration.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
    scene.imageProcessingConfiguration.exposure = 1.1;
    const cam = new BABYLON.ArcRotateCamera("cam", -Math.PI / 2.6, 1.05, 40, new BABYLON.Vector3(0, 0, 0), scene);
    cam.upVector = BABYLON.Vector3.Up();
    cam.allowUpsideDown = false;
    cam.useCtrlForPanning = true;
    cam.panningAxis = new BABYLON.Vector3(1, 0, 1);
    cam.inputs.attached.pointers.buttons = [0, 2, 1];
    cam.inputs.attached.pointers.angularSensibilityX = 700;
    cam.inputs.attached.pointers.angularSensibilityY = 700;
    cam.lowerBetaLimit = 0.05;
    cam.upperBetaLimit = Math.PI - 0.05;
    cam.lowerRadiusLimit = 5;
    cam.upperRadiusLimit = 200;
    cam.wheelDeltaPercentage = 0.03;
    cam.attachControl(canvas, true);
    const hlight = new BABYLON.HemisphericLight("h", new BABYLON.Vector3(0.2, 1, 0.3), scene);
    hlight.intensity = 0.85;
    const dlight = new BABYLON.DirectionalLight("d", new BABYLON.Vector3(-0.5, -1, -0.5), scene);
    dlight.intensity = 0.7;
    try {
        scene.environmentTexture = BABYLON.CubeTexture.CreateFromPrefilteredData("./env/environment.env", scene);
    }
    catch { }
    scene.createDefaultEnvironment({ createGround: false, skyboxSize: 200, skyboxColor: new BABYLON.Color4(0, 0, 0, 0) });
    const sg = new BABYLON.ShadowGenerator(2048, dlight);
    sg.usePercentageCloserFiltering = true;
    S.engine = engine;
    S.scene = scene;
    S.camera = cam;
    S.shadowGen = sg;
    window.addEventListener("resize", () => engine.resize());
    engine.runRenderLoop(() => scene.render());
}
function rebuild() {
    if (S.meshes?.assembly) {
        try {
            S.meshes.assembly.dispose();
        }
        catch { }
    }
    S.meshes = {};
    const scene = S.scene;
    const { assembly, body, rod, eye, meta } = build(scene, S.spec);
    S.meshes = { assembly, body, rod, eye };
    if (S.meshes.eye)
        showNode(S.meshes.eye, false);
    S.meta = meta;
    const [r, g, b] = S.spec.color_rgb;
    const steelPBR = new BABYLON.PBRMaterial("steelPBR", scene);
    steelPBR.albedoColor = new BABYLON.Color3(0.72, 0.76, 0.80);
    steelPBR.metallic = 1.0;
    steelPBR.roughness = 0.10;
    // acier brossé
    steelPBR.anisotropy.isEnabled = true;
    steelPBR.anisotropy.intensity = 0.3;
    steelPBR.anisotropy.direction = new BABYLON.Vector2(1, 0);
    steelPBR.environmentIntensity = 1.0;
    const paintPBR = new BABYLON.PBRMaterial("paintPBR", scene);
    paintPBR.albedoColor = new BABYLON.Color3(r, g, b);
    paintPBR.metallic = 0.0; // diélectrique
    paintPBR.roughness = 0.35;
    paintPBR.clearCoat.isEnabled = true;
    paintPBR.clearCoat.intensity = 1.0;
    paintPBR.clearCoat.roughness = 0.05;
    paintPBR.clearCoat.indexOfRefraction = 1.5;
    paintPBR.environmentIntensity = 1.0;
    // ===== Appliquer aux pièces principales (écrase StandardMaterial de parts.js) =====
    if (body)
        body.material = paintPBR;
    if (rod)
        rod.material = steelPBR;
    if (eye)
        eye.material = steelPBR;
    const sg = S.shadowGen;
    const sceneU = scene;
    // Matériaux PBR dédiés
    const steel = (() => {
        const m = new BABYLON.PBRMaterial("steel", scene);
        m.albedoColor = new BABYLON.Color3(0.72, 0.76, 0.80);
        m.metallic = 1;
        m.roughness = 0.07;
        return m;
    })();
    const bronze = (() => {
        const m = new BABYLON.PBRMaterial("bronze", scene);
        m.albedoColor = new BABYLON.Color3(0.78, 0.55, 0.24);
        m.metallic = 1;
        m.roughness = 0.25;
        return m;
    })();
    const black = (() => {
        const m = new BABYLON.PBRMaterial("blackox", scene);
        m.albedoColor = new BABYLON.Color3(0.07, 0.07, 0.07);
        m.metallic = 0.6;
        m.roughness = 0.35;
        return m;
    })();
    const boreU = S.spec.bore_in * IN2U;
    const rOut = meta.rOuter;
    const capH = meta.capH;
    const bodyL = meta.bodyLen;
    const pinU = ((S.spec.pin_in || 0) > 0 ? S.spec.pin_in : (S.spec.bore_in <= 4 ? 1.0 : 1.25)) * IN2U;
    const addCaster = (m) => { if (!m)
        return; m.receiveShadows = true; if (sg)
        sg.addShadowCaster(m); };
    const setParent = (m) => { if (!m)
        return; m.parent = assembly; };
    // helpers
    function hexPrism(name, acrossFlat, h) {
        // cylindre 6 pans (diamètre “circonscrit” = AF / cos(π/6))
        const D = acrossFlat / Math.cos(Math.PI / 6);
        const m = BABYLON.MeshBuilder.CreateCylinder(name, { diameter: D, tessellation: 6, height: h }, sceneU);
        m.material = steel;
        return m;
    }
    function ringCyl(name, h, rOut, rIn, mat) {
        const o = BABYLON.MeshBuilder.CreateCylinder(name + "_o", { height: h, diameter: rOut * 2, tessellation: 48 }, sceneU);
        const i = BABYLON.MeshBuilder.CreateCylinder(name + "_i", { height: h + 0.001, diameter: Math.max(0.001, rIn * 2), tessellation: 48 }, sceneU);
        const m = BABYLON.CSG.FromMesh(o).subtract(BABYLON.CSG.FromMesh(i)).toMesh(name, mat, sceneU);
        o.dispose();
        i.dispose();
        return m;
    }
    function tubeBend90(name, R, r) {
        // coude 90° : tube extrudé sur quart de cercle (tube = CreateTube)
        const pts = [];
        for (let i = 0; i <= 18; i++) {
            const a = (Math.PI / 2) * (i / 18);
            pts.push(new BABYLON.Vector3(R * Math.cos(a), 0, R * Math.sin(a)));
        }
        const m = BABYLON.MeshBuilder.CreateTube(name, { path: pts, radius: r, tessellation: 24 }, sceneU);
        m.material = steel;
        return m;
    }
    // ---------- BASE : CLEVIS
    const baseClevis = new BABYLON.TransformNode("baseClevis", sceneU);
    (function () {
        const lugT = rOut * 0.35, jawW = rOut * 0.95, jawH = rOut * 0.38;
        const gap = rOut * 0.55, pinR = Math.max(pinU * 0.5, rOut * 0.20);
        const left = BABYLON.MeshBuilder.CreateBox("bcL", { width: jawW, height: jawH, depth: lugT }, sceneU);
        const right = left.clone("bcR");
        left.position.x = -gap * 0.5 - lugT * 0.5;
        right.position.x = +gap * 0.5 + lugT * 0.5;
        const pin = BABYLON.MeshBuilder.CreateCylinder("bcPin", { height: gap + lugT * 2, diameter: pinR * 2, tessellation: 32 }, sceneU);
        pin.rotation.z = Math.PI / 2;
        [left, right, pin].forEach(m => { m.material = steel; addCaster(m); m.parent = baseClevis; });
        baseClevis.parent = assembly;
        baseClevis.position.y = -bodyL / 2 - capH * 0.75;
    })();
    // ---------- BASE : CROSS-TUBE
    const baseCrossTube = new BABYLON.TransformNode("baseCrossTube", sceneU);
    (function () {
        const rOutT = rOut * 0.46, rInT = Math.max(rOut * 0.20, pinU * 0.55), lenT = rOut * 1.30;
        const tube = ringCyl("ctTube", lenT, rOutT, rInT, steel);
        tube.rotation.z = Math.PI / 2;
        tube.parent = baseCrossTube;
        addCaster(tube);
        baseCrossTube.parent = assembly;
        baseCrossTube.position.y = -bodyL / 2 - capH * 0.6;
    })();
    // ---------- BASE : TRUNNION (collier + deux tourillons)
    const baseTrunnion = new BABYLON.TransformNode("baseTrunnion", sceneU);
    (function () {
        const collar = ringCyl("trCollar", rOut * 0.8, rOut * 1.15, rOut * 0.85, steel);
        const stubL = BABYLON.MeshBuilder.CreateCylinder("trL", { height: rOut * 1.2, diameter: rOut * 0.70, tessellation: 32 }, sceneU);
        const stubR = stubL.clone("trR");
        stubL.rotation.z = Math.PI / 2;
        stubR.rotation.z = Math.PI / 2;
        stubL.position.x = -rOut * 1.2;
        stubR.position.x = +rOut * 1.2;
        [collar, stubL, stubR].forEach(m => { m.parent = baseTrunnion; addCaster(m); m.material = steel; });
        baseTrunnion.parent = assembly;
        baseTrunnion.position.y = -bodyL * 0.05; // ~centre gravité
    })();
    // ---------- ROD : CLEVIS
    const rodClevis = new BABYLON.TransformNode("rodClevis", sceneU);
    (function () {
        const lugT = rOut * 0.28, jawW = rOut * 0.80, jawH = rOut * 0.32;
        const gap = rOut * 0.65, pinR = Math.max(pinU * 0.45, rOut * 0.16);
        const left = BABYLON.MeshBuilder.CreateBox("rcL", { width: jawW, height: jawH, depth: lugT }, sceneU);
        const right = left.clone("rcR");
        left.position.x = -gap * 0.5 - lugT * 0.5;
        right.position.x = +gap * 0.5 + lugT * 0.5;
        const pin = BABYLON.MeshBuilder.CreateCylinder("rcPin", { height: gap + lugT * 2, diameter: pinR * 2, tessellation: 32 }, sceneU);
        pin.rotation.z = Math.PI / 2;
        [left, right, pin].forEach(m => { m.material = steel; addCaster(m); m.parent = rodClevis; });
        rodClevis.parent = assembly;
    })();
    // ---------- ROD : Œil disque + bague bronze
    const rodEyeReal = new BABYLON.TransformNode("rodEyeReal", sceneU);
    (function () {
        // Dimensionné selon la TIGE (rodU) et le PIN (pinU), pas selon le fût
        const rodU = S.spec.rod_in * IN2U;
        const ro = Math.max(rodU * 1.65, pinU * 0.95); // rayon extérieur cible
        const ri = Math.max(rodU * 0.80, pinU * 0.70); // rayon intérieur (pour l’insert)
        const t = Math.max(rodU * 1.00, rOut * 0.40); // épaisseur (axe de la tige)
        const eye = ringCyl("rodEye", t, ro, ri, steel);
        eye.parent = rodEyeReal;
        addCaster(eye);
        const bush = BABYLON.MeshBuilder.CreateCylinder("rodBush", { height: t * 0.9, diameter: ri * 1.6, tessellation: 32 }, sceneU);
        bush.parent = rodEyeReal;
        bush.material = bronze;
        // rattachement + méta pour redimensionnement dynamique
        rodEyeReal.parent = assembly;
        rodEyeReal.metadata = { ro0: ro, t0: t };
    })();
    showNode(rodEyeReal, false); // éteint le groupe par défaut
    // ---------- PORT : bossage NPT + hex
    const portNPT = new BABYLON.TransformNode("portNPT", sceneU);
    (function () {
        const boss = BABYLON.MeshBuilder.CreateCylinder("nptBoss", { height: rOut * 0.55, diameter: rOut * 0.44, tessellation: 48 }, sceneU);
        boss.rotation.x = Math.PI / 2;
        boss.material = steel;
        boss.parent = portNPT;
        addCaster(boss);
        const hex = hexPrism("nptHex", rOut * 0.42, rOut * 0.18);
        hex.rotation.x = Math.PI / 2;
        hex.position.z = +rOut * 0.28;
        hex.parent = portNPT;
        addCaster(hex);
        portNPT.parent = assembly;
        portNPT.position = new BABYLON.Vector3(rOut * 1.05, +bodyL / 2 - capH * 0.25, 0);
    })();
    // ---------- PORT : ORB 90° (nez ORB + joint torique + coude + sortie)
    const portsOrb90 = new BABYLON.TransformNode("portsOrb90", sceneU);
    (function () {
        const orbHex = hexPrism("orbHex", rOut * 0.50, rOut * 0.18);
        const oring = BABYLON.MeshBuilder.CreateTorus("orbOring", { diameter: rOut * 0.48, thickness: rOut * 0.06, tessellation: 32 }, sceneU);
        oring.material = black;
        const elbow = tubeBend90("orbElbow", rOut * 0.55, rOut * 0.14);
        const outHex = hexPrism("orbOutHex", rOut * 0.46, rOut * 0.16);
        [orbHex, oring, elbow, outHex].forEach(m => { m.parent = portsOrb90; addCaster(m); });
        oring.position.x = +rOut * 0.18;
        elbow.position.x = +rOut * 0.35;
        elbow.position.z = 0;
        outHex.position.x = +rOut * 0.55;
        outHex.position.z = +rOut * 0.55;
        outHex.rotation.y = Math.PI / 2;
        portsOrb90.parent = assembly;
        portsOrb90.position = new BABYLON.Vector3(0, +bodyL / 2 - capH * 0.22, rOut * 0.95);
    })();
    // ---------- PORT : SAE 4-boulons (flange carrée)
    const portSAEFlange = new BABYLON.TransformNode("portSAEFlange", sceneU);
    (function () {
        const a = rOut * 0.9, t = rOut * 0.18;
        const plate = BABYLON.MeshBuilder.CreateBox("saePlate", { width: a, height: t, depth: a }, sceneU);
        plate.material = steel;
        plate.parent = portSAEFlange;
        addCaster(plate);
        portSAEFlange.parent = assembly;
        portSAEFlange.position = new BABYLON.Vector3(-rOut * 1.05, +bodyL / 2 - capH * 0.22, 0);
    })();
    // ---------- CAPTEUR M12 sur tête
    const sensorTop = new BABYLON.TransformNode("sensorTop", sceneU);
    (function () {
        const r = rOut * 0.16;
        const body = BABYLON.MeshBuilder.CreateCylinder("sensBody", { height: rOut * 0.35, diameter: r * 2, tessellation: 32 }, sceneU);
        const ring = BABYLON.MeshBuilder.CreateCylinder("sensNut", { height: rOut * 0.06, diameter: r * 2.3, tessellation: 6 }, sceneU);
        body.parent = sensorTop;
        ring.parent = sensorTop;
        body.material = steel;
        ring.material = steel;
        sensorTop.parent = assembly;
        sensorTop.position = new BABYLON.Vector3(0, +bodyL / 2 + capH * 0.25, -rOut * 0.9);
        [body, ring].forEach(addCaster);
    })();
    const greaseZerk = new BABYLON.TransformNode("greaseZerk", sceneU);
    (function () {
        // géo
        const shank = BABYLON.MeshBuilder.CreateCylinder("gzShank", { height: rOut * 0.18, diameter: rOut * 0.16, tessellation: 24 }, sceneU);
        const tip = BABYLON.MeshBuilder.CreateCylinder("gzTip", { height: rOut * 0.10, diameterTop: rOut * 0.04, diameterBottom: rOut * 0.10, tessellation: 24 }, sceneU);
        [shank, tip].forEach(m => { m.parent = greaseZerk; m.material = steel; addCaster(m); });
        tip.position.y = +rOut * 0.14;
        // → variables locales DÉFINIES ici
        const phiGZ = -3 * Math.PI / 4; // 225° autour du fût
        const yGZ = -bodyL * 0.12; // position axiale
        const rSurf = rOut * 1.002; // léger débord
        greaseZerk.position.set(rSurf * Math.cos(phiGZ), yGZ, rSurf * Math.sin(phiGZ));
        greaseZerk.rotation.x = Math.PI / 2; // axe perpendiculaire au fût
        greaseZerk.rotation.y = phiGZ;
        greaseZerk.parent = assembly;
    })();
    // ----- rattachement, masquage initial
    Object.assign(S.meshes, {
        baseClevis, baseTrunnion, baseCrossTube,
        rodClevis, rodEyeReal, portNPT, portsOrb90, portSAEFlange, sensorTop, greaseZerk
    });
    // IMPORTANT : TransformNode → éteindre récursivement
    [baseClevis, baseTrunnion, baseCrossTube, rodClevis,
        rodEyeReal, portNPT, portsOrb90, portSAEFlange, sensorTop, greaseZerk]
        .forEach((n) => n && showNode(n, false));
    assembly.rotation.x = Math.PI / 2;
    S.meta = meta;
    //updateMeshes();
    updateAccessoriesVisibility();
    updateHUD();
    updatePortPinWp();
    renderDerived();
    updateDimHud();
    document.getElementById("stroke").value = S.spec.stroke_in.toFixed(2);
    document.getElementById("rod").value = S.spec.rod_in.toFixed(3);
    document.getElementById('extend').value = S.spec.extend_ratio.toFixed(3);
    document.getElementById('extendOut').textContent = S.spec.extend_ratio.toFixed(3);
    document.getElementById("color").value = rgbFloatToHex(S.spec.color_rgb);
    applyPaintColor();
    if (!S.view?.framedOnce) {
        S.view = S.view || {};
        S.view.framedOnce = true;
        fitCameraToAssembly();
    }
}
function applyPaintColor() {
    const body = S.meshes?.body;
    if (!body)
        return;
    const [r, g, b] = S.spec.color_rgb || [0.06, 0.30, 0.60];
    const setCol = (m) => {
        if (!m)
            return;
        if (m.albedoColor && typeof m.albedoColor.set === "function")
            m.albedoColor.set(r, g, b);
        else if (m.diffuseColor && typeof m.diffuseColor.set === "function")
            m.diffuseColor.set(r, g, b);
    };
    const mat = body.material;
    if (!mat)
        return;
    // Cas 1: matériau simple
    if (!("subMaterials" in mat)) {
        setCol(mat);
        return;
    }
    // Cas 2: MultiMaterial → applique aux sous-matériaux “peinture”
    const subs = (mat.subMaterials || []);
    subs.forEach(sm => setCol(sm));
}
function updateMeshes() {
    const { rod, eye } = S.meshes;
    if (!rod || !eye)
        return;
    rod.position.x = 0;
    rod.position.z = 0;
    eye.position.x = 0;
    eye.position.z = 0;
    rod.rotation.x = rod.rotation.y = rod.rotation.z = 0;
    eye.rotation.x = eye.rotation.y = eye.rotation.z = 0;
    updateRod({ rod, eye }, S.meta, S.spec);
    const rodHalf = rod.getBoundingInfo().boundingBox.extendSize.y;
    const eyeHalf = eye.getBoundingInfo().boundingBox.extendSize.y;
    const yEnd = rod.position.y + rodHalf + (eyeHalf * 0.6);
    const M = S.meshes;
    if (M.rodClevis)
        M.rodClevis.position.y = yEnd;
    if (M.rodEyeReal) {
        const bbEye = eye.getBoundingInfo().boundingBox.extendSize;
        const ro0 = M.rodEyeReal.metadata?.ro0 || 1;
        const t0 = M.rodEyeReal.metadata?.t0 || 1;
        const targetOuter = bbEye.x;
        const targetThick = bbEye.y * 2;
        const sx = targetOuter / ro0;
        const sy = targetThick / t0;
        M.rodEyeReal.scaling = new BABYLON.Vector3(sx, sy, sx);
        M.rodEyeReal.position.y = yEnd;
    }
    updateDimHud();
}
function showNode(node, on) {
    if (!node)
        return;
    if (typeof node.getClassName === "function" && node.getClassName() === "TransformNode") {
        node.setEnabled(!!on);
        const kids = node.getChildMeshes ? node.getChildMeshes() : [];
        kids.forEach((m) => m.setEnabled(!!on));
    }
    else if (node.setEnabled)
        node.setEnabled(!!on);
    else if ("isVisible" in node)
        node.isVisible = !!on;
}
function updateAccessoriesVisibility() {
    const a = S.acc, M = S.meshes;
    showNode(M.rodEyeReal, !!a.rod_eye && !a.rod_clevis);
    showNode(M.rodClevis, !!a.rod_clevis && !a.rod_eye);
    showNode(M.eye, false);
    showNode(M.baseClevis, !!a.base_clevis && !a.base_trunnion);
    showNode(M.baseTrunnion, !!a.base_trunnion && !a.base_clevis);
    showNode(M.portNPT, !!a.port_npt);
    showNode(M.portsOrb90, !!a.ports_orb_90);
    showNode(M.sensorTop, !!a.sensor_top);
    updateMeshes();
    renderDerived();
    updateDimHud();
}
function fitCameraToAssembly(margin = 1.6) {
    const node = S.meshes.assembly;
    if (!node)
        return;
    const meshes = node.getChildMeshes ? node.getChildMeshes() : [];
    if (!meshes.length)
        return;
    const min = new BABYLON.Vector3(+Infinity, +Infinity, +Infinity);
    const max = new BABYLON.Vector3(-Infinity, -Infinity, -Infinity);
    meshes.forEach((m) => {
        m.computeWorldMatrix(true);
        m.refreshBoundingInfo(true);
        const bi = m.getBoundingInfo();
        const bmin = bi.boundingBox.minimumWorld;
        const bmax = bi.boundingBox.maximumWorld;
        min.x = Math.min(min.x, bmin.x);
        min.y = Math.min(min.y, bmin.y);
        min.z = Math.min(min.z, bmin.z);
        max.x = Math.max(max.x, bmax.x);
        max.y = Math.max(max.y, bmax.y);
        max.z = Math.max(max.z, bmax.z);
    });
    const center = min.add(max).scale(0.5);
    const ext = max.subtract(min).scale(0.5);
    const radius = Math.max(ext.x, ext.y, ext.z);
    S.camera.setTarget(center);
    S.camera.radius = Math.max(10, radius * margin);
}
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
function spin(input, delta) {
    const val = parseFloat(input.value || "0");
    const min = input.min === "" ? -Infinity : parseFloat(input.min);
    const max = input.max === "" ? Infinity : parseFloat(input.max);
    const next = clamp(val + delta, isFinite(min) ? min : -Infinity, isFinite(max) ? max : Infinity);
    const decs = Math.max((input.step.split(".")[1]?.length || 0), 3);
    input.value = String(Number(next.toFixed(decs)));
    input.dispatchEvent(new Event("input", { bubbles: true }));
}
function setupStepper(group) {
    if (group.dataset.stepperBound === "1")
        return;
    group.dataset.stepperBound = "1";
    const input = group.querySelector('input[type="number"]');
    if (!input)
        return;
    group.querySelectorAll(".step").forEach((btn) => {
        const delta = parseFloat(btn.dataset.delta ?? "1");
        let t = null;
        const stepOnce = () => spin(input, delta);
        const stop = () => {
            if (t !== null) {
                window.clearInterval(t);
                t = null;
            }
            input.dispatchEvent(new Event("change", { bubbles: true }));
        };
        btn.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            btn.setPointerCapture(e.pointerId);
            stepOnce();
            t = window.setInterval(stepOnce, 120);
        });
        btn.addEventListener("pointerup", stop);
        btn.addEventListener("pointerleave", stop);
        btn.addEventListener("lostpointercapture", stop);
        btn.addEventListener("pointercancel", stop);
    });
    input.addEventListener("wheel", (e) => {
        e.preventDefault();
        const base = parseFloat(input.step || "1") || 1;
        const mult = e.shiftKey ? 5 : (e.altKey ? 0.25 : 1);
        const dir = e.deltaY < 0 ? 1 : -1;
        spin(input, dir * base * mult);
    }, { passive: false });
}
export function bindSteppers(root = document) {
    root.querySelectorAll(".input-stepper").forEach(setupStepper);
}
export function start() {
    fillSeries();
    fillBores();
    fillMaterials();
    bindUI();
    bindSteppers();
    initScene();
    ["port_npt", "ports_orb_90", "sensor_top", "base_clevis", "base_trunnion", "rod_eye", "rod_clevis"]
        .forEach(k => { S.acc[k] = false; const el = document.querySelector("#acc_" + k); if (el)
        el.checked = false; });
    rebuild();
}
