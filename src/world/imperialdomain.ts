// DOMAINE DU PALAIS IMPÉRIAL — au bord de l'océan (ouest du royaume).
// Remparts crénelés avec tours et 4 portes (barrières automatiques), cour d'honneur, jardins à la française,
// jetée sur l'océan, aire d'atterrissage, et l'Avenue Impériale qui file tout droit jusqu'au centre-ville.
import * as THREE from "three";
import { G, bus } from "../core";
import { mat } from "./materials";
import { furniture } from "../game/deco";
import { ZONES } from "./terrain";
import type { GrandPalace } from "./grandpalace";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const H = ZONES.imperial.h;
/** enceinte (remparts) */
export const RAMPART = { x1: -1830, x2: -850, z1: 70, z2: 970 };
const AV = ZONES.avenue;
/** emplacements réservés aux installations (concert, défilé, nid, aire d'atterrissage) */
export const DOMAIN_SLOTS = {
  concert: V3(-1020, H, 234),
  podium: V3(-1680, H, 234),
  nest: V3(-1680, H, 760),
  pad: V3(-1020, H, 860),
  event: V3(-1350, H, 640)
};

interface Gate {
  id: string;
  name: string;
  c: THREE.Vector3;
  axis: "x" | "z"; // le mur est parallèle à cet axe
  w: number;
  bar: THREE.Group;
  body: { enabled: boolean };
  t: number;
}

