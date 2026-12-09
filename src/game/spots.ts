// Trouve un emplacement libre (sans bâtiment) pour poser une nouvelle installation dans le monde.
import * as THREE from "three";
import { G } from "../core";

export function findFree(cands: THREE.Vector3[], hx: number, hz: number, from = 3000): THREE.Vector3 {
  for (const c of cands) {
    const y0 = G.physics.ground(c.x, c.y + from, c.z, from + 500).y;
    let ok = true;
    let lo = Infinity,
      hi = -Infinity;
    for (let x = -hx; x <= hx && ok; x += hx / 3)
      for (let z = -hz; z <= hz && ok; z += hz / 3) {
        const p = new THREE.Vector3(c.x + x, y0 + 1.2, c.z + z);
        if (G.physics.pointInSolid(p) || G.physics.pointInSolid(p.clone().setY(y0 + 6))) ok = false;
        const g = G.physics.ground(p.x, y0 + 30, p.z, 60).y;
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
      }
    if (ok && hi - lo < 4 && lo > 0.5) return new THREE.Vector3(c.x, y0, c.z);
  }
  const c = cands[0];
  return new THREE.Vector3(c.x, G.physics.ground(c.x, c.y + from, c.z, from + 500).y, c.z);
}

/** candidats autour du Palais Impérial (domaine au bord de l'océan), relatifs au parvis */
export function imperialCands(...offs: [number, number][]) {
  const f = G.grand.front;
  return offs.map(([dx, dz]) => new THREE.Vector3(f.x + dx, f.y, f.z + dz));
}
