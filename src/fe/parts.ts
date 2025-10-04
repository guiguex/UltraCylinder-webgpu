import type { Spec } from "./global";
const IN2U = 0.4;

function makeMaterials(scene: any, rgb: [number,number,number]){
  const [r,g,b] = rgb || [0.06,0.30,0.60];
  const steel = new BABYLON.StandardMaterial("uc_steel", scene);
  steel.diffuseColor = new BABYLON.Color3(0.85,0.85,0.9); steel.specularPower = 64;
  const paint = new BABYLON.StandardMaterial("uc_paint", scene);
  paint.diffuseColor = new BABYLON.Color3(r,g,b);
  return { steel, paint };
}
function ringCylinder(scene:any, name:string, h:number, rOuter:number, rInner:number, mat:any){
  const o = BABYLON.MeshBuilder.CreateCylinder(name+"_o",{height:h, diameter:rOuter*2, tessellation:48},scene);
  const i = BABYLON.MeshBuilder.CreateCylinder(name+"_i",{height:h+0.001, diameter:rInner*2, tessellation:48},scene);
  const m = BABYLON.CSG.FromMesh(o).subtract(BABYLON.CSG.FromMesh(i)).toMesh(name, mat, scene);
  o.dispose(); i.dispose(); return m;
}
function diskWithHole(scene:any, name:string, h:number, rOuter:number, rInner:number, mat:any){
  const o = BABYLON.MeshBuilder.CreateCylinder(name+"_o",{height:h, diameter:rOuter*2, tessellation:48},scene);
  const i = BABYLON.MeshBuilder.CreateCylinder(name+"_i",{height:h+0.001, diameter:rInner*2*0.98, tessellation:48},scene);
  const m = BABYLON.CSG.FromMesh(o).subtract(BABYLON.CSG.FromMesh(i)).toMesh(name, mat, scene);
  o.dispose(); i.dispose(); return m;
}

export interface BuildResult {
  assembly:any; body:any; rod:any; eye:any;
  meta:{ IN2U:number; capH:number; bodyLen:number; bore:number; rOuter:number; yFace:number; };
}

export function build(scene:any, spec:Spec): BuildResult{
  const mats = makeMaterials(scene, spec.color_rgb || [0.06,0.30,0.60]);

  const bore   = spec.bore_in * IN2U;
  const rod    = spec.rod_in  * IN2U;
  const stroke = spec.stroke_in * IN2U;
  const bodyLen= (spec.stroke_in*1.2 + 10) * IN2U;

  const wall   = Math.max(0.18, bore*0.12);
  const rOuter = bore + wall;
  const capH   = Math.max(1.0*IN2U, rOuter*0.5);

  const barrel = ringCylinder(scene, "uc_barrel", bodyLen, rOuter, bore, mats.paint);

  const clearance = 1.04, EPS = 0.01 * IN2U;
  const head = diskWithHole(scene, "uc_head", capH, rOuter*1.02, Math.max(rod*clearance, 0.1), mats.paint);
  head.position.y =  bodyLen/2 + capH/2 - EPS;

  const base = BABYLON.MeshBuilder.CreateCylinder("uc_base",{height:capH, diameter:rOuter*2*1.02, tessellation:48},scene);
  base.material = mats.paint; base.position.y = -bodyLen/2 - capH/2 + EPS;

  const body = BABYLON.Mesh.MergeMeshes([barrel, head, base], true, true, undefined, false, true);
  body.name = "uc_body"; body.refreshBoundingInfo(true);

  const rodLen = stroke + (spec.rod_internal_allow_in||0)*IN2U + bodyLen*0.15;
  const rodMesh = BABYLON.MeshBuilder.CreateCylinder("uc_rod",{height: rodLen, diameter: Math.max(rod*2, 0.2), tessellation:48},scene);
  rodMesh.material = mats.steel;

  const eye = BABYLON.MeshBuilder.CreateTorus("uc_eye",{diameter: Math.max(rod*2.4, 1.2), thickness: Math.max(rod*0.6, 0.3), tessellation:32},scene);
  eye.material = mats.steel;

  const assembly = new BABYLON.TransformNode("uc_assembly", scene);
  body.parent = assembly; rodMesh.parent = assembly; eye.parent = assembly;

  const meta = { IN2U, capH, bodyLen, bore, rOuter, yFace: bodyLen/2 + capH };
  return { assembly, body, rod: rodMesh, eye, meta };
}

export function updateRod(meshes:{rod:any; eye:any}, meta:BuildResult["meta"], spec:Spec){
  const ratio = Math.max(0, Math.min(1, spec.extend_ratio||0));
  const stroke = spec.stroke_in * meta.IN2U;
  const rod = meshes.rod, eye = meshes.eye;

  const rodHalf = rod.getBoundingInfo().boundingBox.extendSize.y;
  const eyeHalf = eye.getBoundingInfo().boundingBox.extendSize.y;

  const tip = Math.max(0.2, Math.min(rodHalf*0.6, meta.capH*0.6));
  const yMinCenter = (meta.yFace - tip) - rodHalf;
  const y = yMinCenter + ratio * stroke;

  rod.position.y = y;
  eye.position.y = y + rodHalf + eyeHalf*1.2;
}
