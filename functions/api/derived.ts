// functions/api/derived.ts — Cloudflare Pages Function
// Calcule les paramètres dérivés du spec courant.

const SERIES_DB: Record<string, { min_retracted_extra: number }> = {
  HTR: { min_retracted_extra: 10.25 },
  HTH: { min_retracted_extra: 11.0 },
  HCL: { min_retracted_extra: 10.0 },
  HBU: { min_retracted_extra: 9.5 },
};

const IN2_TO_M2 = 0.00064516;
const IN_TO_M = 0.0254;

interface CylinderSpec {
  series: string;
  bore_in: number;
  rod_in: number;
  stroke_in: number;
  work_pressure_psi?: number | null;
  material_density_kg_m3?: number;
  rod_internal_allow_in?: number;
}

interface AccState {
  [k: string]: boolean;
}

const g = globalThis as unknown as {
  __UC_STATE__?: { spec: CylinderSpec; acc: AccState };
};

export const onRequestGet: PagesFunction = async () => {
  const state = g.__UC_STATE__;
  const spec: CylinderSpec = state?.spec ?? {
    series: "HCL",
    bore_in: 2.0,
    rod_in: 1.125,
    stroke_in: 8.0,
    work_pressure_psi: null,
    material_density_kg_m3: 7850,
  };
  const acc: AccState = state?.acc ?? {};

  const area = (d_in: number) => Math.PI * (d_in / 2) * (d_in / 2);
  const piston_area_in2 = area(spec.bore_in);
  const annulus_area_in2 = Math.max(0, piston_area_in2 - area(spec.rod_in));
  const wp = spec.work_pressure_psi ?? 2000;

  const force_extend_lb = piston_area_in2 * wp;
  const force_retract_lb = annulus_area_in2 * wp;

  const extra = SERIES_DB[spec.series]?.min_retracted_extra ?? 10.0;
  const retracted_len_in = spec.stroke_in + extra;
  const extended_len_in = retracted_len_in + spec.stroke_in;

  const volume_m3 = piston_area_in2 * IN2_TO_M2 * (spec.stroke_in * IN_TO_M);
  const mass_kg = volume_m3 * (spec.material_density_kg_m3 ?? 7850);
  const mass_lb = mass_kg * 2.20462;

  const payload = {
    piston_area_in2,
    annulus_area_in2,
    force_extend_lb,
    force_retract_lb,
    retracted_len_in,
    extended_len_in,
    volume_m3,
    mass_kg,
    mass_lb,
  };

  return new Response(JSON.stringify(payload), {
    headers: {
      "Content-Type": "application/json;charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*",
    },
  });
};
