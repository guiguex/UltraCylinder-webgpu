// functions/api/state.ts — Cloudflare Pages Function
// État en mémoire (éphémère par instance). Suffisant pour la démo "light".

type RGB = [number, number, number];

interface CylinderSpec {
  series: string;
  bore_in: number;
  stroke_in: number;
  rod_in: number;
  work_pressure_psi?: number | null;
  extend_ratio: number;
  color_rgb: RGB;
  material_name: string;
  material_density_kg_m3: number;
  rod_internal_allow_in: number;
  port?: string;
  pin_in?: number;
}

interface AccState {
  port_npt: boolean;
  sensor_top: boolean;
  ports_orb_90: boolean;
  base_clevis: boolean;
  base_trunnion: boolean;
  rod_eye: boolean;
  rod_clevis: boolean;
}

const defaultSpec: CylinderSpec = {
  series: "HCL",
  bore_in: 2.0,
  stroke_in: 8.0,
  rod_in: 1.125,
  work_pressure_psi: null,
  extend_ratio: 0.25,
  color_rgb: [0.06, 0.3, 0.6],
  material_name: "Acier (A36)",
  material_density_kg_m3: 7850,
  rod_internal_allow_in: 0,
  port: "SAE #8",
  pin_in: 1.0,
};

const defaultAcc: AccState = {
  port_npt: false,
  sensor_top: false,
  ports_orb_90: false,
  base_clevis: false,
  base_trunnion: false,
  rod_eye: false,
  rod_clevis: false,
};

// Utilise `globalThis` pour partager l'état entre invocations de la même instance Workers.
// (Note : Workers peut recycler l'isolate; l'état sera réinitialisé.)
// Pour la prod, brancher KV / D1 ici.
const g = globalThis as unknown as {
  __UC_STATE__?: { spec: CylinderSpec; acc: AccState };
};
if (!g.__UC_STATE__) {
  g.__UC_STATE__ = { spec: { ...defaultSpec }, acc: { ...defaultAcc } };
}

