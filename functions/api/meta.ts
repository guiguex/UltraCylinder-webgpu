// functions/api/meta.ts — Cloudflare Pages Function
// Renvoie les séries + matériaux disponibles (miroir de src/models.ts).

export const onRequestGet: PagesFunction = async () => {
  const SERIES_DB = {
    HTR: {
      wp_psi: 2500,
      bores_in: [2.0, 2.5, 3.0, 3.5, 4.0],
      rod_in: { 2.0: 1.125, 2.5: 1.25, 3.0: 1.375, 3.5: 1.5, 4.0: 1.75 },
      ports: { 2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8" },
      pin_in: { 2.0: 1.0, 2.5: 1.125, 3.0: 1.125, 3.5: 1.125, 4.0: 1.0 },
      min_retracted_extra: 10.25,
    },
    HTH: {
      wp_psi: 2500,
      bores_in: [3.0, 3.5, 4.0, 5.0],
      rod_in: { 3.0: 1.375, 3.5: 1.5, 4.0: 1.75, 5.0: 2.0 },
      ports: { 3.0: "ORB", 3.5: "ORB", 4.0: "ORB", 5.0: "ORB" },
      pin_in: { 3.0: 1.25, 3.5: 1.25, 4.0: 1.5, 5.0: 1.5 },
      min_retracted_extra: 11.0,
    },
    HCL: {
      wp_psi: 3000,
      bores_in: [2.0, 2.5, 3.0, 3.5, 4.0],
      rod_in: { 2.0: 1.125, 2.5: 1.375, 3.0: 1.5, 3.5: 1.75, 4.0: 2.0 },
      ports: { 2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8" },
      pin_in: { 2.0: 1.0, 2.5: 1.0, 3.0: 1.0, 3.5: 1.125, 4.0: 1.0 },
      min_retracted_extra: 10.0,
    },
    HBU: {
      wp_psi: 3000,
      bores_in: [1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 5.0],
      rod_in: { 1.5: 1.0, 2.0: 1.25, 2.5: 1.5, 3.0: 1.5, 3.5: 1.75, 4.0: 2.0, 5.0: 2.5 },
      ports: { 1.5: "SAE #6", 2.0: "SAE #6", 2.5: "SAE #8", 3.0: "SAE #8", 3.5: "SAE #8", 4.0: "SAE #8", 5.0: "SAE #10" },
      pin_in: { 1.5: 0.75, 2.0: 1.0, 2.5: 1.0, 3.0: 1.0, 3.5: 1.25, 4.0: 1.5, 5.0: 1.75 },
      min_retracted_extra: 9.5,
    },
  };

  const MATERIALS: Record<string, number> = {
    "Acier (A36)": 7850.0,
    "Inox 304": 8000.0,
    "Aluminium 6061-T6": 2700.0,
    "Fonte ductile": 7100.0,
    "Personnalisé…": -1.0,
  };

  return new Response(JSON.stringify({ series_db: SERIES_DB, materials: MATERIALS }), {
    headers: {
      "Content-Type": "application/json;charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
};
