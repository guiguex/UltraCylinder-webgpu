// D:\Applications\webapp\src\fe\models.front.ts
// extrait frontend SANS zod, pur TS/ESM
import type { Spec, Derived, Series } from "./global";

export const LB_PER_KG = 2.20462262185;
export const INCH = 0.0254;

// Matériaux (mêmes valeurs que backend)
export const MATERIALS: Record<string, number> = {
  "Acier (A36)": 7850.0,
  "Inox 304": 8000.0,
  "Aluminium 6061-T6": 2700.0,
  "Fonte ductile": 7100.0,
  "Personnalisé…": -1.0,
};

export const SERIES_UI: Record<Series, { bores_in: number[]; defaultRodFor?: (bore:number)=>number }> = {
  HC: { bores_in: [1.5, 2, 2.5, 3, 4],
        defaultRodFor: (b) => Math.min(2.375, Math.max(0.50, 0.50*b)) },
  HD: { bores_in: [2, 2.5, 3, 4, 5],
        defaultRodFor: (b) => Math.min(2.375, Math.max(0.625, 0.50*b)) },
};

// helpers
export const getBores = (series: Series): number[] =>
  SERIES_UI[series]?.bores_in ?? [];

export const getDefaultRodFor = (series: Series, bore: number, current?: number): number => {
  const f = SERIES_UI[series]?.defaultRodFor;
  return f ? f(bore) : (current ?? Math.min(2.375, Math.max(0.50, 0.50*bore)));
};

// Série DB (si série inconnue côté front, on retombe sur +10" de marge)
export const SERIES_DB: Record<string, { min_retracted_extra:number }> = {
  HTR: { min_retracted_extra: 1 },
  HTH: { min_retracted_extra: 11 },
  HCL: { min_retracted_extra: 10 },
  HBU: { min_retracted_extra: 12 },
  // alias UI existants (tes <select> utilisent HC/HD)
  HC:  { min_retracted_extra: 10 },
  HD:  { min_retracted_extra: 11 },
};

export function pistonAreaIn2(s: Spec){ return Math.PI * Math.pow(s.bore_in*0.5, 2); }
export function annulusAreaIn2(s: Spec){ return Math.max(0, pistonAreaIn2(s) - Math.PI * Math.pow(s.rod_in*0.5, 2)); }
export function forceExtendLb(s: Spec){ return pistonAreaIn2(s)  * (s.work_pressure_psi || 2000); }
export function forceRetractLb(s: Spec){ return annulusAreaIn2(s) * (s.work_pressure_psi || 2000); }

export function retractedLenIn(s: Spec){
  const extra = SERIES_DB[s.series]?.min_retracted_extra ?? 10.0;
  return s.stroke_in + extra;
}
export function extendedLenIn(s: Spec){ return retractedLenIn(s) + s.stroke_in; }

// — volumes & masse (géométrie simplifiée mais “propre”)
function cylVol(r: number, h: number){ return Math.PI * r * r * h; }
function ringVol(ro: number, ri: number, h: number){ return Math.PI * (ro*ro - ri*ri) * h; }
function boxVol(dx: number, dy: number, dz: number){ return Math.max(0,dx)*Math.max(0,dy)*Math.max(0,dz); }

// models.front.ts — remplacer computeMaterialVolumeM3() et ajouter derivedWithAcc()

