import type { Spec } from "./global";

window.UCAPI = {
  meta:   async () => (await fetch("./api/meta")).json(),
  state:  async () => (await fetch("./api/state")).json(),
  save:   async (partial: Partial<Spec>) => fetch("./api/state", {
            method: "POST",
            headers: {"Content-Type":"application/json"},
            body: JSON.stringify(partial)
          }).then(r => r.json()),
  derive: async () => (await fetch("./api/derived")).json()
};
export {};
