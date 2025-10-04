
import { z } from "zod";



export type RGB = [number, number, number];

export type CylinderSpec = {
  series: string;
  bore_in: number;
  stroke_in: number;
  rod_in: number;
  work_pressure_psi?: number | null;
  extend_ratio: number;             // 0..1
  color_rgb: RGB;
  material_name: string;
  material_density_kg_m3: number;
  rod_internal_allow_in: number;    // 0 => auto
};

export const LB_PER_KG = 2.20462262185;
export const INCH = 0.0254;

export const MATERIALS: Record<string, number> = {
  "Acier (A36)": 7850.0,
  "Inox 304": 8000.0,
  "Aluminium 6061-T6": 2700.0,
  "Fonte ductile": 7100.0,
  "Personnalisé…": -1.0,
};

export const SERIES_DB = {
  HTR: {
    wp_psi: 2500,
    bores_in: [2.0, 2.5, 3.0, 3.5, 4.0],
    rod_in:   {2.0: 1.125, 2.5: 1.25, 3.0: 1.375, 3.5: 1.5, 4.0: 1.75},
    ports:    {2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8"},
    pin_in:   {2.0: 1.0, 2.5: 1.125, 3.0: 1.125, 3.5: 1.125, 4.0: 1.0},
    min_retracted_extra: 10.25,
  },
  HTH: {
    wp_psi: 2500,
    bores_in: [3.0, 3.5, 4.0, 5.0],
    rod_in:   {3.0: 1.375, 3.5: 1.5, 4.0: 1.75, 5.0: 2.0},
    ports:    {3.0: "ORB", 3.5: "ORB", 4.0: "ORB", 5.0: "ORB"},
    pin_in:   {3.0: 1.25, 3.5: 1.25, 4.0: 1.5, 5.0: 1.5},
    min_retracted_extra: 11.0,
  },
  HCL: {
    wp_psi: 3000,
    bores_in: [2.0, 2.5, 3.0, 3.5, 4.0],
    rod_in:   {2.0: 1.125, 2.5: 1.375, 3.0: 1.50, 3.5: 1.75, 4.0: 2.0},
    ports:    {2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8"},
    pin_in:   {2.0: 1.0, 2.5: 1.0, 3.0: 1.0, 3.5: 1.125, 4.0: 1.0},
    min_retracted_extra: 10.0,
  },
  HBU: {
    wp_psi: 3000,
    bores_in: [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0],
    rod_in:   {1.5: 1.0, 2.0: 1.25, 2.5: 1.5, 3.0: 1.5, 3.5: 1.75, 4.0: 2.0, 5.0: 2.5},
    ports:    {1.5: "SAE #6", 2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8", 5.0: "SAE #10"},
    pin_in:   {1.5: 0.75, 2.0: 1.0, 2.5: 1.0, 3.0: 1.0, 3.5: 1.25, 4.0: 1.5, 5.0: 1.75},
    min_retracted_extra: 9.5,
  },
} as const;

export const AccessoryKeys = [
  "port_npt","sensor_top","ports_orb_90",
  "base_clevis","base_trunnion","rod_eye","rod_clevis"
] as const;

export type Accessory = typeof AccessoryKeys[number];
export type AccessoryState = Record<Accessory, boolean>;

export const StateIn = z.object({
  series: z.string(),
  bore_in: z.number(),
  stroke_in: z.number(),
  rod_in: z.number(),
  work_pressure_psi: z.number().int().nullable().optional(),
  extend_ratio: z.number(),
  color_rgb: z.tuple([z.number(), z.number(), z.number()]),
  material_name: z.string(),
  material_density_kg_m3: z.number(),
  rod_internal_allow_in: z.number(),
  acc: z.record(z.boolean()).optional(),
});

export type CylinderSpec = z.infer<typeof StateIn>;

export function syncedWithSeries(s: CylinderSpec): CylinderSpec {
  const sdb = (SERIES_DB as any)[s.series] ?? (SERIES_DB as any)["HCL"];
  const bores: number[] = sdb.bores_in;
  const closest = bores.reduce((a,b)=> Math.abs(b - s.bore_in) < Math.abs(a - s.bore_in) ? b : a, bores[0]);
  const rodMax = Math.max(closest - 0.25, 0.5);
  const rod = Math.max(0.25, Math.min(rodMax, s.rod_in));
  const stroke = Math.max(1, Math.min(120, s.stroke_in));
  const extend = Math.max(0, Math.min(1, s.extend_ratio));
  const color = s.color_rgb.map((c)=> Math.max(0, Math.min(1, c))) as [number,number,number];

  const materialFixed = MATERIALS[s.material_name] && MATERIALS[s.material_name] >= 0
        ? MATERIALS[s.material_name]
        : Math.max(100, Math.min(30000, s.material_density_kg_m3));

  const port = sdb.ports[closest] ?? null;
  const pin_in = sdb.pin_in[closest] ?? null;
  const work_pressure_psi = s.work_pressure_psi ?? sdb.wp_psi;

  return {
    ...s,
    bore_in: closest,
    rod_in: rod,
    stroke_in: stroke,
    extend_ratio: extend,
    color_rgb: color,
    material_density_kg_m3: materialFixed,
    material_name: s.material_name,
    work_pressure_psi,
    port,
    pin_in,
  } as any;
}

export function piston_area_in2(bore_in: number): number {
  const r = bore_in * 0.5;
  return Math.PI * r * r;
}
export function annulus_area_in2(bore_in: number, rod_in: number): number {
  const rp = bore_in * 0.5; const rr = rod_in * 0.5;
  return Math.max(0, Math.PI * (rp*rp - rr*rr));
}
export function retracted_len_in(series: string, stroke_in: number): number {
  const sdb: any = (SERIES_DB as any)[series] ?? (SERIES_DB as any)["HCL"];
  const extra = sdb.min_retracted_extra ?? 10.0;
  return stroke_in + extra;
}
export function extended_len_in(series: string, stroke_in: number): number {
  return retracted_len_in(series, stroke_in) + stroke_in;
}

function _cyl_vol(r: number, h: number){ return Math.PI * r * r * h; }
function _ring_vol(ro: number, ri: number, h: number){ return Math.PI * (ro*ro - ri*ri) * h; }
function _box_vol(dx: number, dy: number, dz: number){ return Math.max(0,dx)*Math.max(0,dy)*Math.max(0,dz); }

export function compute_material_volume_m3(spec: any, acc: Record<string, boolean>) {
  const inch = 0.0254;
  const bore_R = spec.bore_in * 0.5 * inch;
  const rod_R  = spec.rod_in  * 0.5 * inch;
  const wall   = 0.125 * inch;
  const cap_len = 0.05;
  const L_ret  = retracted_len_in(spec.series, spec.stroke_in) * inch;
  const L_barrel = Math.max(inch, L_ret - 2 * inch);
  const R_o = bore_R + wall;

  const v_barrel = _ring_vol(R_o, bore_R, L_barrel);
  const R_cap = bore_R + wall*1.2;
  const v_caps = 2.0 * _cyl_vol(R_cap, cap_len);
  const rod_extra_m = spec.rod_internal_allow_in > 0 ? spec.rod_internal_allow_in * inch : Math.max(0.10, 0.65 * L_barrel);
  const v_rod = _cyl_vol(rod_R, (spec.stroke_in * inch) + rod_extra_m);

  const breakdown: Record<string, number> = { barrel: v_barrel, caps: v_caps, rod: v_rod };

  if (acc["port_npt"]) {
    const boss_R = R_o;
    const port_r = boss_R * 0.18;
    const port_len = boss_R * 0.5;
    breakdown["port_npt"] = _cyl_vol(port_r, port_len);
  }
  if (acc["sensor_top"]) {
    const r = (R_o) * 0.16;
    breakdown["sensor_top"] = 4.0/3.0 * Math.PI * r**3;
  }
  if (acc["ports_orb_90"]) {
    const boss_r = (R_o) * 0.22;
    const boss_len = (R_o) * 0.55;
    breakdown["ports_orb_90"] = 2.0 * _cyl_vol(boss_r, boss_len);
  }
  if (acc["base_clevis"]) {
    const lug_t  = (R_o) * 0.45;
    const lug_h  = (R_o) * 0.9;
    const gap    = (R_o) * 0.6;
    const pin_r  = gap * 0.22;
    const v_jaws = 2.0 * _box_vol(0.04, lug_t, lug_h);
    const v_pin  = _cyl_vol(pin_r, (gap + 2*lug_t));
    breakdown["base_clevis"] = v_jaws + v_pin;
  }
  if (acc["base_trunnion"]) {
    const ring_r_o = (R_o) * 1.25;
    const ring_r_i = ring_r_o * 0.65;
    const ring_w   = 0.08;
    const shaft_r  = ring_r_i * 0.55;
    const v_ring   = _ring_vol(ring_r_o, ring_r_i, ring_w);
    const v_shaft  = _cyl_vol(shaft_r, ring_w*1.2);
    breakdown["base_trunnion"] = v_ring + v_shaft;
  }
  if (acc["rod_eye"]) {
    const eye_r_o = Math.max(rod_R*1.9, 0.02);
    const eye_r_i = eye_r_o * 0.5;
    breakdown["rod_eye"] = _ring_vol(eye_r_o, eye_r_i, 0.04);
  }
  if (acc["rod_clevis"]) {
    const lug_t  = Math.max(rod_R*0.9, 0.01);
    const lug_h  = Math.max(rod_R*2.2, 0.02);
    const gap    = Math.max(rod_R*1.6, 0.02);
    const pin_r  = gap * 0.22;
    const v_jaws = 2.0 * _box_vol(0.04, lug_t, lug_h);
    const v_pin  = _cyl_vol(pin_r, (gap + 2*lug_t));
    breakdown["rod_clevis"] = v_jaws + v_pin;
  }

  const volume_m3 = Object.values(breakdown).reduce((a,b)=> a+b, 0);
  return { volume_m3, breakdown };
}


const cylVol = (r: number, h: number) => Math.PI * r * r * h;
const ringVol = (ro: number, ri: number, h: number) => Math.PI * (ro*ro - ri*ri) * h;
const boxVol = (dx: number, dy: number, dz: number) => Math.max(0,dx)*Math.max(0,dy)*Math.max(0,dz);


export function syncWithSeries(s: CylinderSpec): CylinderSpec {
  const S = SERIES_DB[s.series] ?? SERIES_DB.HCL;
  const bores = S.bores_in as number[];
  // snap bore au plus proche
  const bore = bores.reduce((a,b)=> Math.abs(b - s.bore_in) < Math.abs(a - s.bore_in) ? b : a, bores[0]);
  const rod  = (S.rod_in as any)[bore] ?? s.rod_in;
  const port = (S.ports  as any)[bore] ?? s['port'];
  const pin  = (S.pin_in as any)[bore] ?? s['pin_in'];

  const extend = Math.min(1, Math.max(0, s.extend_ratio ?? 0));
  const stroke = Math.max(1, Math.min(120, s.stroke_in ?? 1));
  const rho = Number.isFinite(s.material_density_kg_m3) ? Math.min(30000, Math.max(100, s.material_density_kg_m3)) : 7850;
  const wp  = s.work_pressure_psi ?? S.wp_psi;

  return {
    ...s,
    series: s.series in SERIES_DB ? s.series : 'HCL',
    bore_in: bore,
    rod_in: Math.max(0.25, Math.min(Math.max(bore - 0.25, 0.5), rod)),
    stroke_in: stroke,
    extend_ratio: extend,
    work_pressure_psi: wp,
    material_density_kg_m3: rho,
    material_name: s.material_name ?? 'Acier (A36)',
    rod_internal_allow_in: Math.min(120, Math.max(0, s.rod_internal_allow_in ?? 0)),
    // facultatifs (si tu les veux sur le spec)
    // @ts-ignore
    port, // pour HUD
    // @ts-ignore
    pin_in: pin,
  };
}


export function pistonAreaIn2(s: CylinderSpec){ const r=s.bore_in*0.5; return Math.PI*r*r; }
export function annulusAreaIn2(s: CylinderSpec){ const rp=s.bore_in*0.5, rr=s.rod_in*0.5; return Math.max(0, Math.PI*(rp*rp-rr*rr)); }
export function forceExtendLb(s: CylinderSpec){ return pistonAreaIn2(s)  * (s.work_pressure_psi ?? 0); }
export function forceRetractLb(s: CylinderSpec){ return annulusAreaIn2(s) * (s.work_pressure_psi ?? 0); }

export function retractedLenIn(s: CylinderSpec){
  const extra = SERIES_DB[s.series]?.min_retracted_extra ?? 10.0;
  return s.stroke_in + extra;
}



export function extendedLenIn(s: CylinderSpec){ return retractedLenIn(s) + s.stroke_in; }



export function computeMaterialVolumeM3(spec: CylinderSpec, acc: Record<string, boolean>){
  const inch = INCH;
  const bore_R = spec.bore_in * 0.5 * inch;
  const rod_R  = spec.rod_in  * 0.5 * inch;
  const wall   = 0.125 * inch;
  const cap_len= 0.05;
  const L_ret  = retractedLenIn(spec) * inch;
  const L_barrel = Math.max(inch, L_ret - 2*inch);
  const R_o = bore_R + wall;

  const v_barrel = ringVol(R_o, bore_R, L_barrel);
  const R_cap = bore_R + wall*1.2;
  const v_caps = 2 * cylVol(R_cap, cap_len);

  const rod_extra_m = (spec.rod_internal_allow_in > 0)
    ? spec.rod_internal_allow_in * inch
    : Math.max(0.10, 0.65 * L_barrel);
  const v_rod = cylVol(rod_R, spec.stroke_in*inch + rod_extra_m);

  const breakdown: Record<string, number> = { barrel: v_barrel, caps: v_caps, rod: v_rod };

  if (acc.port_npt) {
    const port_r = R_o * 0.18, port_len = R_o * 0.5;
    breakdown.port_npt = cylVol(port_r, port_len);
  }
  if (acc.sensor_top) {
    const r = R_o * 0.16;
    breakdown.sensor_top = (4/3)*Math.PI*r**3;
  }
  if (acc.ports_orb_90) {
    const boss_r = R_o * 0.22, boss_len = R_o * 0.55;
    breakdown.ports_orb_90 = 2 * cylVol(boss_r, boss_len);
  }
  if (acc.base_clevis) {
    const lug_t=R_o*0.45, lug_h=R_o*0.9, gap=R_o*0.6, pin_r=gap*0.22;
    breakdown.base_clevis = 2*boxVol(0.04, lug_t, lug_h) + cylVol(pin_r, gap + 2*lug_t);
  }
  if (acc.base_trunnion) {
    const ring_ro=R_o*1.25, ring_ri=ring_ro*0.65, ring_w=0.08, shaft_r=ring_ri*0.55;
    breakdown.base_trunnion = ringVol(ring_ro, ring_ri, ring_w) + cylVol(shaft_r, ring_w*1.2);
  }
  if (acc.rod_eye) {
    const eo = Math.max(rod_R*1.9, 0.02), ei=eo*0.5;
    breakdown.rod_eye = ringVol(eo, ei, 0.04);
  }
  if (acc.rod_clevis) {
    const lug_t=Math.max(rod_R*0.9,0.01), lug_h=Math.max(rod_R*2.2,0.02), gap=Math.max(rod_R*1.6,0.02), pin_r=gap*0.22;
    breakdown.rod_clevis = 2*boxVol(0.04, lug_t, lug_h) + cylVol(pin_r, gap + 2*lug_t);
  }

  const volume_m3 = Object.values(breakdown).reduce((a,b)=>a+b,0);
  return { volume_m3, breakdown };
}

export function derived(spec: CylinderSpec, acc: Record<string, boolean>){
  const piston = pistonAreaIn2(spec);
  const annulus= annulusAreaIn2(spec);
  const force_extend_lb = forceExtendLb(spec);
  const force_retract_lb = forceRetractLb(spec);
  const ret = retractedLenIn(spec);
  const ext = ret + spec.stroke_in;
  const { volume_m3, breakdown } = computeMaterialVolumeM3(spec, acc);
  const mass_kg = volume_m3 * spec.material_density_kg_m3;
  const mass_lb = mass_kg * LB_PER_KG;
  return { piston_area_in2: piston, annulus_area_in2: annulus, force_extend_lb, force_retract_lb,
           retracted_len_in: ret, extended_len_in: ext, mass_lb, mass_kg, volume_m3, breakdown };
}
