// camera.ts
export type Cam = {
  yawDeg: number;     // 0..360
  pitchDeg: number;   // clamp ±85°
  distance: number;   // >0
  pivot: [number, number, number];
  worldUp?: [number, number, number]; // défaut Z+
  flipY?: boolean;    // pour mirroring éventuel
};

export function clampCam(c: Cam): Cam {
  return {
    ...c,
    yawDeg: ((c.yawDeg % 360) + 360) % 360,
    pitchDeg: Math.max(-85, Math.min(85, c.pitchDeg)),
    distance: Math.max(0.05, c.distance),
    worldUp: c.worldUp ?? [0,0,1],
  };
}

export function camOrbit(c: Cam, dAzimPx: number, dElevPx: number, degPerPx=0.35): Cam {
  return clampCam({
    ...c,
    yawDeg: c.yawDeg + dAzimPx*degPerPx,
    pitchDeg: c.pitchDeg + dElevPx*degPerPx,
  });
}

export function camPan(c: Cam, dxPx: number, dyPx: number, scale=0.0010): Cam {
  // pan dans le repère caméra (comme PVScene.pan)
  const k = Math.max(1e-6, c.distance) * scale;
  const { right, up } = basis(c);
  return clampCam({
    ...c,
    pivot: [
      c.pivot[0] + (-dxPx*k)*right[0] + (dyPx*k)*up[0],
      c.pivot[1] + (-dxPx*k)*right[1] + (dyPx*k)*up[1],
      c.pivot[2] + (-dxPx*k)*right[2] + (dyPx*k)*up[2],
    ]
  });
}

export function camZoom(c: Cam, factor: number): Cam {
  return clampCam({ ...c, distance: c.distance / Math.max(0.05, factor) });
}

export function basis(c0: Cam){
  const c = clampCam(c0);
  let yaw = (c.yawDeg*Math.PI)/180;
  let pitch = (c.pitchDeg*Math.PI)/180;
  if (c.flipY) { yaw += Math.PI; pitch = -pitch; }
  const cf = Math.cos(pitch), sf = Math.sin(pitch);
  const cy = Math.cos(yaw),   sy = Math.sin(yaw);
  const forward = norm([cf*cy, cf*sy, sf]);
  let upGuess = c.worldUp ?? [0,0,1];
  let right = cross(forward, upGuess);
  if (len(right) < 1e-8) { upGuess = [0,1,0]; right = cross(forward, upGuess); }
  right = norm(right);
  const up = norm(cross(right, forward));
  return { forward, right, up };
}
export function view(c0: Cam){
  const c = clampCam(c0);
  const { forward, up } = basis(c);
  const eye = [
    c.pivot[0] - forward[0]*c.distance,
    c.pivot[1] - forward[1]*c.distance,
    c.pivot[2] - forward[2]*c.distance
  ];
  return { eye, target: c.pivot, up };
}
function len(v:number[]){ return Math.hypot(v[0],v[1],v[2]); }
function norm(v:number[]){ const L=len(v)||1; return [v[0]/L,v[1]/L,v[2]/L] as [number,number,number]; }
function cross(a:number[], b:number[]){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]] as [number,number,number]; }
