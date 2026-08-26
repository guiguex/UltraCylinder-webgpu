// src/server.ts — UltraCylinder server (Bun + Elysia) : /api/meta, /api/state, /api/derived, /api/frame (PNG), /api/cam/*

import { Elysia } from 'elysia';
import staticPlugin from '@elysiajs/static'; // unused mais gardé pour compat future
import cors from '@elysiajs/cors';
import { createCanvas } from '@napi-rs/canvas';
import { syncWithSeries, derived, CylinderSpec, SERIES_DB, MATERIALS } from './models';
import { Cam, camOrbit, camPan, camZoom } from './camera';
import { drawFrame } from './renderer';
import type { Cam as RenderCam } from './renderer';
import { Cam as OrbitCam } from './camera';

type RGB = [number, number, number];

let spec: CylinderSpec = syncWithSeries({
  series: 'HCL', bore_in: 2.0, stroke_in: 8.0, rod_in: 1.125,
  work_pressure_psi: null, extend_ratio: 0.25,
  color_rgb: [0.06,0.30,0.60], material_name: 'Acier (A36)', material_density_kg_m3: 7850,
  rod_internal_allow_in: 0
});
let acc: Record<string, boolean> = {
  port_npt:false, sensor_top:false, ports_orb_90:false,
  base_clevis:false, base_trunnion:false, rod_eye:false, rod_clevis:false
};

let cam: Cam = { yawDeg:35, pitchDeg:20, distance:1.0, pivot:[0,0,0] };


type Spec = {
  series: string;
  bore_in: number;
  rod_in: number;
  stroke_in: number;
  extend_ratio: number;
  color_rgb: RGB;
  material_name?: string;
  material_density_kg_m3?: number;
  port?: string;
  pin_in?: number;
  work_pressure_psi?: number;
};


const series_db: Record<string, { bores_in: number[] }> = {
  HC: { bores_in: [1.5, 2, 2.5, 3, 4] },
  HD: { bores_in: [2, 2.5, 3, 4, 5] },
};
const materials: Record<string, number> = {
  'Acier (A36)': 7850, 'Alu (6061-T6)': 2700, 'Inox (304)': 8000,
};

const in2_to_m2 = 0.00064516;
const in_to_m = 0.0254;

const app = new Elysia();
app.use(cors());

// Static serving manuel (staticPlugin désactivé dans cet env)
async function serveStatic(path: string): Promise<Response> {
  const rel = path === '/' || path === '' ? '/index.html' : path;
  const filePath = `public${rel}`;
  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    });
  }
  // SPA fallback : sert index.html
  return new Response(Bun.file('public/index.html'), {
    headers: { 'Content-Type': 'text/html;charset=utf-8' },
  });
}

app.get('/*', async ({ request }) => serveStatic(new URL(request.url).pathname));

// --- META / STATE
app.get('/api/meta', () => ({ series_db: SERIES_DB, materials: MATERIALS }));
app.get('/api/state', () => ({ spec, acc }));
app.post('/api/state', async ({ request }) => {
  const body = await request.json();
  const next = syncWithSeries(body);

  // si le "modèle" change (série/bore/stroke/rod) et que le client n'envoie pas acc,
  // on réinitialise TOUS les accessoires à faux pour le nouveau modèle
  const changedModel =
    next.series   !== spec.series   ||
    next.bore_in  !== spec.bore_in  ||
    next.stroke_in!== spec.stroke_in||
    next.rod_in   !== spec.rod_in;

  const ACC_OFF = {
    port_npt:false, sensor_top:false, ports_orb_90:false,
    base_clevis:false, base_trunnion:false, rod_eye:false, rod_clevis:false
  };

  const baseAcc = (changedModel && !body.acc) ? ACC_OFF : acc;
  const nextAcc = { ...baseAcc, ...(body.acc || {}) };

  // exclusivités
  if (nextAcc.base_clevis && nextAcc.base_trunnion) nextAcc.base_trunnion = false;
  if (nextAcc.rod_eye && nextAcc.rod_clevis)       nextAcc.rod_clevis = false;

  spec = next; acc = nextAcc;
  return { ok:true, spec, acc };
});


// --- DÉRIVÉS
app.get('/api/derived', () => {
  const area = (d_in: number) => Math.PI * (d_in/2) * (d_in/2);
  const piston_area_in2 = area(spec.bore_in);
  const annulus_area_in2 = Math.max(0, piston_area_in2 - area(spec.rod_in));
  const wp = spec.work_pressure_psi ?? 2000;

  const force_extend_lb = piston_area_in2 * wp;
  const force_retract_lb = annulus_area_in2 * wp;

  const retracted_len_in = spec.stroke_in * 1.2 + 10;
  const extended_len_in  = retracted_len_in + spec.stroke_in;

  const volume_m3 = (piston_area_in2 * in2_to_m2) * (spec.stroke_in * in_to_m);
  const mass_kg   = volume_m3 * (spec.material_density_kg_m3 ?? 7850);
  const mass_lb   = mass_kg * 2.20462;

  return {
    piston_area_in2, annulus_area_in2,
    force_extend_lb, force_retract_lb,
    retracted_len_in, extended_len_in,
    volume_m3, mass_kg, mass_lb,
  };
});



app.get('/api/frame', async ({ query }) => {
  const w = Math.max(64, Math.min(4096, Number(query.w || 800)));
  const h = Math.max(64, Math.min(4096, Number(query.h || 450)));
  const raw = Number(query.raw || 0) === 1;

  // adaptateur simple camera-orbitale -> cam 2D du renderer
  const rcam: RenderCam = { yawDeg: cam.yawDeg, pitchDeg: cam.pitchDeg, zoom: 1, tx: 0, ty: 0 };

  const { canvas, rgba } = drawFrame(spec, acc, rcam, w, h);

  if (raw) {
    const header = Buffer.alloc(8);
    header.writeUInt32LE(w, 0); header.writeUInt32LE(h, 4);
    return new Response(Buffer.concat([header, rgba]), {
      headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' }
    });
  } else {
    const png = await canvas.encode('png');
    return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' } });
  }
});



app.post('/api/cam/orbit', async ({ request }) => {
  const p = await request.json();
  cam = camOrbit(cam, Number(p.dx || 0), Number(p.dy || 0));
  return { ok: true };
});
app.post('/api/cam/pan', async ({ request }) => {
  const p = await request.json();
  cam = camPan(cam, Number(p.dx || 0), Number(p.dy || 0));
  return { ok: true };
});
app.post('/api/cam/zoom', async ({ request }) => {
  const p = await request.json();
  cam = camZoom(cam, Number(p.factor || 1));
  return { ok: true };
});


// Lancement
const PORT = Number(Bun.env.ULTRA_PORT ?? 8123);
app.listen({ port: PORT, hostname: Bun.env.ULTRA_HOST ?? '0.0.0.0' }, () => {
  const host = Bun.env.ULTRA_HOST ?? '0.0.0.0';
  console.log(`UltraCylinder (Bun/Elysia, /api/frame OK) http://${host}:${PORT}/`);
});
