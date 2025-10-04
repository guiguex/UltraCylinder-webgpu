
import { createCanvas } from "@napi-rs/canvas";

export type Cam = {
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  tx: number; ty: number;
};

export function drawFrame(spec: any, acc: Record<string, boolean>, cam: Cam, w: number, h: number) {
  const canvas = createCanvas(w, h);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5 + cam.tx, h * 0.55 + cam.ty);
  ctx.rotate((cam.yawDeg * Math.PI) / 180);
  const pitchScale = 1.0 - 0.5 * Math.sin((Math.max(-85, Math.min(85, cam.pitchDeg)) * Math.PI) / 180);
  ctx.scale(1, pitchScale);

  const inch = 0.0254;
  const bore_R = spec.bore_in * 0.5 * inch;
  const rod_R  = spec.rod_in  * 0.5 * inch;
  const wall   = 0.125 * inch;
  const stroke = spec.stroke_in * inch;
  const rod_len_visible = (stroke * spec.extend_ratio) + 0.05;
  const L_ret  = (spec.retracted_len_in || (spec.stroke_in + 10)) * inch;
  const L_barrel = Math.max(inch, L_ret - 2 * inch);

  const unit = Math.min(w, h) * 0.6;
  const m2px = (1.0 / Math.max(L_barrel + rod_len_visible + 0.2, 0.01)) * unit * (cam.zoom ?? 1);

  const [r,g,b] = spec.color_rgb || [0.3,0.36,0.6];
  const paint = `rgb(${Math.round(r*255)},${Math.round(g*255)},${Math.round(b*255)})`;

  function roundedRect(x:number,y:number,w:number,h:number,r:number){
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }
	// --- helper : crée un pattern "brushed" (lignes fines aléatoires) ---
	function makeBrushedPattern(w:number, h:number, light="#ffffff", dark="#000000"){
	  // clamp raisonnable pour perf
	  const W = Math.max(32, Math.min(256, Math.floor(w)));
	  const H = Math.max(32, Math.min(256, Math.floor(h)));
	  const off = createCanvas(W, H);
	  const g = off.getContext("2d");

	  // base neutre
	  g.fillStyle = "#cfd3da";
	  g.fillRect(0, 0, W, H);

	  // stries claires/sombres horizontales (anisotropy ~ acier brossé)
	  g.globalAlpha = 0.07; g.fillStyle = light;
	  for (let i=0;i<Math.floor(H*0.9);i++){
		const y = Math.random()*H;
		g.fillRect(0, y, W, 1);
	  }
	  g.globalAlpha = 0.05; g.fillStyle = dark;
	  for (let i=0;i<Math.floor(H*0.6);i++){
		const y = Math.random()*H;
		g.fillRect(0, y, W, 1);
	  }
	  g.globalAlpha = 1.0;
	  return ctx.createPattern(off as any, "repeat");
	}

	// Métal brossé : dégradé multi-stops + pattern de stries
	function metalGradient(x:number,y:number,w:number,h:number){
	  // peindre un dégradé acier dans un offscreen, puis l'utiliser comme pattern
	  const W = Math.max(32, Math.min(256, Math.floor(w)));
	  const H = Math.max(32, Math.min(256, Math.floor(h)));
	  const off = createCanvas(W, H);
	  const g = off.getContext("2d");

	  const grd = g.createLinearGradient(0, 0, 0, H);
	  grd.addColorStop(0.00, "#e7ebf0");
	  grd.addColorStop(0.25, "#cfd5dd");
	  grd.addColorStop(0.50, "#b9c0c9");
	  grd.addColorStop(0.75, "#cfd5dd");
	  grd.addColorStop(1.00, "#e7ebf0");
	  g.fillStyle = grd; g.fillRect(0,0,W,H);

	  // superpose de fines stries
	  g.globalAlpha = 1.0;
	  const brushed = makeBrushedPattern(W, H, "#fff", "#000");
	  if (brushed) {
		g.fillStyle = brushed;
		g.globalAlpha = 0.25;
		g.fillRect(0,0,W,H);
		g.globalAlpha = 1.0;
	  }
	  return ctx.createPattern(off as any, "repeat");
	}

	// Peinture + "vernis" (clear-coat simulé en 2D)
	function tubeGradient(x:number,y:number,w:number,h:number){
	  const W = Math.max(32, Math.min(256, Math.floor(w)));
	  const H = Math.max(32, Math.min(256, Math.floor(h)));
	  const off = createCanvas(W, H);
	  const g = off.getContext("2d");

	  // couche couleur (le 'paint' calculé plus haut)
	  const base = g.createLinearGradient(0, 0, 0, H);
	  base.addColorStop(0.00, "#0b0b0b");    // bords sombres
	  base.addColorStop(0.08, paint);
	  base.addColorStop(0.92, paint);
	  base.addColorStop(1.00, "#0b0b0b");
	  g.fillStyle = base; g.fillRect(0,0,W,H);

	  // liseré spéculaire (vernis) : bande claire subtile au centre
	  const coat = g.createLinearGradient(0, 0, 0, H);
	  coat.addColorStop(0.45, "rgba(255,255,255,0.18)");
	  coat.addColorStop(0.50, "rgba(255,255,255,0.30)");
	  coat.addColorStop(0.55, "rgba(255,255,255,0.18)");
	  g.fillStyle = coat; g.fillRect(0,0,W,H);

	  return ctx.createPattern(off as any, "repeat");
	}


  const barrelL = L_barrel * m2px;
  const radius  = (bore_R + wall) * m2px;
  const tubeW = barrelL;
  const tubeH = radius * 2.0;
  roundedRect(0, -tubeH/2, tubeW, tubeH, Math.min(radius, tubeH/2));
  ctx.fillStyle = tubeGradient(0, -tubeH/2, tubeW, tubeH);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, (bore_R + wall*1.2) * m2px, 0, Math.PI * 2);
  ctx.fillStyle = paint; ctx.fill();
  ctx.beginPath();
  ctx.arc(barrelL, 0, (bore_R + wall*1.2) * m2px, 0, Math.PI * 2);
  ctx.fillStyle = paint; ctx.fill();

  const rodL = rod_len_visible * m2px;
  const rodR = rod_R * m2px;
  roundedRect(barrelL, -rodR, rodL, rodR*2, rodR);
  ctx.fillStyle = metalGradient(barrelL, -rodR, rodL, rodR*2);
  ctx.fill();

  if (acc["port_npt"]) {
    const bossR = radius;
    const port_r = bossR * 0.18;
    const port_len = bossR * 0.5;
    const x = barrelL * 0.25;
    roundedRect(x - port_len/2, -tubeH/2 - port_r*2, port_len, port_r*2, port_r*0.8);
    ctx.fillStyle = "#333"; ctx.fill();
  }
  if (acc["sensor_top"]) {
    const rsen = radius * 0.16;
    const x = barrelL * 0.6;
    const z = radius * 0.9;
    ctx.beginPath();
    ctx.arc(x, -z, rsen, 0, Math.PI*2);
    ctx.fillStyle = "#d22"; ctx.fill();
  }
  if (acc["ports_orb_90"]) {
    const boss = radius * 0.22;
    const len  = radius * 0.55;
    const x = barrelL * 0.33;
    roundedRect(x - len/2, -tubeH/2 - boss*2, len, boss*2, boss*0.8);
    ctx.fillStyle = "#3a3a3d"; ctx.fill();
    roundedRect(x - len/2, -boss*2, len, boss*2, boss*0.8);
    ctx.fillStyle = "#3a3a3d"; ctx.fill();
  }
  if (acc["base_clevis"]) {
    const gap    = radius * 0.6;
    const pin_r  = gap * 0.22;
    ctx.fillStyle = "#333";
    ctx.fillRect(-0.02*m2px, -gap/2 - 0.02*m2px, 0.04*m2px, 0.02*m2px);
    ctx.fillRect(-0.02*m2px, gap/2,               0.04*m2px, 0.02*m2px);
    roundedRect(-pin_r, -pin_r, pin_r*2, pin_r*2, pin_r);
    ctx.fill();
  }
  if (acc["base_trunnion"]) {
    const lug_th = Math.max(0.5 * wall * m2px, 0.04*m2px);
    const lug_R = (bore_R + wall) * 0.60 * m2px;
    const cx = barrelL * 0.5;
    ctx.beginPath(); ctx.arc(cx, 0, lug_R, 0, Math.PI*2); ctx.fillStyle = "#3a3a3d"; ctx.fill();
    ctx.fillRect(cx - lug_R*1.2, -lug_th/2, lug_R*2.4, lug_th);
  }
  if (acc["rod_eye"]) {
    const x = barrelL + rodL;
    const eye_o = Math.max(rod_R*1.9 * m2px, 0.02*m2px);
    const eye_i = eye_o * 0.5;
    ctx.beginPath(); ctx.arc(x, 0, eye_o, 0, Math.PI*2); ctx.fillStyle = "#e5e7ea"; ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath(); ctx.arc(x, 0, eye_i, 0, Math.PI*2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  if (acc["rod_clevis"]) {
    const x = barrelL + rodL;
    const gap    = Math.max(rod_R * 1.6 * m2px, 0.02*m2px);
    const pin_r  = gap * 0.22;
    ctx.fillStyle = "#e5e7ea";
    ctx.fillRect(x-0.02*m2px, -gap/2 - 0.02*m2px, 0.04*m2px, 0.02*m2px);
    ctx.fillRect(x-0.02*m2px, gap/2,               0.04*m2px, 0.02*m2px);
    roundedRect(x - pin_r, -pin_r, pin_r*2, pin_r*2, pin_r);
    ctx.fill();
  }

  ctx.restore();

  const id = ctx.getImageData(0, 0, w, h);
  return { canvas, rgba: Buffer.from(id.data.buffer), w, h };
}