export function buildDomain(gp: GrandPalace) {
  const root = gp.domain;
  G.scene.add(root);
  const stone = new THREE.MeshStandardMaterial({ color: 0xeee4cf, roughness: 0.6 });
  const stone2 = new THREE.MeshStandardMaterial({ color: 0xd8c8a6, roughness: 0.65 });
  const gold = mat.gold;
  const roofBlue = new THREE.MeshStandardMaterial({ color: 0x1f3f8f, roughness: 0.45, metalness: 0.2 });
  const paving = new THREE.MeshStandardMaterial({ color: 0xd8cfbe, roughness: 0.8 });
  const road = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.85 });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();

  const box = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, m: THREE.Material | null, solid = true) => {
    const ax = Math.min(x1, x2), bx = Math.max(x1, x2), ay = Math.min(y1, y2), by = Math.max(y1, y2), az = Math.min(z1, z2), bz = Math.max(z1, z2);
    if (solid) G.physics.addBox({ x: ax, y: ay, z: az }, { x: bx, y: by, z: bz }, "imperial");
    if (!m) return null;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, bz - az), m);
    b.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    b.castShadow = by - ay < 8;
    b.receiveShadow = true;
    root.add(b);
    return b;
  };
  const cyl = (r: number, h: number, m: THREE.Material, x: number, y: number, z: number, solid = false, seg = 24, rTop = r) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), m);
    c.position.set(x, y + h / 2, z);
    c.castShadow = c.receiveShadow = true;
    root.add(c);
    if (solid) G.physics.addBox({ x: x - r * 0.85, y, z: z - r * 0.85 }, { x: x + r * 0.85, y: y + h, z: z + r * 0.85 }, "imperial");
    return c;
  };
  const inst = (geo: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], cols?: THREE.Color[]) => {
    const im = new THREE.InstancedMesh(geo, m, mats.length);
    mats.forEach((mm, i) => {
      im.setMatrixAt(i, mm);
      if (cols) im.setColorAt(i, cols[i]);
    });
    im.castShadow = im.receiveShadow = true;
    root.add(im);
    return im;
  };
  const M = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) => m4.clone().compose(V3(x, y, z), q.clone().setFromAxisAngle(V3(0, 1, 0), ry), V3(sx, sy, sz));
  const deco = (kind: Parameters<typeof furniture>[0], x: number, z: number, ry = 0, s = 1.4, y = H) => {
    const f = furniture(kind, x, y, z, ry, s);
    root.add(f);
    return f;
  };
  const lamps: THREE.Matrix4[] = [];
  const lampHeads: THREE.Matrix4[] = [];
  const lamp = (x: number, z: number, y = H) => {
    lamps.push(M(x, y + 3.5, z, 0, 1, 7, 1));
    lampHeads.push(M(x, y + 7.3, z));
  };
  const posts: THREE.Matrix4[] = [];
  const rails: THREE.Matrix4[] = [];
  /** barrière dorée (grille basse) le long d'un segment horizontal, solide */
  const fence = (x1: number, z1: number, x2: number, z2: number, y = H, solid = true) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const ry = Math.atan2(-(z2 - z1), x2 - x1);
    for (let d = 0; d <= len; d += 2.5) posts.push(M(x1 + ((x2 - x1) * d) / len, y + 0.6, z1 + ((z2 - z1) * d) / len, 0, 1, 1.2, 1));
    for (const hh of [0.35, 1.1]) rails.push(M((x1 + x2) / 2, y + hh, (z1 + z2) / 2, ry, len, 1, 1));
    if (solid) G.physics.addBox({ x: Math.min(x1, x2) - 0.15, y, z: Math.min(z1, z2) - 0.15 }, { x: Math.max(x1, x2) + 0.15, y: y + 1.2, z: Math.max(z1, z2) + 0.15 }, "imperial");
  };

  // ================================================================ REMPARTS : 16 m, crénelés, tours, 4 portes
  const R = RAMPART;
  const WH = 16,
    WT = 5;
  const merlons: THREE.Matrix4[] = [];
  const gates: Gate[] = [];
  const tower = (x: number, z: number, r = 7.5, h = 28) => {
    cyl(r, h, stone, x, H - 2, z, true, 28);
    cyl(r + 0.6, 1, gold, x, H + h - 4, z, false, 28);
    cyl(r + 1, 2, stone2, x, H + h - 2, z, false, 28);
    cyl(r + 1.2, r * 1.6, roofBlue, x, H + h, z, false, 28, 0.3);
    cyl(0.25, 5, gold, x, H + h + r * 1.6, z, false, 8, 0.05);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshStandardMaterial({ color: 0x0b1a3a, emissive: 0x3a2a08, side: THREE.DoubleSide }));
    flag.position.set(x + 1.6, H + h + r * 1.6 + 4, z);
    flag.userData.flag = true;
    root.add(flag);
  };
  const wallRun = (axis: "x" | "z", at: number, from: number, to: number, gaps: { c: number; w: number }[]) => {
    const cuts = [from, ...gaps.flatMap((g) => [g.c - g.w / 2, g.c + g.w / 2]), to];
    for (let i = 0; i < cuts.length; i += 2) {
      const a = cuts[i],
        b = cuts[i + 1];
      if (b - a < 1) continue;
      if (axis === "x") box(a, H - 3, at - WT / 2, b, H + WH, at + WT / 2, stone);
      else box(at - WT / 2, H - 3, a, at + WT / 2, H + WH, b, stone);
      for (let d = a + 1.5; d < b - 1; d += 4)
        for (const side of [-1, 1]) {
          if (axis === "x") merlons.push(M(d, H + WH + 1, at + side * (WT / 2 - 0.5), 0, 2, 2, 1));
          else merlons.push(M(at + side * (WT / 2 - 0.5), H + WH + 1, d, 0, 1, 2, 2));
        }
    }
    // bandeau doré à mi-hauteur
    if (axis === "x") box(from, H + 9, at - WT / 2 - 0.15, to, H + 9.6, at + WT / 2 + 0.15, gold, false);
    else box(at - WT / 2 - 0.15, H + 9, from, at + WT / 2 + 0.15, H + 9.6, to, gold, false);
  };
  const gateDefs: { id: string; name: string; axis: "x" | "z"; at: number; c: number; w: number }[] = [
    { id: "east", name: "Porte de la Ville (Avenue Impériale)", axis: "z", at: R.x2, c: AV.z, w: 34 },
    { id: "west", name: "Porte de la Mer (jetée)", axis: "z", at: R.x1, c: 470, w: 20 },
    { id: "south", name: "Porte du Sud (jardins)", axis: "x", at: R.z1, c: -1000, w: 18 },
    { id: "north", name: "Porte du Nord", axis: "x", at: R.z2, c: -1350, w: 20 }
  ];
  for (const at of [R.z1, R.z2]) wallRun("x", at, R.x1, R.x2, gateDefs.filter((g) => g.axis === "x" && g.at === at));
  for (const at of [R.x1, R.x2]) wallRun("z", at, R.z1, R.z2, gateDefs.filter((g) => g.axis === "z" && g.at === at));
  inst(new THREE.BoxGeometry(1, 1, 1), stone, merlons);
  for (const x of [R.x1, R.x2]) for (const z of [R.z1, R.z2]) tower(x, z, 10, 34);
  for (let x = R.x1 + 245; x < R.x2 - 100; x += 245) for (const z of [R.z1, R.z2]) if (!gateDefs.some((g) => g.axis === "x" && g.at === z && Math.abs(g.c - x) < 40)) tower(x, z);
  for (let z = R.z1 + 225; z < R.z2 - 100; z += 225) for (const x of [R.x1, R.x2]) if (!gateDefs.some((g) => g.axis === "z" && g.at === x && Math.abs(g.c - z) < 40)) tower(x, z);
  // portes : 2 tours, arche dorée, enseigne, guérites, barrière levante automatique
  const barRed = new THREE.MeshStandardMaterial({ color: 0xc81a2a, roughness: 0.5 });
  const barWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
  for (const gd of gateDefs) {
    const along = (d: number) => (gd.axis === "x" ? V3(gd.c + d, 0, gd.at) : V3(gd.at, 0, gd.c + d));
    const half = gd.w / 2;
    for (const s of [-1, 1]) {
      const p = along(s * (half + 7));
      tower(p.x, p.z, 7.5, 32);
      // guérite
      const g2 = along(s * (half - 2.5));
      const out = gd.axis === "x" ? V3(0, 0, gd.at === R.z1 ? -1 : 1) : V3(gd.at === R.x1 ? -1 : 1, 0, 0);
      const gp2 = g2.clone().addScaledVector(out, 6);
      box(gp2.x - 1.3, H, gp2.z - 1.3, gp2.x + 1.3, H + 3, gp2.z + 1.3, barWhite);
      box(gp2.x - 1.6, H + 3, gp2.z - 1.6, gp2.x + 1.6, H + 3.4, gp2.z + 1.6, roofBlue, false);
    }
    const a = along(-half - 1),
      b = along(half + 1);
    box(Math.min(a.x, b.x) - (gd.axis === "z" ? WT / 2 + 0.5 : 0), H + 18, Math.min(a.z, b.z) - (gd.axis === "x" ? WT / 2 + 0.5 : 0), Math.max(a.x, b.x) + (gd.axis === "z" ? WT / 2 + 0.5 : 0), H + 24, Math.max(a.z, b.z) + (gd.axis === "x" ? WT / 2 + 0.5 : 0), stone2, false);
    box(Math.min(a.x, b.x) - (gd.axis === "z" ? WT / 2 + 0.8 : 0), H + 24, Math.min(a.z, b.z) - (gd.axis === "x" ? WT / 2 + 0.8 : 0), Math.max(a.x, b.x) + (gd.axis === "z" ? WT / 2 + 0.8 : 0), H + 25, Math.max(a.z, b.z) + (gd.axis === "x" ? WT / 2 + 0.8 : 0), gold, false);
    const center = along(0).setY(H);
    const sign = signPlane(gd.id === "east" ? "♛ PORTE IMPÉRIALE ♛" : gd.name.split(" (")[0].toUpperCase(), Math.min(gd.w + 6, 34));
    for (const s of [-1, 1]) {
      const sg = sign.clone();
      if (gd.axis === "x") {
        sg.position.set(center.x, H + 21, center.z + s * (WT / 2 + 0.9));
        sg.rotation.y = s > 0 ? 0 : Math.PI;
      } else {
        sg.position.set(center.x + s * (WT / 2 + 0.9), H + 21, center.z);
        sg.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      root.add(sg);
    }
    // barrière levante (rouge et blanche) qui s'ouvre toute seule quand on approche
    const bar = new THREE.Group();
    const pivot = along(-half + 0.6).setY(H + 1.1);
    bar.position.copy(pivot);
    if (gd.axis === "z") bar.rotation.y = -Math.PI / 2;
    for (let i = 0; i < Math.floor(gd.w - 1.2); i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(1, 0.3, 0.3), i % 2 ? barRed : barWhite);
      seg.position.x = i + 0.5;
      bar.add(seg);
    }
    root.add(bar);
    box(pivot.x - 0.5, H, pivot.z - 0.5, pivot.x + 0.5, H + 1.3, pivot.z + 0.5, barRed);
    const lo = along(-half),
      hi = along(half);
    const body = G.physics.addBox({ x: Math.min(lo.x, hi.x) - (gd.axis === "z" ? 0.3 : 0), y: H, z: Math.min(lo.z, hi.z) - (gd.axis === "x" ? 0.3 : 0) }, { x: Math.max(lo.x, hi.x) + (gd.axis === "z" ? 0.3 : 0), y: H + 1.4, z: Math.max(lo.z, hi.z) + (gd.axis === "x" ? 0.3 : 0) }, "imperial-gate");
    gates.push({ id: gd.id, name: gd.name, c: center, axis: gd.axis, w: gd.w, bar, body, t: 0 });
    G.world.markers.push({ id: "imperial-gate-" + gd.id, name: gd.name, pos: center.clone(), icon: "⛩", visible: () => true });
  }

  // ================================================================ cour d'honneur, avenue intérieure, barrières dorées
  box(-1480, H - 0.4, 545, -1220, H + 0.02, 735, paving, false);
  box(R.x2, H - 0.4, AV.z - 15, -1220, H + 0.03, AV.z + 15, road, false);
  for (const s of [-1, 1]) box(R.x2, H + 0.03, AV.z + s * 15 - 0.4, -1220, H + 0.06, AV.z + s * 15 + 0.4, gold, false);
  for (let x = R.x2 - 20; x > -1220; x -= 30) for (const s of [-1, 1]) lamp(x, AV.z + s * 18);
  // barrières dorées le long de l'avenue intérieure (ouvertures tous les 90 m)
  for (let x = R.x2 - 10; x > -1215; x -= 90) for (const s of [-1, 1]) fence(x, AV.z + s * 20, Math.max(-1215, x - 70), AV.z + s * 20);
  // barrière autour de la cour d'honneur (ouverte côté avenue et côté palais)
  fence(-1480, 735, -1220, 735);
  fence(-1480, 545, -1480, 735);
  fence(-1220, 680, -1220, 735);
  fence(-1220, 545, -1220, 600);
  for (const [x, z] of [[-1430, 705], [-1270, 705]]) {
    cyl(13, 1, stone, x, H, z, true, 48);
    const w = cyl(12.2, 0.2, new THREE.MeshStandardMaterial({ color: 0x3aa8e8, roughness: 0.03, metalness: 0.4, emissive: 0x0a3050, emissiveIntensity: 0.5 }), x, H + 0.85, z, false, 48);
    void w;
    cyl(1.4, 5, stone, x, H + 1, z, false, 20, 0.8);
    deco("statue", x, z, 0, 1.6, H + 6);
  }
  for (let x = -1460; x <= -1240; x += 20) for (const z of [560, 725]) if (Math.abs(x + 1350) > 30) deco("statue", x, z, z > 600 ? Math.PI : 0, 1.4);
  for (let x = -1470; x <= -1230; x += 40) lamp(x, 740);

  // ================================================================ jardins à la française (sud) et canal
  const hedge = mat.hedge;
  box(-1360, H - 0.3, 147, -1340, H + 0.02, 390, new THREE.MeshStandardMaterial({ color: 0x2a9ad8, roughness: 0.05, metalness: 0.3, emissive: 0x0a3a5a, emissiveIntensity: 0.35 }), false);
  for (const s of [-1, 1]) box(-1350 + s * 10.5, H, 147, -1350 + s * 11.5, H + 0.5, 390, stone2);
  const hedges: THREE.Matrix4[] = [];
  const flowers: THREE.Matrix4[] = [];
  const fcol: THREE.Color[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const cx = -1350 + s * (40 + j * 45),
          cz = 175 + i * 65;
        if (Math.abs(cx - DOMAIN_SLOTS.concert.x) < 60 && Math.abs(cz - DOMAIN_SLOTS.concert.z) < 70) continue;
        for (const [w, d, ox, oz] of [[36, 1.4, 0, -22], [36, 1.4, 0, 22], [1.4, 44, -18, 0], [1.4, 44, 18, 0]]) {
          hedges.push(M(cx + ox, H + 0.8, cz + oz, 0, w, 1.6, d));
          G.physics.addBox({ x: cx + ox - w / 2, y: H, z: cz + oz - d / 2 }, { x: cx + ox + w / 2, y: H + 1.6, z: cz + oz + d / 2 }, "imperial");
        }
        for (let f = 0; f < 60; f++) {
          flowers.push(M(cx - 15 + ((f * 7.7) % 30), H + 0.35, cz - 19 + ((f * 13.3) % 38), f, 0.6, 0.6, 0.6));
          fcol.push(new THREE.Color().setHSL([0.95, 0.12, 0.8, 0.02, 0.6, 0.15][(f + i + j) % 6], 0.85, 0.6));
        }
      }
  inst(new THREE.BoxGeometry(1, 1, 1), hedge, hedges);
  inst(new THREE.IcosahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), flowers, fcol);
  // grand bassin rond au bout du canal
  cyl(22, 1, stone, -1350, H, 125, true, 64);
  cyl(21, 0.2, new THREE.MeshStandardMaterial({ color: 0x2a9ad8, roughness: 0.05, metalness: 0.3, emissive: 0x0a3a5a, emissiveIntensity: 0.35 }), -1350, H + 0.85, 125, false, 64);
  deco("fontaine", -1350, 125, 0, 3, H + 1);
  // allées d'arbres et parterres à l'ouest, bosquets au nord-est
  const inWing = (x: number, z: number) => x > -1605 && z > 395 && z < 545;
  for (let z = 120; z < 950; z += 30) for (const x of [-1800, -1560]) if ((Math.abs(z - DOMAIN_SLOTS.podium.z) > 50 || x > -1600) && !inWing(x, z) && Math.abs(z - 470) > 12) deco("arbre", x, z, z * 0.1, 1.6);
  for (let x = -1180; x < -880; x += 32) for (const z of [700, 950]) deco("arbre", x, z, x * 0.1, 1.5);
  for (let z = 720; z < 950; z += 30) deco("arbre", -880, z, z, 1.5);
  for (let z = 120; z < 400; z += 40) for (const x of [-1170, -880]) lamp(x, z);
  for (let z = 300; z < 950; z += 60) for (const x of [-1580, -1780]) if (!inWing(x, z)) lamp(x, z);

  // ================================================================ aire d'atterrissage du vaisseau royal
  const P = DOMAIN_SLOTS.pad;
  cyl(40, 0.4, new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.5, roughness: 0.5 }), P.x, H, P.z, false, 64);
  const ring = new THREE.Mesh(new THREE.RingGeometry(36, 38.5, 96), mat.glowGold);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(P.x, H + 0.45, P.z);
  root.add(ring);
  const hTex = signPlane("H", 22);
  hTex.rotation.x = -Math.PI / 2;
  hTex.position.set(P.x, H + 0.46, P.z);
  root.add(hTex);
  gp.pad.set(P.x, H + 0.4, P.z);

  // ================================================================ jetée impériale sur l'océan (porte de la mer)
  const deckY = H + 0.6;
  const pierWood = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 });
  box(-2090, deckY - 0.5, 464, R.x1, deckY, 476, pierWood);
  for (let x = R.x1 - 10; x > -2090; x -= 12) {
    for (const s of [-1, 1]) cyl(0.5, 30, pierWood, x, deckY - 30, 470 + s * 5.5, false, 10);
    for (const s of [-1, 1]) lamp(x, 470 + s * 6.4, deckY);
  }
  box(-2090, deckY, 463.5, R.x1, deckY + 1.1, 464, gold);
  box(-2090, deckY, 476, R.x1, deckY + 1.1, 476.5, gold);
  box(-2090.5, deckY, 463.5, -2090, deckY + 1.1, 476.5, gold);
  // yacht impérial amarré
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(4, 26, 6, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 }));
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.8);
  hull.position.set(-2040, 0.8, 488);
  root.add(hull);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(14, 3.5, 6), new THREE.MeshStandardMaterial({ color: 0x0b1a3a, roughness: 0.2, metalness: 0.5 }));
  cab.position.set(-2036, 5, 488);
  root.add(cab);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, 6.6), gold);
  stripe.position.set(-2040, 2.6, 488);
  root.add(stripe);
  G.interact.add({
    id: "imperial-pier",
    pos: V3(-2080, deckY + 1, 470),
    radius: 6,
    enabled: () => G.mode === "foot",
    label: () => "🌊 Admirer l'océan depuis la jetée",
    action: () => bus.emit("toast", { text: "🌊 Les vagues, les mouettes, le yacht impérial… et derrière toi, le Palais Impérial qui brille au soleil." })
  });

  // ================================================================ AVENUE IMPÉRIALE : du portail est jusqu'au centre-ville
  const x0 = R.x2,
    x1 = AV.x2 + 40;
  const n = 120;
  const pos: number[] = [];
  const idx: number[] = [];
  const side: number[] = [];
  const sIdx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = G.physics.terrain(x, AV.z) + 0.08;
    pos.push(x, y, AV.z - 15, x, y, AV.z + 15);
    for (const s of [-1, 1]) side.push(x, y + 0.18, AV.z + s * 15, x, y + 0.18, AV.z + s * 20);
    if (i < n) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      for (const k of [0, 2]) {
        const b = i * 4 + k;
        sIdx.push(b, b + 1, b + 4, b + 1, b + 5, b + 4);
      }
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  const roadMesh = new THREE.Mesh(rg, road);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(side, 3));
  sg.setIndex(sIdx);
  sg.computeVertexNormals();
  const walk = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.8, side: THREE.DoubleSide }));
  walk.receiveShadow = true;
  root.add(walk);
  // marquage doré au centre, lampadaires, arbres, drapeaux
  const dash: THREE.Matrix4[] = [];
  const trees: THREE.Matrix4[] = [];
  for (let x = x0 + 10; x < x1 - 5; x += 12) dash.push(M(x, G.physics.terrain(x, AV.z) + 0.12, AV.z, 0, 6, 0.04, 0.5));
  inst(new THREE.BoxGeometry(1, 1, 1), mat.glowGold, dash);
  for (let x = x0 + 20; x < x1 - 10; x += 36)
    for (const s of [-1, 1]) {
      const gy = G.physics.terrain(x, AV.z + s * 18);
      lamp(x, AV.z + s * 18, gy);
      trees.push(M(x + 18, gy, AV.z + s * 24));
    }
  for (const t of trees) {
    const p = new THREE.Vector3().setFromMatrixPosition(t);
    if (G.physics.pointInSolid(p.clone().setY(p.y + 2))) continue;
    deco("arbre", p.x, p.z, p.x * 0.1, 1.4, p.y);
  }
  // arche de bienvenue à l'entrée de la ville
  const ax = AV.x2 - 150;
  const ay = G.physics.terrain(ax, AV.z);
  for (const s of [-1, 1]) {
    cyl(2.2, 22, stone, ax, ay, AV.z + s * 21, true, 20);
    cyl(2.6, 1.2, gold, ax, ay + 22, AV.z + s * 21, false, 20);
  }
  box(ax - 2.5, ay + 22, AV.z - 23, ax + 2.5, ay + 26, AV.z + 23, stone2, false);
  box(ax - 2.8, ay + 26, AV.z - 23.5, ax + 2.8, ay + 27, AV.z + 23.5, gold, false);
  for (const s of [-1, 1]) {
    const sgn = signPlane("AVENUE IMPÉRIALE", 34);
    sgn.position.set(ax + s * 2.6, ay + 24, AV.z);
    sgn.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    root.add(sgn);
  }

  // ================================================================ instances finales (lampadaires, barrières)
  inst(new THREE.CylinderGeometry(0.16, 0.22, 1, 10), mat.graphite, lamps);
  inst(new THREE.SphereGeometry(0.55, 14, 10), mat.glowGold, lampHeads);
  inst(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), gold, posts);
  inst(new THREE.BoxGeometry(1, 0.08, 0.08), gold, rails);

  // ================================================================ repères, panneaux, gardes
  G.world.markers.push(
    { id: "imperial", name: "Palais Impérial", pos: V3(-1350, 0, 470), icon: "♛", visible: () => true },
    { id: "imperial-avenue", name: "Avenue Impériale", pos: V3(0, 0, AV.z), icon: "🛣", visible: () => true },
    { id: "imperial-pier", name: "Jetée impériale", pos: V3(-2000, 0, 470), icon: "⚓", visible: () => true }
  );
  for (const gd of gates) {
    const g0 = gd.c.clone();
    G.interact.add({
      id: "imperial-guard-" + gd.id,
      pos: () => g0.clone().setY(H + 1),
      radius: 12,
      enabled: () => G.mode === "foot",
      label: () => `💂 Garde de la ${gd.name.split(" (")[0]}`,
      action: () =>
        bus.emit("toast", {
          text:
            gd.id === "east"
              ? "💂 « Bienvenue, Majesté ! L'Avenue Impériale mène tout droit au centre-ville. La barrière s'ouvre toute seule devant vous. »"
              : gd.id === "south"
                ? "💂 « Au sud, le chemin de la plage et du pont de Zuria. Les jardins à la française sont juste derrière moi. »"
                : gd.id === "west"
                  ? "💂 « La jetée et le yacht impérial vous attendent au bord de l'océan. »"
                  : "💂 « Au nord, la route du parc d'attractions. Bonne promenade, Majesté ! »"
        })
    });
  }

  // ================================================================ animation : barrières automatiques, drapeaux
  const flags = root.children.filter((o) => o.userData.flag);
  G.palace.updaters.push((dt, t) => {
    if (!root.visible) return;
    const p = G.mode === "car" || G.mode === "ship" || G.mode === "boat" ? G.camera.position : G.player.position;
    for (const g of gates) {
      const near = Math.hypot(p.x - g.c.x, p.z - g.c.z) < 32;
      g.t = Math.max(0, Math.min(1, g.t + (near ? dt * 1.2 : -dt * 0.8)));
      g.bar.rotation.z = g.t * (Math.PI / 2) * 0.95;
      g.body.enabled = g.t < 0.3;
    }
    for (let i = 0; i < flags.length; i++) flags[i].rotation.y = Math.sin(t * 2 + i) * 0.25;
  });
}

/** panneau doré sur fond bleu nuit */
function signPlane(text: string, w: number) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = text.length <= 2 ? 1024 : 160;
  const x = c.getContext("2d")!;
  const tall = c.height === 1024;
  x.fillStyle = tall ? "rgba(0,0,0,0)" : "#0b1a3a";
  x.fillRect(0, 0, 1024, c.height);
  x.strokeStyle = "#ffd27a";
  x.lineWidth = tall ? 40 : 8;
  if (!tall) x.strokeRect(10, 10, 1004, 140);
  x.fillStyle = "#ffd27a";
  x.font = tall ? "bold 700px Georgia, serif" : `bold ${Math.min(76, Math.floor(1800 / text.length))}px Georgia, serif`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 512, tall ? 540 : 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, (w * c.height) / 1024), new THREE.MeshBasicMaterial({ map: t, transparent: tall, side: THREE.DoubleSide }));
}