function syncSeries(s: Partial<CylinderSpec>): CylinderSpec {
  const series = s.series ?? defaultSpec.series;
  const SERIES_DB: Record<string, { bores_in: number[]; wp_psi: number; rod_in: Record<number, number>; ports: Record<number, string>; pin_in: Record<number, number>; min_retracted_extra: number }> = {
    HTR: { wp_psi: 2500, bores_in: [2, 2.5, 3, 3.5, 4], rod_in: { 2: 1.125, 2.5: 1.25, 3: 1.375, 3.5: 1.5, 4: 1.75 }, ports: { 2: "SAE #6", 2.5: "SAE #8", 3: "SAE #8", 3.5: "SAE #8", 4: "SAE #8" }, pin_in: { 2: 1, 2.5: 1.125, 3: 1.125, 3.5: 1.125, 4: 1 }, min_retracted_extra: 10.25 },
    HTH: { wp_psi: 2500, bores_in: [3, 3.5, 4, 5], rod_in: { 3: 1.375, 3.5: 1.5, 4: 1.75, 5: 2 }, ports: { 3: "ORB", 3.5: "ORB", 4: "ORB", 5: "ORB" }, pin_in: { 3: 1.25, 3.5: 1.25, 4: 1.5, 5: 1.5 }, min_retracted_extra: 11 },
    HCL: { wp_psi: 3000, bores_in: [2, 2.5, 3, 3.5, 4], rod_in: { 2: 1.125, 2.5: 1.375, 3: 1.5, 3.5: 1.75, 4: 2 }, ports: { 2: "SAE #6", 2.5: "SAE #8", 3: "SAE #8", 3.5: "SAE #8", 4: "SAE #8" }, pin_in: { 2: 1, 2.5: 1, 3: 1, 3.5: 1.125, 4: 1 }, min_retracted_extra: 10 },
    HBU: { wp_psi: 3000, bores_in: [1.5, 2, 2.5, 3, 3.5, 4, 5], rod_in: { 1.5: 1, 2: 1.25, 2.5: 1.5, 3: 1.5, 3.5: 1.75, 4: 2, 5: 2.5 }, ports: { 1.5: "SAE #6", 2: "SAE #6", 2.5: "SAE #8", 3: "SAE #8", 3.5: "SAE #8", 4: "SAE #8", 5: "SAE #10" }, pin_in: { 1.5: 0.75, 2: 1, 2.5: 1, 3: 1, 3.5: 1.25, 4: 1.5, 5: 1.75 }, min_retracted_extra: 9.5 },
  };

  const S = SERIES_DB[series] ?? SERIES_DB.HCL;
  const bores = S.bores_in;
  const boreIn = s.bore_in ?? defaultSpec.bore_in;
  const closest = bores.reduce((a, b) => (Math.abs(b - boreIn) < Math.abs(a - boreIn) ? b : a), bores[0]);
  const rodMax = Math.max(closest - 0.25, 0.5);
  const rod = Math.max(0.25, Math.min(rodMax, s.rod_in ?? defaultSpec.rod_in));
  const stroke = Math.max(1, Math.min(120, s.stroke_in ?? defaultSpec.stroke_in));
  const extend = Math.max(0, Math.min(1, s.extend_ratio ?? defaultSpec.extend_ratio));
  const color = (s.color_rgb ?? defaultSpec.color_rgb).map((c) => Math.max(0, Math.min(1, c))) as RGB;
  const matFixed = (s.material_density_kg_m3 ?? defaultSpec.material_density_kg_m3);
  const materialFixed = Math.max(100, Math.min(30000, matFixed));
  const port = S.ports[closest] ?? null;
  const pin = S.pin_in[closest] ?? null;
  const wp = s.work_pressure_psi ?? S.wp_psi;

  return {
    series,
    bore_in: closest,
    stroke_in: stroke,
    rod_in: rod,
    work_pressure_psi: wp,
    extend_ratio: extend,
    color_rgb: color,
    material_name: s.material_name ?? defaultSpec.material_name,
    material_density_kg_m3: materialFixed,
    rod_internal_allow_in: Math.max(0, Math.min(120, s.rod_internal_allow_in ?? defaultSpec.rod_internal_allow_in)),
    port: port ?? undefined,
    pin_in: pin ?? undefined,
  };
}

const json = (data: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "Content-Type": "application/json;charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store",
      ...(init.headers ?? {}),
    },
  });

export const onRequestGet: PagesFunction = async () => {
  const { spec, acc } = g.__UC_STATE__!;
  return json({ spec, acc });
};

export const onRequestPost: PagesFunction = async ({ request }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  const prev = g.__UC_STATE__!.spec;
  const next = syncSeries(body ?? {});

  // Reset accessoires si la "famille" modèle change (série/bore/stroke/rod)
  const changedModel =
    next.series !== prev.series ||
    next.bore_in !== prev.bore_in ||
    next.stroke_in !== prev.stroke_in ||
    next.rod_in !== prev.rod_in;

  const ACC_OFF: AccState = {
    port_npt: false,
    sensor_top: false,
    ports_orb_90: false,
    base_clevis: false,
    base_trunnion: false,
    rod_eye: false,
    rod_clevis: false,
  };

  const prevAcc = g.__UC_STATE__!.acc;
  const baseAcc = changedModel && !body?.acc ? ACC_OFF : prevAcc;
  const nextAcc: AccState = { ...baseAcc, ...(body?.acc ?? {}) };

  // Exclusivités
  if (nextAcc.base_clevis && nextAcc.base_trunnion) nextAcc.base_trunnion = false;
  if (nextAcc.rod_eye && nextAcc.rod_clevis) nextAcc.rod_clevis = false;

  g.__UC_STATE__!.spec = next;
  g.__UC_STATE__!.acc = nextAcc;

  return json({ ok: true, spec: next, acc: nextAcc });
};

export const onRequestOptions: PagesFunction = async () =>
  new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
