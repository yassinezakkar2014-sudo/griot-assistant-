// LE PALAIS IMPÉRIAL DE LA MONTAGNE ROYALE — sur le plateau sommital (600 m) d'une île-montagne :
// ~6,6 km² (plus que la ville futuriste et la Nouvelle Métropole réunies). Remparts et tours, grande
// avenue, bassins, jardins, pavillons, cité noble, et le Grand Palais à gradins (dômes d'or, tours de
// 240 m, flèche de 480 m) avec un intérieur aménagé : hall, salle du trône, salon, cinéma, salle de
// banquet, grande cuisine, bibliothèque, spa avec piscine, suite royale et chambres d'invités.
// Le palais entier peut devenir FURTIF (vague d'invisibilité).
import * as THREE from "three";
import { G, bus } from "../core";
import { mat } from "./materials";
import { MOUNTAIN, inAirport } from "./countryData";
import { cloakMaterial } from "../game/shipmodel";

export const IMPERIAL = { x: MOUNTAIN.x, z: MOUNTAIN.z, y: MOUNTAIN.top };

export class ImperialPalace {
  root = new THREE.Group();
  stealth = false;
  private originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private sweep: { on: boolean; t: number; parts: { m: THREE.Mesh; x: number }[]; wall: THREE.Mesh } | null = null;
  pad = new THREE.Vector3();
  front = new THREE.Vector3();

