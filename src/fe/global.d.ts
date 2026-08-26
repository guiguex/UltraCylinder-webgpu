// Ce fichier est un module (car on exporte des types), donc
// toutes les variables globales doivent être déclarées dans `declare global`.

export type Series = 'HC' | 'HD';

export interface Spec {
  series: Series;
  bore_in: number; rod_in: number; stroke_in: number;
  extend_ratio: number;
  color_rgb: [number, number, number];
  material_name: string; material_density_kg_m3: number;
  port: string; pin_in: number; work_pressure_psi: number;
  rod_internal_allow_in: number;
}

export interface Derived {
  piston_area_in2: number; annulus_area_in2: number;
  force_extend_lb: number; force_retract_lb: number;
  retracted_len_in: number; extended_len_in: number;
  volume_m3: number; mass_kg: number; mass_lb: number;
}

declare global {
  const BABYLON: any;
  const alpine: any;
  const preactHooks: {
    useState<T>(init: T): [T, (v: T | ((prev: T) => T)) => void];
    useEffect(effect: () => void | (() => void), deps?: any[]): void;
  };

  const preact: {
    h: any; render: any; // mini surface suffisant pour ce fichier
  };

  // (optionnel, si tu utilises Alpine dans d’autres .ts)
  const Alpine: any;

  interface Window {
    UCAPI: {
      meta:   () => Promise<any>;
      state:  () => Promise<any>;
      save:   (partial: Partial<Spec>) => Promise<any>;
      derive: () => Promise<any>;
    };
    UC?: { derived?: (spec: Spec) => Derived };
  }
}