export function computeMaterialVolumeM3(spec: Spec, acc: Record<string, boolean> = {}) {
  const inch = INCH;
  const bore_R = spec.bore_in * 0.5 * inch;
  const rod_R  = spec.rod_in  * 0.5 * inch;
  const wall   = 0.125 * inch;
  const R_o    = bore_R + wall;

  const cap_len = 0.05; // ~50 mm pour “caps”
  const L_ret   = retractedLenIn(spec) * inch;
  const L_barrel= Math.max(inch, L_ret - 2*inch);

  // Corps
  const v_barrel = Math.PI * (R_o*R_o - bore_R*bore_R) * L_barrel;
  const R_cap = bore_R + wall*1.2;
  const v_caps = 2 * Math.PI * R_cap * R_cap * cap_len;

  const rod_extra_m = (spec.rod_internal_allow_in > 0)
    ? spec.rod_internal_allow_in * inch
    : Math.max(0.10, 0.65 * L_barrel);
  const v_rod = Math.PI * rod_R * rod_R * (spec.stroke_in*inch + rod_extra_m);

  const breakdown: Record<string, number> = { barrel: v_barrel, caps: v_caps, rod: v_rod };

  // ---- Accessoires (volumes purs, sans perçages filetés) ----
  // Bossage NPT ~ cylindre + écrou hex (équiv.)
  if (acc['port_npt']) {
    const r = R_o * 0.22, h = R_o * 0.55;
    breakdown['port_npt'] = Math.PI * r*r * h;
  }

  // Coude ORB 90° ~ tube courbé + deux têtes (équiv.)
  if (acc['ports_orb_90']) {
    const rTube = R_o * 0.14, Rbend = R_o * 0.55;
    const arc = Math.PI/2;
    const v_elbow = Math.PI * rTube*rTube * (Rbend * arc); // tube
    const v_ends  = 2 * (Math.PI * (rTube*1.1)**2 * (R_o*0.25));
    breakdown['ports_orb_90'] = v_elbow + v_ends;
  }

  // Flange SAE 4‑boulons (code 61/62 simplifié)
  if (acc['port_sae_flange']) {
    const t = R_o * 0.18;
    const a = R_o * 0.9;
    breakdown['port_sae_flange'] = a*a*t; // plaque carrée approx.
  }

  // Capteur top M12
  if (acc['sensor_top']) {
    const r = R_o * 0.16, h = R_o * 0.35;
    breakdown['sensor_top'] = Math.PI * r*r * h;
  }

  // Base clevis
  if (acc['base_clevis']) {
    const lug_t = R_o * 0.35;
    const jaw_w = R_o * 0.9, jaw_h = R_o * 0.35;
    const gap = R_o * 0.55, pin_r = R_o * 0.20;
    const v_jaws = 2 * (jaw_w * jaw_h * lug_t);
    const v_pin  = Math.PI * pin_r*pin_r * (gap + 2*lug_t);
    breakdown['base_clevis'] = v_jaws + v_pin;
  }

  // Base cross‑tube
  if (acc['base_cross_tube']) {
    const rOut = R_o * 0.45, rIn = R_o * 0.20, len = R_o * 1.3;
    breakdown['base_cross_tube'] = Math.PI * (rOut*rOut - rIn*rIn) * len;
  }

  // Trunnion
  if (acc['base_trunnion']) {
    const r = R_o * 0.35, len = R_o * 1.2;
    breakdown['base_trunnion'] = Math.PI * r*r * len;
  }

  // Rod eye
  if (acc['rod_eye']) {
    const ro = R_o * 0.42, ri = R_o * 0.22, t = R_o * 0.85;
    breakdown['rod_eye'] = Math.PI * (ro*ro - ri*ri) * t;
  }


  // Rod clevis
  if (acc['rod_clevis']) {
    const jaw_w = R_o * 0.8, jaw_h = R_o * 0.3, lug_t = R_o * 0.28;
    const gap = R_o * 0.65, pin_r = R_o * 0.16;
    const v_jaws = 2 * (jaw_w * jaw_h * lug_t);
    const v_pin  = Math.PI * pin_r*pin_r * (gap + 2*lug_t);
    breakdown['rod_clevis'] = v_jaws + v_pin;
  }

  // Graisseur
  if (acc['grease_zerk']) {
    const r = R_o * 0.08, h = R_o * 0.25;
    breakdown['grease_zerk'] = Math.PI * r*r * h;
  }

  const volume_m3 = Object.values(breakdown).reduce((a, b) => a + b, 0);
  return { volume_m3, breakdown };
}

export function derivedWithAcc(spec: Spec, acc: Record<string, boolean>): Derived {
  const piston = pistonAreaIn2(spec);
  const annulus= annulusAreaIn2(spec);
  const force_extend_lb = forceExtendLb(spec);
  const force_retract_lb = forceRetractLb(spec);
  const ret = retractedLenIn(spec);
  const ext = ret + spec.stroke_in;

  const { volume_m3 } = computeMaterialVolumeM3(spec, acc);
  const rho = spec.material_density_kg_m3 || 7850;
  const mass_kg = volume_m3 * rho;
  const mass_lb = mass_kg * LB_PER_KG;

  return {
    piston_area_in2: piston, annulus_area_in2: annulus,
    force_extend_lb, force_retract_lb,
    retracted_len_in: ret, extended_len_in: ext,
    mass_lb, mass_kg, volume_m3
  };
}


export function derived(spec: Spec): Derived {
  const piston = pistonAreaIn2(spec);
  const annulus= annulusAreaIn2(spec);
  const force_extend_lb = forceExtendLb(spec);
  const force_retract_lb = forceRetractLb(spec);
  const ret = retractedLenIn(spec);
  const ext = ret + spec.stroke_in;
  const { volume_m3 } = computeMaterialVolumeM3(spec, {});
  const mass_kg = volume_m3 * (spec.material_density_kg_m3 || 7850);
  const mass_lb = mass_kg * LB_PER_KG;
  return {
    piston_area_in2: piston, annulus_area_in2: annulus,
    force_extend_lb, force_retract_lb,
    retracted_len_in: ret, extended_len_in: ext,
    mass_lb, mass_kg, volume_m3
  };
}



declare global { interface Window { UC?: { derived?: (spec: Spec) => Derived }; } }
window.UC = window.UC || {};
window.UC.derived = derived;
export {};