  build() {
    const r = this.root;
    G.scene.add(r);
    const C = new THREE.Vector3(IMPERIAL.x, IMPERIAL.y, IMPERIAL.z);
    const Y = C.y;
    const W = (x: number, y: number, z: number) => new THREE.Vector3(C.x + x, Y + y, C.z + z);
    const stone = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.55 });
    const stone2 = new THREE.MeshStandardMaterial({ color: 0xe2d9c8, roughness: 0.6 });
    const marble = mat.marble;
    const gold = mat.gold;
    const glowGold = mat.glowGold;
    const water = new THREE.MeshStandardMaterial({ color: 0x2a9ad8, roughness: 0.05, metalness: 0.3, emissive: 0x0a3a5a, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 });
    const hedge = mat.hedge;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    const add = (o: THREE.Object3D) => {
      o.traverse((m) => {
        if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).castShadow = (m as THREE.Mesh).receiveShadow = true;
      });
      r.add(o);
      return o;
    };
    const solid = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) =>
      G.physics.addBox({ x: C.x + Math.min(x1, x2), y: Y + Math.min(y1, y2), z: C.z + Math.min(z1, z2) }, { x: C.x + Math.max(x1, x2), y: Y + Math.max(y1, y2), z: C.z + Math.max(z1, z2) }, "imperial");
    const box = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, m: THREE.Material, isSolid = true) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1), m);
      b.position.copy(W((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2));
      add(b);
      if (isSolid) solid(x1, y1, z1, x2, y2, z2);
      return b;
    };
    const cyl = (rad: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 24, rTop = rad, isSolid = true) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rad, h, seg), m);
      c.position.copy(W(x, y + h / 2, z));
      add(c);
      if (isSolid) solid(x - rad * 0.75, y, z - rad * 0.75, x + rad * 0.75, y + h, z + rad * 0.75);
      return c;
    };
    const inst = (geo: THREE.BufferGeometry, m: THREE.Material, items: { p: [number, number, number]; s?: [number, number, number]; ry?: number }[]) => {
      const im = new THREE.InstancedMesh(geo, m, Math.max(1, items.length));
      items.forEach((it, i) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.ry ?? 0);
        m4.compose(v.copy(W(...it.p)), q, sc.set(...(it.s ?? [1, 1, 1])));
        im.setMatrixAt(i, m4);
      });
      im.count = items.length;
      im.castShadow = im.receiveShadow = true;
      r.add(im);
      return im;
    };
    let seed = 777;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    // ================================================================ REMPARTS ET TOURS
    const RR = MOUNTAIN.plateau - 60;
    const NSEG = 140;
    const walls: { p: [number, number, number]; s: [number, number, number]; ry: number }[] = [];
    const towers: { p: [number, number, number] }[] = [];
    for (let k = 0; k < NSEG; k++) {
      const a0 = (k / NSEG) * Math.PI * 2,
        a1 = ((k + 1) / NSEG) * Math.PI * 2;
      const am = (a0 + a1) / 2;
      // grande porte au sud (vers le royaume)
      const gate = Math.abs(Math.atan2(Math.sin(am + Math.PI / 2), Math.cos(am + Math.PI / 2))) < 0.03;
      // pas de tour dans l'ouverture de la grande porte (la route impériale y entre)
      const nearGate = Math.abs(Math.atan2(Math.sin(a0 + Math.PI / 2), Math.cos(a0 + Math.PI / 2))) < 0.07;
      if (k % 7 === 0 && !nearGate) towers.push({ p: [Math.cos(a0) * RR, 0, Math.sin(a0) * RR] });
      if (gate) continue;
      const x0 = Math.cos(a0) * RR,
        z0 = Math.sin(a0) * RR,
        x1 = Math.cos(a1) * RR,
        z1 = Math.sin(a1) * RR;
      const len = Math.hypot(x1 - x0, z1 - z0);
      walls.push({ p: [(x0 + x1) / 2, 22, (z0 + z1) / 2], s: [len + 1, 44, 9], ry: -Math.atan2(z1 - z0, x1 - x0) });
      for (let u = 0; u <= 1; u += 0.125) solid(x0 + (x1 - x0) * u - 5, 0, z0 + (z1 - z0) * u - 5, x0 + (x1 - x0) * u + 5, 44, z0 + (z1 - z0) * u + 5);
    }
    inst(new THREE.BoxGeometry(1, 1, 1), stone2, walls);
    const crenels: { p: [number, number, number]; s: [number, number, number]; ry: number }[] = [];
    for (const w of walls) for (let k = -3; k <= 3; k++) crenels.push({ p: [w.p[0] + Math.cos(-w.ry) * k * (w.s[0] / 7), 46, w.p[2] + Math.sin(-w.ry) * k * (w.s[0] / 7)], s: [4, 4, 9.5], ry: w.ry });
    inst(new THREE.BoxGeometry(1, 1, 1), stone2, crenels);
    inst(new THREE.CylinderGeometry(16, 18, 1, 24), stone, towers.map((t) => ({ p: [t.p[0], 37, t.p[2]] as [number, number, number], s: [1, 74, 1] as [number, number, number] })));
    inst(new THREE.ConeGeometry(19, 30, 24), gold, towers.map((t) => ({ p: [t.p[0], 89, t.p[2]] as [number, number, number] })));
    for (const t of towers) solid(t.p[0] - 13, 0, t.p[2] - 13, t.p[0] + 13, 74, t.p[2] + 13);
    // porte monumentale
    for (const sx of [-1, 1]) {
      cyl(20, 110, stone, sx * 46, 0, -RR, 24);
      cyl(23, 34, gold, sx * 46, 110, -RR, 24, 2, false);
    }
    box(-46, 70, -RR - 8, 46, 92, -RR + 8, stone);
    const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(80, 12), new THREE.MeshBasicMaterial({ map: signTex("CITADELLE ROYALE", "#ffd27a", "#0b1a3a") }));
    gateSign.position.copy(W(0, 80, -RR - 8.2));
    gateSign.rotation.y = Math.PI;
    r.add(gateSign);

    // ================================================================ GRANDE AVENUE, BASSINS, STATUES
    const AV0 = -RR + 10,
      AV1 = -270;
    const avenue = new THREE.Mesh(new THREE.PlaneGeometry(60, AV1 - AV0), new THREE.MeshStandardMaterial({ color: 0xece4d4, roughness: 0.45 }));
    avenue.rotation.x = -Math.PI / 2;
    avenue.position.copy(W(0, 0.12, (AV0 + AV1) / 2));
    r.add(avenue);
    for (const sx of [-1, 1]) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(36, AV1 - AV0 - 120), water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.copy(W(sx * 62, 0.3, (AV0 + AV1) / 2));
      r.add(pool);
      box(sx * 62 - 19, 0, AV0 + 60, sx * 62 - 17, 0.8, AV1 - 60, stone, false);
      box(sx * 62 + 17, 0, AV0 + 60, sx * 62 + 19, 0.8, AV1 - 60, stone, false);
    }
    const lamps: { p: [number, number, number] }[] = [];
    const statues: { p: [number, number, number]; ry: number }[] = [];
    for (let z = AV0 + 40; z < AV1; z += 45)
      for (const sx of [-1, 1]) {
        lamps.push({ p: [sx * 34, 0, z] });
        if (Math.round(z / 45) % 3 === 0) statues.push({ p: [sx * 90, 0, z], ry: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
      }
    inst(new THREE.CylinderGeometry(0.25, 0.35, 12, 8).translate(0, 6, 0), gold, lamps);
    inst(new THREE.SphereGeometry(1.2, 12, 8).translate(0, 12.5, 0), glowGold, lamps);
    inst(new THREE.BoxGeometry(5, 4, 5).translate(0, 2, 0), marble, statues);
    inst(new THREE.CylinderGeometry(1.2, 1.6, 9, 12).translate(0, 8.5, 0), gold, statues);
    inst(new THREE.SphereGeometry(1.5, 16, 12).translate(0, 14.4, 0), gold, statues);
    // fontaines monumentales
    for (const [fx, fz] of [[0, -900], [0, -560], [-500, 300], [500, 300], [-700, -500], [700, -500], [0, 700], [-850, 650], [850, 650]]) {
      if (inAirport(C.x + fx, C.z + fz, 40)) continue;
      cyl(22, 2.5, stone, fx, 0, fz, 48);
      const w = new THREE.Mesh(new THREE.CircleGeometry(20.5, 48), water);
      w.rotation.x = -Math.PI / 2;
      w.position.copy(W(fx, 2.3, fz));
      r.add(w);
      cyl(2.4, 12, stone, fx, 2, fz, 16, 2.4, false);
      cyl(8, 1.5, gold, fx, 14, fz, 24, 8, false);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(3, 18, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
      jet.position.copy(W(fx, 24, fz));
      r.add(jet);
    }

    // ================================================================ JARDINS (haies, arbres, parterres de fleurs)
    const hedges: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const trees: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const flowers: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const inPalace = (x: number, z: number, m = 0) => Math.abs(x) < 430 + m && z > -300 - m && z < 280 + m;
    const onAvenue = (x: number, z: number, m = 0) => (Math.abs(x) < 110 + m && z < -250) || !!inAirport(C.x + x, C.z + z, m) || (Math.abs(x - 560) < 90 + m && Math.abs(z + 700) < 90 + m) || (Math.abs(x + 560) < 70 + m && Math.abs(z + 640) < 90 + m) || (Math.abs(x - 600) < 150 + m && Math.abs(z + 300) < 120 + m);
    for (let k = 0; k < 2400; k++) {
      const a = rnd() * Math.PI * 2,
        d = 200 + Math.sqrt(rnd()) * (RR - 260);
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (inPalace(x, z, 30) || onAvenue(x, z, 20)) continue;
      const kind = rnd();
      if (kind < 0.45) trees.push({ p: [x, 0, z], s: [1 + rnd(), 1 + rnd() * 0.8, 1 + rnd()] });
      else if (kind < 0.75) hedges.push({ p: [x, 1, z], s: [8 + rnd() * 14, 2, 2] });
      else flowers.push({ p: [x, 0.4, z], s: [4 + rnd() * 6, 0.8, 4 + rnd() * 6] });
    }
    inst(new THREE.BoxGeometry(1, 1, 1), hedge, hedges);
    inst(new THREE.CylinderGeometry(0.35, 0.5, 6, 6).translate(0, 3, 0), mat.wood, trees);
    inst(new THREE.IcosahedronGeometry(3.2, 0).translate(0, 8, 0), new THREE.MeshStandardMaterial({ color: 0x2f6a2a, flatShading: true, roughness: 0.9 }), trees);
    const fl = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), flowers);
    const col = new THREE.Color();
    flowers.forEach((_, i) => fl.setColorAt(i, col.setHSL([0.95, 0.12, 0.8, 0.02][i % 4], 0.8, 0.6)));

    // ================================================================ PAVILLONS ET CITÉ NOBLE
    const pav: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const pavDomes: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.2;
      const x = Math.cos(a) * 820,
        z = Math.sin(a) * 820;
      if (onAvenue(x, z, 60)) continue;
      pav.push({ p: [x, 16, z], s: [90, 32, 64] });
      pavDomes.push({ p: [x, 32, z], s: [1, 1, 1] });
      solid(x - 45, 0, z - 32, x + 45, 32, z + 32);
    }
    inst(new THREE.BoxGeometry(1, 1, 1), stone, pav);
    inst(new THREE.SphereGeometry(22, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gold, pavDomes);
    const houses: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const roofs: { p: [number, number, number]; s: [number, number, number] }[] = [];
    for (let k = 0; k < 3000 && houses.length < 520; k++) {
      const a = rnd() * Math.PI * 2,
        d = 470 + rnd() * (RR - 540);
      const x = Math.cos(a) * d,
        z = Math.sin(a) * d;
      if (onAvenue(x, z, 40) || inPalace(x, z, 60)) continue;
      if (pav.some((p) => Math.abs(p.p[0] - x) < 75 && Math.abs(p.p[2] - z) < 60)) continue;
      const w = 18 + rnd() * 16,
        d2 = 18 + rnd() * 16,
        h = 12 + rnd() * 16;
      if (houses.some((hh) => Math.abs(hh.p[0] - x) < (hh.s[0] + w) / 2 + 10 && Math.abs(hh.p[2] - z) < (hh.s[2] + d2) / 2 + 10)) continue;
      houses.push({ p: [x, h / 2, z], s: [w, h, d2] });
      roofs.push({ p: [x, h + 3, z], s: [w * 0.75, 6, d2 * 0.75] });
      solid(x - w / 2, 0, z - d2 / 2, x + w / 2, h, z + d2 / 2);
    }
    inst(new THREE.BoxGeometry(1, 1, 1), stone2, houses);
    inst(new THREE.ConeGeometry(0.75, 1, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: 0x1f3f8f, roughness: 0.5 }), roofs);

    // ================================================================ L'ANCIEN PALAIS a déménagé au bord de l'océan :
    // à sa place, une grande esplanade de la Citadelle avec un bassin miroir, ses 4 tours et sa flèche.
    box(-380, -0.3, -230, 380, 0.05, 230, stone2, false);
    box(-200, 0.05, -120, 200, 0.4, 120, marble);
    box(-190, 0.4, -110, 190, 0.5, 110, water, false);
    // tours d'angle (240 m) et flèche centrale (480 m)
    for (const [tx, tz] of [[-410, -260], [410, -260], [-410, 260], [410, 260]]) {
      cyl(24, 240, stone, tx, 0, tz, 32, 18);
      cyl(20, 50, gold, tx, 240, tz, 32, 1, false);
      const b = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), glowGold);
      b.position.copy(W(tx, 294, tz));
      r.add(b);
    }
    cyl(10, 300, gold, 0, 185, 0, 24, 2, false);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(14), new THREE.MeshStandardMaterial({ color: 0x0a1a3a, emissive: 0x3fa8ff, emissiveIntensity: 2.2, metalness: 0.9, roughness: 0.1 }));
    jewel.scale.set(1, 1.6, 1);
    jewel.position.copy(W(0, 505, 0));
    r.add(jewel);
    // ================================================================ aire du Royal Talon, accès
    this.pad.copy(W(560, 0.4, -700));
    cyl(62, 0.4, new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.5, roughness: 0.5 }), 560, 0, -700, 64);
    const ring = new THREE.Mesh(new THREE.RingGeometry(58, 61, 96), glowGold);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(W(560, 0.45, -700));
    r.add(ring);
    this.front.copy(W(0, 0.3, -320));

    G.world.markers.push({ id: "citadel", name: "Citadelle de la Montagne Royale", pos: W(0, 0, 0), icon: "🏰", visible: () => true });
    const centre = W(0, 0, 0);
    G.palace.updaters.push((dt, t) => {
      r.visible = G.camera.position.distanceTo(centre) < 11000;
      if (!r.visible) return;
      jewel.rotation.y += dt * 0.5;
      jewel.position.y = Y + 505 + Math.sin(t * 0.8) * 4;
      this.updateSweep(dt);
    });
  }

  // ---------------------------------------------------------------- mode furtif du palais
  /** Vague d'invisibilité d'ouest en est sur tout le palais (environ 4 s). */
  setStealth(on: boolean) {
    if (on === this.stealth || this.sweep) return;
    this.stealth = on;
    const parts: { m: THREE.Mesh; x: number }[] = [];
    const c = new THREE.Vector3();
    const box = new THREE.Box3();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.fx) return;
      if ((m as any).isInstancedMesh) c.copy(this.root.position).setX(IMPERIAL.x + (Math.random() - 0.5) * 2600);
      else box.setFromObject(m).getCenter(c);
      if (on) this.originals.set(m, m.material);
      parts.push({ m, x: c.x });
    });
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(3200, 700),
      new THREE.MeshBasicMaterial({ color: on ? 0x7fdcff : 0xffd27a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    wall.rotation.y = Math.PI / 2;
    wall.userData.fx = true;
    this.root.add(wall);
    this.sweep = { on, t: 0, parts, wall };
    G.audio.whoosh(3, on ? 2400 : 120, on ? 100 : 2400, 0.3);
    bus.emit("cloak:fx", on);
    bus.emit("shake", 0.4);
    bus.emit("toast", { text: on ? "👁‍🗨 Le Palais Impérial devient furtif… il disparaît du paysage." : "✨ Le Palais Impérial réapparaît dans toute sa splendeur." });
  }

  private updateSweep(dt: number) {
    const s = this.sweep;
    if (!s) return;
    s.t += dt;
    const k = Math.min(1, s.t / 4);
    const x = IMPERIAL.x - 1500 + 3000 * k;
    s.wall.position.set(x, IMPERIAL.y + 250, IMPERIAL.z);
    (s.wall.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - Math.max(0, k - 0.9) * 10);
    const cloak = cloakMaterial();
    for (const p of s.parts) {
      if (p.x > x) continue;
      if (s.on) p.m.material = cloak;
      else if (this.originals.has(p.m)) p.m.material = this.originals.get(p.m)!;
    }
    if (k >= 1) {
      this.root.remove(s.wall);
      s.wall.geometry.dispose();
      if (!s.on) this.originals.clear();
      this.sweep = null;
    }
  }
}

function signTex(text: string, fg: string, bg: string) {
  const cv = document.createElement("canvas");
  cv.width = 1024;
  cv.height = 160;
  const c = cv.getContext("2d")!;
  c.fillStyle = bg;
  c.fillRect(0, 0, 1024, 160);
  c.fillStyle = fg;
  c.font = "bold 72px Georgia, serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, 512, 84);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
