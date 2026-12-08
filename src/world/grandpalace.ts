// LE GRAND PALAIS IMPÉRIAL — intérieur géant (220 m × 140 m, 8 étages de 9 m) relié au Palais Impérial.
// Atrium central sous un dôme de verre, 4 ascenseurs vitrés, escalier d'honneur, et un thème par étage :
// RDC Grand Hall · 1 Trône & Conseil · 2 Salle de bal · 3 Bibliothèque & Galerie · 4 Banquet & Cuisines
// · 5 Piscine & Spa · 6 Suites royales · 7 Observatoire & Salle du trésor.
import * as THREE from "three";
import { G, bus } from "../core";
import { mat } from "./materials";
import { furniture } from "../game/deco";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const GRAND = V3(-9000, 4200, -6000);
const HX = 110,
  HZ = 70,
  FH = 9,
  N = 8,
  A = 18; // demi-côté de l'atrium
export const GRAND_FLOORS = [
  { n: "RDC", name: "Grand Hall d'honneur", icon: "🏛️" },
  { n: "1", name: "Salle du Trône & Conseil", icon: "👑" },
  { n: "2", name: "Salle de bal", icon: "💃" },
  { n: "3", name: "Bibliothèque & Galerie d'art", icon: "📚" },
  { n: "4", name: "Banquet & Cuisines royales", icon: "🍽️" },
  { n: "5", name: "Piscine & Spa", icon: "🏊" },
  { n: "6", name: "Suites royales", icon: "🛏️" },
  { n: "7", name: "Observatoire & Trésor", icon: "🔭" }
];
const CABINS: [number, number][] = [
  [15, 15],
  [-15, 15],
  [15, -15],
  [-15, -15]
];

interface Cabin {
  g: THREE.Group;
  doors: { body: { enabled: boolean }; mesh: THREE.Mesh; k: number }[];
  x: number;
  z: number;
  y: number;
  target: number;
  floor: number;
}

export class GrandPalace {
  root = new THREE.Group();
  inside = false;
  floor = 0;
  private common = new THREE.Group();
  private floors: THREE.Group[] = [];
  private cabins: Cabin[] = [];
  private panel!: HTMLDivElement;
  private panelCabin = 0;
  private tiles: THREE.InstancedMesh | null = null;
  private water: THREE.Mesh[] = [];
  private spout: THREE.Mesh | null = null;
  private lights: { pos: THREE.Vector3; color: number; intensity: number; distance?: number }[][] = [];
  private lastFloor = -1;
  entry = new THREE.Vector3();

  build() {
    G.scene.add(this.root);
    this.root.add(this.common);
    for (let k = 0; k < N; k++) {
      const g = new THREE.Group();
      this.floors.push(g);
      this.root.add(g);
    }
    this.root.visible = false;
    this.entry.copy(GRAND).add(V3(0, 0.2, HZ - 5));
    this.shell();
    this.stairs();
    this.elevators();
    this.hall(0);
    this.throne(1);
    this.ballroom(2);
    this.library(3);
    this.banquet(4);
    this.pool(5);
    this.suites(6);
    this.observatory(7);
    this.makePanel();
    // lumières par étage (le moteur garde un petit nombre de lampes actives : celles de l'étage du joueur)
    for (let k = 0; k < N; k++) {
      const y = GRAND.y + k * FH + 6.5;
      const warm = [0xffe2b8, 0xffd2a0, 0xfff0d8, 0xffe6c0, 0xffd8a8, 0xbfe8ff, 0xffe0c8, 0xc8d8ff][k];
      this.lights.push([
        { pos: V3(GRAND.x - 70, y, GRAND.z), color: warm, intensity: 90, distance: 60 },
        { pos: V3(GRAND.x + 70, y, GRAND.z), color: warm, intensity: 90, distance: 60 },
        { pos: V3(GRAND.x - 40, y, GRAND.z + 45), color: warm, intensity: 70, distance: 45 },
        { pos: V3(GRAND.x + 40, y, GRAND.z - 45), color: warm, intensity: 70, distance: 45 },
        { pos: V3(GRAND.x, y + 1, GRAND.z), color: 0xfff4e0, intensity: 80, distance: 50 },
        { pos: V3(GRAND.x, y, GRAND.z + 50), color: warm, intensity: 70, distance: 45 }
      ]);
    }
    const self = this;
    G.palace.zones.push({
      contains: (p) => self.isIn(p),
      get lights() {
        return self.lights[self.floor] ?? [];
      }
    });
    // entrée depuis le Palais Impérial + sortie
    G.interact.add({
      id: "grand-enter",
      pos: () => G.imperial.front.clone().add(V3(0, 1, 6)),
      radius: 5,
      enabled: () => G.mode === "foot",
      label: () => "👑 Entrer dans le Grand Palais (intérieur géant, 8 étages)",
      action: () => this.enter()
    });
    G.interact.add({ id: "grand-exit", pos: V3(GRAND.x, GRAND.y + 1, GRAND.z + HZ - 1.5), radius: 3, enabled: () => this.inside, label: () => "🚪 Sortir du Grand Palais", action: () => this.exit() });
    G.palace.updaters.push((dt, t) => this.update(dt, t));
  }

  isIn(p: THREE.Vector3) {
    return Math.abs(p.x - GRAND.x) < HX + 2 && Math.abs(p.z - GRAND.z) < HZ + 2 && p.y > GRAND.y - 3 && p.y < GRAND.y + N * FH + 30;
  }

  enter(floor = 0) {
    this.inside = true;
    this.root.visible = true;
    G.player.teleport(floor === 0 ? this.entry.clone() : V3(GRAND.x + (floor === 5 ? -22 : 22), GRAND.y + floor * FH + 0.2, GRAND.z + 15), 0);
    G.player.yaw = floor === 0 ? 0 : floor === 5 ? Math.PI / 2 : -Math.PI / 2;
    bus.emit("toast", { text: "👑 Bienvenue au Grand Palais Impérial — 8 étages. Les ascenseurs vitrés sont autour de l'atrium (E pour choisir l'étage). Escalier d'honneur au nord." });
  }

  exit() {
    this.inside = false;
    G.player.teleport(G.imperial.front.clone().add(V3(0, 0, 10)), 0);
  }

  // ============================================================== outils de construction
  private grp(k: number) {
    return k < 0 ? this.common : this.floors[k];
  }
  private box(k: number, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, m: THREE.Material | null, solid = true) {
    const ax = Math.min(x1, x2),
      bx = Math.max(x1, x2),
      ay = Math.min(y1, y2),
      by = Math.max(y1, y2),
      az = Math.min(z1, z2),
      bz = Math.max(z1, z2);
    if (solid) G.physics.addBox({ x: GRAND.x + ax, y: GRAND.y + ay, z: GRAND.z + az }, { x: GRAND.x + bx, y: GRAND.y + by, z: GRAND.z + bz }, "grand");
    if (!m) return null;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, bz - az), m);
    b.position.set(GRAND.x + (ax + bx) / 2, GRAND.y + (ay + by) / 2, GRAND.z + (az + bz) / 2);
    b.receiveShadow = true;
    b.castShadow = by - ay < 6;
    this.grp(k).add(b);
    return b;
  }
  private cyl(k: number, r: number, h: number, m: THREE.Material, x: number, y: number, z: number, solid = false, seg = 24, rTop = r) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), m);
    c.position.set(GRAND.x + x, GRAND.y + y + h / 2, GRAND.z + z);
    c.castShadow = c.receiveShadow = true;
    this.grp(k).add(c);
    if (solid) G.physics.addBox({ x: GRAND.x + x - r, y: GRAND.y + y, z: GRAND.z + z - r }, { x: GRAND.x + x + r, y: GRAND.y + y + h, z: GRAND.z + z + r }, "grand");
    return c;
  }
  private F(k: number, kind: Parameters<typeof furniture>[0], x: number, z: number, ry = 0, s = 1.4) {
    const f = furniture(kind, GRAND.x + x, GRAND.y + k * FH, GRAND.z + z, ry, s);
    this.grp(k).add(f);
    return f;
  }
  private ia(k: number, id: string, x: number, z: number, label: string, fn: () => void, yOff = 1) {
    G.interact.add({ id: `grand-${id}`, pos: V3(GRAND.x + x, GRAND.y + k * FH + yOff, GRAND.z + z), radius: 3.2, enabled: () => this.inside && this.floor === k && G.mode === "foot", label: () => label, action: fn });
  }
  /** instances : une géométrie répétée beaucoup de fois en une seule passe de rendu */
  private inst(k: number, geo: THREE.BufferGeometry, m: THREE.Material, mats: THREE.Matrix4[], colors?: THREE.Color[]) {
    const im = new THREE.InstancedMesh(geo, m, mats.length);
    mats.forEach((mm, i) => {
      im.setMatrixAt(i, mm);
      if (colors) im.setColorAt(i, colors[i]);
    });
    im.castShadow = im.receiveShadow = true;
    this.grp(k).add(im);
    return im;
  }
  private M(x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) {
    return new THREE.Matrix4().compose(V3(GRAND.x + x, GRAND.y + y, GRAND.z + z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ry), V3(sx, sy, sz));
  }
  private label(k: number, text: string, x: number, y: number, z: number, ry = 0, w = 14) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#0b1a3a";
    ctx.fillRect(0, 0, 1024, 128);
    ctx.strokeStyle = "#ffd27a";
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 1008, 112);
    ctx.fillStyle = "#ffd27a";
    ctx.font = "bold 58px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 512, 66);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), new THREE.MeshBasicMaterial({ map: t }));
    p.position.set(GRAND.x + x, GRAND.y + y, GRAND.z + z);
    p.rotation.y = ry;
    this.grp(k).add(p);
  }

  // ============================================================== structure : dalles, façades, atrium, dôme
  private shell() {
    const floorMats = [0xd8c8a8, 0xc8b08a, 0xc4bcd8, 0xc8b490, 0xd0bc98, 0xb8d0d8, 0xd0bcb0, 0xb0a8c8].map(
      (c) => new THREE.MeshStandardMaterial({ map: (mat.floor as THREE.MeshStandardMaterial).map, color: c, roughness: 0.12, metalness: 0.08 })
    );
    const ceilM = new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.7 });
    const wallM = new THREE.MeshStandardMaterial({ color: 0xd9c6a2, roughness: 0.55 });
    const pilM = (mat.marble as THREE.MeshStandardMaterial).clone();
    pilM.color.setHex(0xe8dcc4);
    const winM = new THREE.MeshPhysicalMaterial({ color: 0x8fb8e0, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    const gold = mat.gold;
    // dalles (avec trémies : atrium, escalier d'honneur au 1er)
    for (let k = 0; k <= N; k++) {
      const y = k * FH;
      const holes: [number, number, number, number][] = k === 0 ? [] : [[-A, -A, A, A]];
      if (k === 1) holes.push([-7, -40, 7, -22]);
      this.slab(-1, y, holes, k < N ? floorMats[k] : ceilM, ceilM);
      // corniche dorée au plafond le long des façades
      if (k > 0) {
        this.box(-1, -HX, y - 1.1, -HZ, HX, y - 0.6, -HZ + 0.4, gold, false);
        this.box(-1, -HX, y - 1.1, HZ - 0.4, HX, y - 0.6, HZ, gold, false);
      }
    }
    // façades : murs pleins (collision) + pilastres + grandes fenêtres
    for (let k = 0; k < N; k++) {
      const y0 = k * FH;
      for (const sz of [-1, 1]) {
        this.box(-1, -HX, y0, sz * HZ, HX, y0 + FH - 0.6, sz * (HZ + 0.5), null);
        this.box(-1, -HX, y0, sz * (HZ - 0.1), HX, y0 + 1.2, sz * (HZ + 0.4), wallM, false);
        const pil: THREE.Matrix4[] = [];
        for (let x = -HX; x <= HX; x += 10) pil.push(this.M(x, y0 + FH / 2 - 0.3, sz * (HZ - 0.4), 0, 1.6, FH - 0.6, 1.2));
        this.inst(-1, new THREE.BoxGeometry(1, 1, 1), pilM, pil);
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * HX, FH - 2.2), winM);
        w.position.set(GRAND.x, GRAND.y + y0 + 1.2 + (FH - 2.2) / 2, GRAND.z + sz * (HZ + 0.2));
        this.common.add(w);
      }
      for (const sx of [-1, 1]) {
        this.box(-1, sx * HX, y0, -HZ, sx * (HX + 0.5), y0 + FH - 0.6, HZ, null);
        this.box(-1, sx * (HX - 0.1), y0, -HZ, sx * (HX + 0.4), y0 + 1.2, HZ, wallM, false);
        const pil: THREE.Matrix4[] = [];
        for (let z = -HZ; z <= HZ; z += 10) pil.push(this.M(sx * (HX - 0.4), y0 + FH / 2 - 0.3, z, 0, 1.2, FH - 0.6, 1.6));
        this.inst(-1, new THREE.BoxGeometry(1, 1, 1), pilM, pil);
        const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * HZ, FH - 2.2), winM);
        w.rotation.y = Math.PI / 2;
        w.position.set(GRAND.x + sx * (HX + 0.2), GRAND.y + y0 + 1.2 + (FH - 2.2) / 2, GRAND.z);
        this.common.add(w);
      }
    }
    // garde-corps de l'atrium (verre + main courante dorée), ouverts devant les ascenseurs
    const railGlass = new THREE.MeshPhysicalMaterial({ color: 0xd8f0ff, roughness: 0.05, transparent: true, opacity: 0.3, depthWrite: false });
    for (let k = 1; k < N; k++) {
      const y = k * FH;
      for (const s of [-1, 1]) {
        this.box(-1, -12, y, s * A - 0.1, 12, y + 1.1, s * A + 0.1, railGlass);
        this.box(-1, -12, y + 1.1, s * A - 0.12, 12, y + 1.2, s * A + 0.12, gold, false);
        this.box(-1, s * A - 0.1, y, -12, s * A + 0.1, y + 1.1, 12, railGlass);
        this.box(-1, s * A - 0.12, y + 1.1, -12, s * A + 0.12, y + 1.2, 12, gold, false);
      }
    }
    // grandes colonnes de l'atrium sur toute la hauteur (entre les ascenseurs)
    for (const [x, z] of [
      [0, A + 1.5],
      [0, -A - 1.5],
      [A + 1.5, 0],
      [-A - 1.5, 0]
    ])
      for (let k = 0; k < N; k++) {
        this.cyl(-1, 0.9, FH - 0.6, pilM, x, k * FH, z, true, 24);
        this.cyl(-1, 1.15, 0.5, gold, x, k * FH, z, false, 24);
        this.cyl(-1, 1.15, 0.5, gold, x, k * FH + FH - 1.1, z, false, 24);
      }
    // dôme de verre et d'or au-dessus de l'atrium
    const top = N * FH;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(A * 1.45, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    );
    dome.position.set(GRAND.x, GRAND.y + top, GRAND.z);
    this.common.add(dome);
    for (let i = 0; i < 16; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(A * 1.45, 0.18, 6, 48, Math.PI), gold);
      rib.position.copy(dome.position);
      rib.rotation.y = (i / 16) * Math.PI;
      this.common.add(rib);
    }
    const crown = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), mat.glowGold);
    crown.position.set(GRAND.x, GRAND.y + top + A * 1.45, GRAND.z);
    this.common.add(crown);
    // lustres de cristal (un par aile et par étage)
    const crystal = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.92 });
    const chand: THREE.Matrix4[] = [];
    const drops: THREE.Matrix4[] = [];
    for (let k = 0; k < N; k++)
      for (const [x, z] of [
        [-65, 0],
        [65, 0],
        [-65, -45],
        [65, 45],
        [-65, 45],
        [65, -45],
        [0, 45],
        [0, -50]
      ]) {
        const y = (k + 1) * FH - 2.4;
        chand.push(this.M(x, y, z, 0, 1, 1, 1));
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          drops.push(this.M(x + Math.cos(a) * 1.6, y - 0.4 - (i % 3) * 0.35, z + Math.sin(a) * 1.6, a, 1, 1, 1));
        }
      }
    this.inst(-1, new THREE.TorusGeometry(1.7, 0.12, 8, 32).rotateX(Math.PI / 2), gold, chand);
    this.inst(-1, new THREE.OctahedronGeometry(0.22, 0).scale(1, 2.2, 1), crystal, drops);
  }

  /** dalle d'un étage avec des trémies rectangulaires (découpage en grille) */
  private slab(k: number, y: number, holes: [number, number, number, number][], top: THREE.Material, under: THREE.Material) {
    const xs = [-HX, HX, ...holes.flatMap((h) => [h[0], h[2]])].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v !== a[i - 1]);
    const zs = [-HZ, HZ, ...holes.flatMap((h) => [h[1], h[3]])].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v !== a[i - 1]);
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < zs.length - 1; j++) {
        const cx = (xs[i] + xs[i + 1]) / 2,
          cz = (zs[j] + zs[j + 1]) / 2;
        if (holes.some((h) => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue;
        this.box(k, xs[i], y - 0.5, zs[j], xs[i + 1], y, zs[j + 1], top);
        if (y > 0) this.box(k, xs[i], y - 0.62, zs[j], xs[i + 1], y - 0.5, zs[j + 1], under, false);
      }
  }

  // ============================================================== escalier d'honneur (RDC → 1er)
  private stairs() {
    const marble = (mat.marble as THREE.MeshStandardMaterial).clone();
    marble.color.setHex(0xfbf8f2);
    const carpet = new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.9 });
    for (let i = 0; i < 20; i++) {
      const z1 = -22 - i * 0.9,
        z2 = z1 - 0.9;
      const h = (i + 1) * 0.45;
      this.box(-1, -7, 0, z1, 7, h, z2, marble);
      this.box(-1, -3, h, z1, 3, h + 0.03, z2, carpet, false);
    }
    for (const s of [-1, 1]) {
      // rampes dorées inclinées + balustres
      const len = Math.hypot(18, 9);
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, len), mat.gold);
      r.position.set(GRAND.x + s * 7, GRAND.y + 4.5 + 1.1, GRAND.z - 31);
      r.rotation.x = Math.atan2(9, 18);
      this.common.add(r);
      for (let i = 0; i < 20; i += 2) this.box(-1, s * 7 - 0.08, 0, -22 - i * 0.9, s * 7 + 0.08, (i + 1) * 0.45 + 1.1, -22 - i * 0.9 - 0.16, mat.gold, false);
      // garde-corps autour de la trémie à l'étage
      this.box(-1, s * 7 - 0.1, FH, -40, s * 7 + 0.1, FH + 1.1, -22, mat.gold);
    }
    this.box(-1, -7, FH, -22.1, 7, FH + 1.1, -21.9, mat.gold);
  }

  // ============================================================== 4 ascenseurs vitrés
  private elevators() {
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfefff, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    const frame = mat.gold;
    // cages vitrées (décor) sur toute la hauteur
    for (const [cx, cz] of CABINS) {
      for (const [dx, dz] of [
        [-3, -3],
        [3, -3],
        [-3, 3],
        [3, 3]
      ]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.18, N * FH, 0.18), frame);
        p.position.set(GRAND.x + cx + dx, GRAND.y + (N * FH) / 2, GRAND.z + cz + dz);
        this.common.add(p);
      }
    }
    CABINS.forEach(([cx, cz], i) => {
      const g = new THREE.Group();
      const fl = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, 6), mat.darkFloor);
      fl.position.y = -0.15;
      g.add(fl);
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(6, 0.15, 6), frame);
      ceil.position.y = 3.2;
      g.add(ceil);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(4, 0.05, 4), mat.glowWhite);
      lamp.position.y = 3.1;
      g.add(lamp);
      // vitres côté atrium (côtés ouverts côté étages)
      const sx = Math.sign(cx),
        sz = Math.sign(cz);
      const w1 = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.1), glass);
      w1.position.set(0, 1.55, -sz * 3);
      g.add(w1);
      const w2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.1), glass);
      w2.rotation.y = Math.PI / 2;
      w2.position.set(-sx * 3, 1.55, 0);
      g.add(w2);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(6, 0.06, 0.06), mat.glowCyan);
      strip.position.set(0, 0.05, -sz * 3);
      g.add(strip);
      const btn = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.06), mat.glowGold);
      btn.position.set(-sx * 2.96, 1.4, 0);
      btn.rotation.y = Math.PI / 2;
      g.add(btn);
      g.position.set(GRAND.x + cx, GRAND.y + 0.0, GRAND.z + cz);
      this.common.add(g);
      G.physics.addDynamic(fl, "elevator");
      const cab: Cabin = { g, x: cx, z: cz, y: 0, target: 0, floor: 0, doors: [] };
      // portes palières (étages 1+) : fermées tant que la cabine n'est pas là
      const doorM = new THREE.MeshPhysicalMaterial({ color: 0xffe6a8, metalness: 0.6, roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false });
      for (let k = 1; k < N; k++) {
        const y = k * FH;
        for (const side of [0, 1]) {
          const x1 = side === 0 ? sx * A : cx - 3,
            x2 = side === 0 ? sx * A + sx * 0.12 : cx + 3,
            z1 = side === 0 ? cz - 3 : sz * A,
            z2 = side === 0 ? cz + 3 : sz * A + sz * 0.12;
          const body = G.physics.addBox({ x: GRAND.x + Math.min(x1, x2), y: GRAND.y + y, z: GRAND.z + Math.min(z1, z2) }, { x: GRAND.x + Math.max(x1, x2), y: GRAND.y + y + 3, z: GRAND.z + Math.max(z1, z2) }, "grand");
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1), 3, Math.abs(z2 - z1)), doorM);
          mesh.position.set(GRAND.x + (x1 + x2) / 2, GRAND.y + y + 1.5, GRAND.z + (z1 + z2) / 2);
          this.common.add(mesh);
          cab.doors.push({ body, mesh, k });
        }
      }
      this.cabins.push(cab);
      G.interact.add({
        id: `grand-lift-${i}`,
        pos: () => g.position.clone().add(V3(0, 1, 0)),
        radius: 3.6,
        enabled: () => this.inside && Math.abs(G.player.position.y - g.position.y) < 2 && cab.target === cab.floor,
        label: () => `🛗 Ascenseur ${i + 1} — choisir l'étage`,
        action: () => this.openPanel(i)
      });
      // boutons d'appel à chaque étage (sur le palier à côté de la cabine)
      for (let k = 0; k < N; k++) {
        G.interact.add({
          id: `grand-call-${i}-${k}`,
          pos: V3(GRAND.x + cx + sx * 6, GRAND.y + k * FH + 1, GRAND.z + cz),
          radius: 2.6,
          enabled: () => this.inside && this.floor === k && cab.floor !== k && Math.abs(G.player.position.y - (GRAND.y + k * FH)) < 2,
          label: () => `🛗 Appeler l'ascenseur ${i + 1} (il est au ${GRAND_FLOORS[cab.floor].n})`,
          action: () => this.go(i, k)
        });
      }
    });
  }

  private go(i: number, k: number) {
    const c = this.cabins[i];
    c.target = k;
    G.audio.whoosh(0.6, 200, 600, 0.05);
    if (k !== c.floor) bus.emit("toast", { text: `🛗 Ascenseur ${i + 1} → ${GRAND_FLOORS[k].icon} ${GRAND_FLOORS[k].n} · ${GRAND_FLOORS[k].name}` });
  }

  private makePanel() {
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const f = (e.target as HTMLElement).closest<HTMLElement>("[data-f]")?.dataset.f;
      if (f === undefined) return;
      this.panel.hidden = true;
      if (f !== "close") this.go(this.panelCabin, +f);
    };
  }

  private openPanel(i: number) {
    this.panelCabin = i;
    const cur = this.cabins[i].floor;
    this.panel.innerHTML =
      `<div class="gp-title">🛗 Ascenseur royal ${i + 1} — Grand Palais</div><div class="gp-grid">` +
      GRAND_FLOORS.map((f, k) => `<button data-f="${k}" ${k === cur ? "disabled" : ""}><span style="font-size:20px">${f.icon}</span><span><b>${f.n}</b> · ${f.name}</span></button>`)
        .reverse()
        .join("") +
      `</div><p>Touches 0 à 7 aussi possibles.</p><button class="gp-close" data-f="close">Fermer</button>`;
    this.panel.hidden = false;
  }

  // ============================================================== RDC : Grand Hall d'honneur
  private hall(k: number) {
    const y = 0;
    const carpet = new THREE.MeshStandardMaterial({ color: 0x9a1022, roughness: 0.92 });
    const goldEdge = mat.gold;
    this.box(k, -3.5, y, A + 3, 3.5, y + 0.04, HZ - 1, carpet, false);
    this.box(k, -3.7, y, A + 3, -3.5, y + 0.05, HZ - 1, goldEdge, false);
    this.box(k, 3.5, y, A + 3, 3.7, y + 0.05, HZ - 1, goldEdge, false);
    // porte monumentale (sortie)
    const door = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshStandardMaterial({ color: 0x2a1a10, emissive: 0xffd89a, emissiveIntensity: 0.55 }));
    door.position.set(GRAND.x, GRAND.y + 3.5, GRAND.z + HZ - 0.15);
    door.rotation.y = Math.PI;
    this.floors[k].add(door);
    this.box(k, -4.6, 0, HZ - 0.6, -4, 8, HZ - 0.1, goldEdge, false);
    this.box(k, 4, 0, HZ - 0.6, 4.6, 8, HZ - 0.1, goldEdge, false);
    this.box(k, -4.6, 7, HZ - 0.6, 4.6, 8, HZ - 0.1, goldEdge, false);
    this.label(k, "♛  GRAND PALAIS IMPÉRIAL  ♛", 0, 8.4, HZ - 0.7, Math.PI, 18);
    // statues le long de l'allée
    for (let z = 28; z < HZ - 6; z += 9) for (const s of [-1, 1]) this.F(k, "statue", s * 8, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1.3);
    // fontaine de l'atrium
    const stone = (mat.marble as THREE.MeshStandardMaterial).clone();
    this.cyl(k, 8, 0.8, stone, 0, 0, 0, true, 48);
    const w = this.cyl(k, 7.4, 0.1, new THREE.MeshStandardMaterial({ color: 0x3aa8e8, roughness: 0.03, metalness: 0.4, emissive: 0x0a3050, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }), 0, 0.75, 0, false, 48);
    this.water.push(w);
    this.cyl(k, 1.2, 3.5, stone, 0, 0.8, 0, false, 24, 0.7);
    this.cyl(k, 3, 0.4, stone, 0, 4.3, 0, false, 32);
    this.F(k, "statue", 0, 0, 0, 1.2).position.y = GRAND.y + 4.7;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(GRAND.x, GRAND.y + 3, GRAND.z);
    this.floors[k].add(sp);
    this.spout = sp;
    // ouest : galerie des portraits · est : salon d'accueil + réception
    this.label(k, "GALERIE DES PORTRAITS", -65, 6.5, HZ - 1, Math.PI);
    this.paintings(k, -95, -35, -HZ + 0.8, 0);
    this.paintings(k, -95, -35, HZ - 0.8, Math.PI);
    this.label(k, "SALON D'ACCUEIL", 65, 6.5, HZ - 1, Math.PI);
    for (const [x, z] of [
      [50, 30],
      [80, 30],
      [50, -30],
      [80, -30]
    ]) {
      this.F(k, "tapis", x, z, 0, 1.6);
      this.F(k, "canape", x, z - 3, 0, 1.4);
      this.F(k, "canape", x, z + 3, Math.PI, 1.4);
      this.F(k, "table", x, z, 0, 0.6);
    }
    this.F(k, "piano", 95, 0, -Math.PI / 2, 1.6);
    this.ia(k, "piano", 93, 0, "🎹 Jouer du piano", () => (G.audio.whoosh?.(1.2, 260, 900, 0.06), bus.emit("toast", { text: "🎹 Une valse royale résonne dans le Grand Hall…" })));
    this.box(k, 30, 0, 50, 44, 1.2, 54, new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.4 }));
    this.box(k, 29.8, 1.2, 49.8, 44.2, 1.3, 54.2, goldEdge, false);
    this.ia(k, "desk", 37, 48, "🛎️ Réception : demander la visite", () =>
      bus.emit("toast", { text: "🛎️ Bienvenue ! Ascenseurs autour de l'atrium : 1 Trône · 2 Bal · 3 Bibliothèque · 4 Banquet · 5 Piscine · 6 Suites · 7 Observatoire." })
    );
    for (let i = 0; i < 10; i++) this.F(k, "plante", -20 + (i % 2) * 40, 22 + Math.floor(i / 2) * 9, 0, 1.3);
    this.colonnades(k);
  }

  private colonnades(k: number) {
    const pil = (mat.marble as THREE.MeshStandardMaterial).clone();
    pil.color.setHex(0xfaf6ee);
    const cols: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    for (const sx of [-1, 1])
      for (let x = 30; x <= 100; x += 14)
        for (const z of [-22, 22]) {
          cols.push(this.M(sx * x, k * FH + (FH - 0.6) / 2, z, 0, 1, FH - 0.6, 1));
          caps.push(this.M(sx * x, k * FH + 0.25, z), this.M(sx * x, k * FH + FH - 0.85, z));
          G.physics.addBox({ x: GRAND.x + sx * x - 0.8, y: GRAND.y + k * FH, z: GRAND.z + z - 0.8 }, { x: GRAND.x + sx * x + 0.8, y: GRAND.y + k * FH + FH - 0.6, z: GRAND.z + z + 0.8 }, "grand");
        }
    this.inst(k, new THREE.CylinderGeometry(0.75, 0.8, 1, 20), pil, cols);
    this.inst(k, new THREE.BoxGeometry(2, 0.5, 2), mat.gold, caps);
  }

  private paintings(k: number, x1: number, x2: number, z: number, ry: number) {
    for (let x = x1, i = 0; x <= x2; x += 10, i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.6), new THREE.MeshStandardMaterial({ map: paintingTex(i * 7 + k * 13 + Math.round(x)), roughness: 0.7 }));
      p.position.set(GRAND.x + x, GRAND.y + k * FH + 3.6, GRAND.z + z + (ry === 0 ? 0.06 : -0.06));
      p.rotation.y = ry;
      this.floors[k].add(p);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 0.12), mat.gold);
      fr.position.copy(p.position).add(V3(0, 0, ry === 0 ? -0.07 : 0.07));
      this.floors[k].add(fr);
    }
  }

  // ============================================================== 1 : Salle du Trône & Salle du Conseil
  private throne(k: number) {
    const y = k * FH;
    const red = new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.9 });
    this.label(k, "SALLE DU TRÔNE", -65, y + 7, A + 4.2, 0);
    // estrade à 3 marches au fond ouest
    for (let i = 0; i < 3; i++) this.box(k, -106 + i * 1.5, y, -16 + i * 1.5, -96 - i * 0 + 6 - i * 1.5, y + 0.45 * (i + 1), 16 - i * 1.5, mat.gold);
    const t = this.F(k, "trone", -101, 0, -Math.PI / 2, 2.6);
    t.position.y = GRAND.y + y + 1.35;
    this.ia(k, "throne", -99, 0, "👑 S'asseoir sur le Trône impérial", () => G.player.sit(V3(GRAND.x - 100.5, GRAND.y + y + 2.2, GRAND.z), -Math.PI / 2), 2);
    this.box(k, -96, y, -3, -30, y + 0.04, 3, red, false);
    // bannières royales
    const banner = new THREE.MeshStandardMaterial({ color: 0x9a1022, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x200004 });
    for (let x = -100; x <= -34; x += 11)
      for (const s of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6), banner);
        b.position.set(GRAND.x + x, GRAND.y + y + 5, GRAND.z + s * (HZ - 1.2));
        this.floors[k].add(b);
        const c = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), mat.glowGold);
        c.position.copy(b.position).add(V3(0, 1, -s * 0.02));
        c.rotation.y = s > 0 ? Math.PI : 0;
        this.floors[k].add(c);
      }
    for (const z of [-12, 12]) for (let x = -90; x <= -40; x += 10) this.F(k, "plante", x, z, 0, 1.2);
    // Salle du Conseil : table ronde, 12 fauteuils, carte holographique
    this.label(k, "SALLE DU CONSEIL", 65, y + 7, A + 4.2, 0);
    this.cyl(k, 9, 1, new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.35 }), 65, y, 0, true, 48);
    this.cyl(k, 9.1, 0.08, mat.gold, 65, y + 1, 0, false, 48);
    const holo = this.cyl(k, 4, 0.05, mat.holo, 65, y + 1.4, 0, false, 40);
    holo.userData.spin = true;
    const chairs: THREE.Matrix4[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      chairs.push(this.M(65 + Math.cos(a) * 11, y + 0.6, Math.sin(a) * 11, -a + Math.PI / 2, 1.2, 1.2, 1.2));
    }
    this.inst(k, chairGeo(), new THREE.MeshStandardMaterial({ color: 0x7a1020, roughness: 0.7 }), chairs);
    this.ia(k, "council", 54, 0, "🗺️ Consulter la carte du royaume", () => bus.emit("ui:map"));
    this.colonnades(k);
  }

  // ============================================================== 2 : Salle de bal
  private ballroom(k: number) {
    const y = k * FH;
    this.label(k, "SALLE DE BAL", -65, y + 7, A + 4.2, 0);
    // piste de danse lumineuse (dalles animées)
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    for (let ix = 0; ix < 16; ix++)
      for (let iz = 0; iz < 12; iz++) {
        mats.push(this.M(-96 + ix * 4, y + 0.03, -22 + iz * 4, 0, 3.9, 0.06, 3.9));
        cols.push(new THREE.Color().setHSL((ix + iz) / 28, 0.8, 0.5));
      }
    this.tiles = this.inst(k, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3 }), mats, cols);
    this.ia(k, "dance", -66, 0, "💃 Danser sur la piste", () => G.emotes.play("dance"));
    // scène de l'orchestre (est) avec piano et pupitres
    this.label(k, "ORCHESTRE ROYAL", 65, y + 7, A + 4.2, 0);
    this.box(k, 50, y, -20, 104, y + 1, 20, new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.4 }));
    this.box(k, 49.8, y + 1, -20.2, 104.2, y + 1.08, 20.2, mat.gold, false);
    const p = this.F(k, "piano", 70, 0, -Math.PI / 2, 1.8);
    p.position.y = GRAND.y + y + 1;
    const stands: THREE.Matrix4[] = [];
    for (let i = 0; i < 14; i++) stands.push(this.M(80 + (i % 7) * 3.2, y + 1.6, -12 + Math.floor(i / 7) * 24 + (i % 2) * 2, -Math.PI / 2, 1, 1, 1));
    this.inst(k, new THREE.BoxGeometry(0.6, 1.2, 0.05), mat.black, stands);
    this.ia(k, "orchestra", 50, 0, "🎻 Demander une valse à l'orchestre", () => (G.emotes.play("dance"), bus.emit("toast", { text: "🎻 L'orchestre royal joue une valse !" })));
    // grand rideau de velours
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(56, 8, 40, 1), new THREE.MeshStandardMaterial({ color: 0x7a0a18, roughness: 0.85, side: THREE.DoubleSide }));
    const pos = curtain.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 1.6) * 0.3);
    curtain.geometry.computeVertexNormals();
    curtain.rotation.y = -Math.PI / 2;
    curtain.position.set(GRAND.x + 106, GRAND.y + y + 4.6, GRAND.z);
    this.floors[k].add(curtain);
    for (let i = 0; i < 6; i++) this.F(k, "canape", -100 + i * 13, -HZ + 3, 0, 1.4);
    this.colonnades(k);
  }

  // ============================================================== 3 : Bibliothèque & Galerie d'art
  private library(k: number) {
    const y = k * FH;
    this.label(k, "BIBLIOTHÈQUE ROYALE", -65, y + 7, A + 4.2, 0);
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.55 });
    const shelves: THREE.Matrix4[] = [];
    const books: THREE.Matrix4[] = [];
    const bookCols: THREE.Color[] = [];
    for (let row = 0; row < 6; row++)
      for (const side of [-1, 1]) {
        const z = side * (32 + row * 6);
        if (Math.abs(z) > HZ - 3) continue;
        shelves.push(this.M(-66, y + 2.6, z, 0, 66, 5.2, 1.2));
        G.physics.addBox({ x: GRAND.x - 99, y: GRAND.y + y, z: GRAND.z + z - 0.6 }, { x: GRAND.x - 33, y: GRAND.y + y + 5.2, z: GRAND.z + z + 0.6 }, "grand");
        for (let lvl = 0; lvl < 5; lvl++)
          for (let b = 0; b < 120; b++) {
            const h = 0.7 + ((b * 7 + lvl * 3) % 5) * 0.07;
            for (const face of [-1, 1]) {
              books.push(this.M(-98.5 + b * 0.54, y + 0.35 + lvl * 1.0 + h / 2, z + face * 0.62, 0, 0.42, h, 0.5));
              bookCols.push(new THREE.Color().setHSL(((b * 37 + lvl * 11 + row) % 100) / 100, 0.45, 0.32));
            }
          }
      }
    this.inst(k, new THREE.BoxGeometry(1, 1, 1), wood, shelves);
    this.inst(k, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), books, bookCols);
    for (const x of [-90, -66, -42]) {
      this.F(k, "table", x, 0, 0, 1);
      this.F(k, "lampe", x + 3, 3, 0, 1);
    }
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 20), new THREE.MeshStandardMaterial({ color: 0x3a7ab8, roughness: 0.5, emissive: 0x0a1a30, emissiveIntensity: 0.4 }));
    globe.position.set(GRAND.x - 30, GRAND.y + y + 2.6, GRAND.z - 12);
    globe.userData.spin = true;
    this.floors[k].add(globe);
    this.cyl(k, 0.3, 1.4, mat.gold, -30, y, -12);
    const facts = [
      "📖 Le premier livre imprimé en Europe date des années 1450.",
      "📖 Les pyramides d'Égypte étaient recouvertes de calcaire blanc poli qui brillait au soleil.",
      "📖 Un dragon des légendes chinoises porte bonheur et apporte la pluie.",
      "📖 La plus grande bibliothèque du monde compte plus de 170 millions de documents.",
      "📖 Les aurores boréales viennent de particules du Soleil qui frappent l'atmosphère."
    ];
    this.ia(k, "read", -66, 2, "📖 Lire un livre", () => bus.emit("toast", { text: facts[Math.floor(Math.random() * facts.length)] }));
    // galerie d'art
    this.label(k, "GALERIE D'ART", 65, y + 7, A + 4.2, 0);
    this.paintings(k, 35, 95, -HZ + 0.8, 0);
    this.paintings(k, 35, 95, HZ - 0.8, Math.PI);
    for (const x of [40, 60, 80, 100]) for (const z of [-30, 30]) this.F(k, "statue", x, z, 0, 1.3);
    for (const x of [50, 70, 90]) this.box(k, x - 3, y, -1, x + 3, y + 0.7, 1, new THREE.MeshStandardMaterial({ color: 0x3a2618 }));
    this.ia(k, "art", 65, 40, "🖼️ Admirer les tableaux", () => bus.emit("toast", { text: "🖼️ Une collection de paysages du royaume, peints à l'huile." }));
    this.colonnades(k);
  }

  // ============================================================== 4 : Banquet & Cuisines
  private banquet(k: number) {
    const y = k * FH;
    this.label(k, "SALLE DU BANQUET", -65, y + 7, A + 4.2, 0);
    const linen = new THREE.MeshStandardMaterial({ color: 0xf8f4ec, roughness: 0.85 });
    const chairs: THREE.Matrix4[] = [];
    const plates: THREE.Matrix4[] = [];
    const candles: THREE.Matrix4[] = [];
    for (const z of [-40, 0, 40]) {
      this.box(k, -100, y, z - 2, -32, y + 1.05, z + 2, linen);
      this.box(k, -100, y + 1.05, z - 0.4, -32, y + 1.08, z + 0.4, new THREE.MeshStandardMaterial({ color: 0x9a1022 }), false);
      for (let x = -97; x <= -35; x += 3) {
        for (const s of [-1, 1]) {
          chairs.push(this.M(x, y + 0.6, z + s * 3, s > 0 ? Math.PI : 0, 1, 1, 1));
          plates.push(this.M(x, y + 1.1, z + s * 1.3, 0, 1, 1, 1));
        }
        if ((x + 97) % 9 === 0) candles.push(this.M(x, y + 1.4, z, 0, 1, 1, 1));
      }
    }
    this.inst(k, chairGeo(), new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.6 }), chairs);
    this.inst(k, new THREE.CylinderGeometry(0.4, 0.3, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), plates);
    this.inst(k, new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), mat.glowGold, candles);
    this.ia(k, "feast", -66, 4, "🍽️ Se régaler au banquet", () => bus.emit("toast", { text: "🍽️ Couscous royal, pastilla et cornes de gazelle… un festin !" }));
    // cuisines
    this.label(k, "CUISINES ROYALES", 65, y + 7, A + 4.2, 0);
    const steel = mat.silver;
    for (const z of [-40, -20, 20, 40]) this.box(k, 34, y, z - 1.5, 100, y + 1.0, z + 1.5, steel);
    this.box(k, 34, y + 1, -44, 100, y + 1.1, -36, mat.black, false);
    const ovens: THREE.Matrix4[] = [];
    for (let x = 38; x <= 96; x += 6) ovens.push(this.M(x, y + 1.6, -HZ + 1.5, 0, 4, 3.2, 2));
    this.inst(k, new THREE.BoxGeometry(1, 1, 1), mat.graphite, ovens);
    this.box(k, 34, y, -HZ + 0.5, 100, y + 3.2, -HZ + 2.5, null);
    this.ia(k, "cook", 65, -17, "👨‍🍳 Cuisiner un plat royal", () => (G.economy?.add?.(5, "Plat royal cuisiné"), bus.emit("toast", { text: "👨‍🍳 Tajine aux pruneaux réussi ! +5 pièces" })));
    this.colonnades(k);
  }

  // ============================================================== 5 : Piscine & Spa
  private pool(k: number) {
    const y = k * FH;
    this.label(k, "PISCINE ROYALE", -65, y + 7, A + 4.2, 0);
    const tile = new THREE.MeshStandardMaterial({ color: 0xeaf6fb, roughness: 0.2 });
    // bassin : rebords + eau (on y entre jusqu'aux genoux)
    this.box(k, -96, y, -26, -36, y + 0.6, -25, tile);
    this.box(k, -96, y, 25, -36, y + 0.6, 26, tile);
    this.box(k, -97, y, -26, -96, y + 0.6, 26, tile);
    this.box(k, -36, y, -26, -35, y + 0.6, -3, tile);
    this.box(k, -36, y, 3, -35, y + 0.6, 26, tile);
    this.box(k, -96, y, -25, -36, y + 0.02, 25, new THREE.MeshStandardMaterial({ color: 0x2a8ac8, roughness: 0.3 }), false);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), new THREE.MeshStandardMaterial({ color: 0x40b8f0, roughness: 0.02, metalness: 0.3, transparent: true, opacity: 0.6, emissive: 0x0a4870, emissiveIntensity: 0.5 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(GRAND.x - 66, GRAND.y + y + 0.5, GRAND.z);
    this.floors[k].add(water);
    this.water.push(water);
    const loungers: THREE.Matrix4[] = [];
    for (let x = -94; x <= -40; x += 6) for (const z of [-32, 32]) loungers.push(this.M(x, y + 0.35, z, 0, 1.2, 0.3, 3));
    this.inst(k, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), loungers);
    for (let x = -100; x <= -30; x += 14) for (const z of [-45, 45]) this.F(k, "arbre", x, z, 0, 1);
    this.ia(k, "swim", -66, 20, "🏊 Se baigner", () => (bus.emit("fade"), G.player.teleport(V3(GRAND.x - 66, GRAND.y + y + 0.1, GRAND.z), Math.PI / 2), bus.emit("toast", { text: "🏊 L'eau est à 28 °C, parfaite !" })));
    // spa : jacuzzi, sauna, aquarium mural
    this.label(k, "SPA IMPÉRIAL", 65, y + 7, A + 4.2, 0);
    this.cyl(k, 6, 0.7, tile, 60, y, 0, true, 40);
    const jz = this.cyl(k, 5.4, 0.1, new THREE.MeshStandardMaterial({ color: 0x6ad8ff, emissive: 0x1a6890, emissiveIntensity: 0.8, transparent: true, opacity: 0.8 }), 60, y + 0.6, 0, false, 40);
    this.water.push(jz);
    this.ia(k, "jacuzzi", 60, 7, "🫧 Se détendre dans le jacuzzi", () => (G.player.sit(V3(GRAND.x + 60, GRAND.y + y + 0.75, GRAND.z + 4), 0), bus.emit("toast", { text: "🫧 Bulles chaudes… détente totale." })));
    const sauna = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.7 });
    this.box(k, 84, y, -40, 104, y + 4, -39.6, sauna);
    this.box(k, 84, y, -40, 84.4, y + 4, -26, sauna);
    this.box(k, 103.6, y, -40, 104, y + 4, -26, sauna);
    this.box(k, 84, y, -26.4, 90, y + 4, -26, sauna);
    this.box(k, 96, y, -26.4, 104, y + 4, -26, sauna);
    this.box(k, 84, y + 4, -40, 104, y + 4.3, -26, sauna, false);
    this.label(k, "SAUNA", 93, y + 4.8, -25.9, 0, 6);
    const aq = new THREE.Mesh(new THREE.PlaneGeometry(40, 5), new THREE.MeshStandardMaterial({ map: aquariumTex(), emissive: 0xffffff, emissiveMap: aquariumTex(), emissiveIntensity: 0.7 }));
    aq.position.set(GRAND.x + 70, GRAND.y + y + 3, GRAND.z + HZ - 0.7);
    aq.rotation.y = Math.PI;
    this.floors[k].add(aq);
    this.colonnades(k);
  }

  // ============================================================== 6 : Suites royales
  private suites(k: number) {
    const y = k * FH;
    const wall = new THREE.MeshStandardMaterial({ color: 0xf4ece0, roughness: 0.7 });
    const names = ["Suite de l'Empereur", "Suite de l'Impératrice", "Suite du Prince", "Suite de la Princesse", "Suite d'Or", "Suite Saphir", "Suite Émeraude", "Suite Rubis"];
    let n = 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        for (let i = 0; i < 2; i++) {
          const x1 = sx * (24 + i * 43),
            x2 = sx * (24 + (i + 1) * 43);
          const zIn = sz * 26,
            zOut = sz * (HZ - 0.5);
          const lo = Math.min(x1, x2),
            hi = Math.max(x1, x2),
            mid = (lo + hi) / 2;
          // murs de la suite, porte côté couloir
          this.box(k, lo, y, zIn - 0.2, mid - 2.5, y + FH - 0.6, zIn + 0.2, wall);
          this.box(k, mid + 2.5, y, zIn - 0.2, hi, y + FH - 0.6, zIn + 0.2, wall);
          this.box(k, mid - 2.5, y + 4, zIn - 0.2, mid + 2.5, y + FH - 0.6, zIn + 0.2, wall, false);
          const inner = sx > 0 ? lo : hi;
          this.box(k, inner - 0.2, y, Math.min(zIn, zOut), inner + 0.2, y + FH - 0.6, Math.max(zIn, zOut), wall);
          this.label(k, names[n], mid, y + 4.8, zIn - sz * 0.25, sz > 0 ? Math.PI : 0, 9);
          const zc = (zIn + zOut) / 2;
          const face = sz > 0 ? Math.PI : 0;
          this.F(k, "tapis", mid, zc, 0, 2);
          this.F(k, "lit", mid - 10, zc + sz * 12, face, 1.8);
          this.F(k, "canape", mid + 10, zc, face + Math.PI, 1.4);
          this.F(k, "tele", mid + 10, zc - sz * 8, face + Math.PI, 1.2);
          this.F(k, "plante", hi - 2, zOut - sz * 2, 0, 1.2);
          this.F(k, "lampe", mid - 16, zc + sz * 12, 0, 1.2);
          this.box(k, mid + 13, y, zOut - sz * 4, mid + 19, y + 0.8, zOut - sz * 1, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
          this.box(k, lo + 1, y, zc - 4, lo + 2, y + 5, zc + 4, new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.5 }));
          const nm = names[n];
          this.ia(k, "bed" + n, mid - 10, zc + sz * 9, "😴 Dormir dans la " + nm, () => (bus.emit("fade"), G.env.setHour((G.env.hour + 8) % 24), bus.emit("toast", { text: `😴 Une nuit royale dans la ${nm}… Bonjour !` })));
          this.ia(k, "dress" + n, lo + 3, zc, "👗 Ouvrir le dressing", () => bus.emit("ui:wardrobe"));
          n++;
        }
    this.label(k, "SUITES ROYALES", 0, y + 7, A + 4.2, 0);
  }

  // ============================================================== 7 : Observatoire & Salle du trésor
  private observatory(k: number) {
    const y = k * FH;
    this.label(k, "OBSERVATOIRE", -65, y + 7, A + 4.2, 0);
    // télescope géant
    this.cyl(k, 3, 1.2, mat.graphite, -70, y, 0, true, 32);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 12, 32), new THREE.MeshStandardMaterial({ color: 0xe8e4d8, metalness: 0.6, roughness: 0.3 }));
    tube.position.set(GRAND.x - 70, GRAND.y + y + 5, GRAND.z);
    tube.rotation.z = -0.7;
    this.floors[k].add(tube);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.15, 10, 32), mat.gold);
    ring.position.copy(tube.position);
    ring.rotation.copy(tube.rotation);
    ring.rotateX(Math.PI / 2);
    this.floors[k].add(ring);
    // ciel étoilé au plafond (planétarium)
    const stars = new THREE.BufferGeometry();
    const sp: number[] = [];
    for (let i = 0; i < 900; i++) sp.push(GRAND.x - 104 + Math.random() * 78, GRAND.y + y + FH - 0.7, GRAND.z - HZ + 2 + Math.random() * (2 * HZ - 4));
    stars.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.floors[k].add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, sizeAttenuation: true })));
    this.box(k, -106, y + FH - 0.69, -HZ + 1, -24, y + FH - 0.62, HZ - 1, new THREE.MeshBasicMaterial({ color: 0x050a1c }), false);
    this.ia(k, "telescope", -66, 3, "🔭 Regarder les étoiles", () => (G.env.setHour(23), bus.emit("toast", { text: "🔭 La nuit tombe sur le royaume… on voit la Lune et la station orbitale !" })));
    // salle du trésor
    this.label(k, "SALLE DU TRÉSOR", 65, y + 7, A + 4.2, 0);
    const coins: THREE.Matrix4[] = [];
    for (let i = 0; i < 700; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.6) * 7;
      const hx = [50, 82][i % 2];
      const h = Math.max(0, 2.4 - r * 0.33);
      coins.push(this.M(hx + Math.cos(a) * r, y + Math.random() * h + 0.1, Math.sin(a) * r + (i % 4 < 2 ? -30 : 30), Math.random() * 3, 1, 1, 1));
    }
    const cg = new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14).rotateX(Math.random());
    this.inst(k, cg, mat.gold, coins);
    const gems: THREE.Matrix4[] = [];
    const gemCols: THREE.Color[] = [];
    for (let i = 0; i < 80; i++) {
      gems.push(this.M(40 + Math.random() * 55, y + 0.4 + Math.random() * 1.2, (Math.random() - 0.5) * 80, Math.random() * 3, 1, 1, 1));
      gemCols.push(new THREE.Color().setHSL([0, 0.33, 0.6, 0.8][i % 4], 0.9, 0.5));
    }
    this.inst(k, new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x442244, emissiveIntensity: 0.6, roughness: 0.05, metalness: 0.3 }), gems, gemCols);
    // couronne impériale dans une vitrine
    this.cyl(k, 1.2, 1.4, mat.marble, 65, y, 0, true, 24);
    const crownM = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.6, 0.6, 16, 1, true), mat.gold);
    crownM.position.set(GRAND.x + 65, GRAND.y + y + 1.9, GRAND.z);
    crownM.userData.spin = true;
    this.floors[k].add(crownM);
    for (let i = 0; i < 8; i++) {
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 8), mat.gold);
      const a = (i / 8) * Math.PI * 2;
      pt.position.set(Math.cos(a) * 0.65, 0.45, Math.sin(a) * 0.65);
      crownM.add(pt);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshStandardMaterial({ color: 0xff2040, emissive: 0x880010 }));
      gem.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
      crownM.add(gem);
    }
    const vit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), mat.glass);
    vit.position.set(GRAND.x + 65, GRAND.y + y + 2.5, GRAND.z);
    this.floors[k].add(vit);
    this.ia(k, "crown", 65, 3.5, "👑 Admirer la Couronne impériale", () => bus.emit("toast", { text: "👑 La Couronne impériale : or massif et 8 rubis. Elle ne quitte jamais sa vitrine !" }));
    this.colonnades(k);
  }

  // ============================================================== boucle
  private update(dt: number, t: number) {
    const p = G.player.position;
    const near = Math.abs(p.x - GRAND.x) < 500 && Math.abs(p.z - GRAND.z) < 500 && Math.abs(p.y - GRAND.y) < 400;
    this.root.visible = near;
    if (!near) {
      this.inside = false;
      return;
    }
    this.inside = this.isIn(p);
    this.floor = Math.max(0, Math.min(N - 1, Math.floor((p.y - GRAND.y + 1) / FH)));
    if (this.floor !== this.lastFloor) {
      this.lastFloor = this.floor;
      this.floors.forEach((g, i) => (g.visible = Math.abs(i - this.floor) <= 1));
      if (this.inside) bus.emit("toast", { text: `${GRAND_FLOORS[this.floor].icon} Étage ${GRAND_FLOORS[this.floor].n} — ${GRAND_FLOORS[this.floor].name}` });
    }
    // ascenseurs
    for (const c of this.cabins) {
      const ty = c.target * FH;
      const d = ty - c.y;
      if (Math.abs(d) > 0.01) {
        const v = Math.min(8, Math.abs(d) * 1.6 + 0.6) * dt;
        c.y += Math.sign(d) * Math.min(Math.abs(d), v);
        c.g.position.y = GRAND.y + c.y;
      } else if (c.floor !== c.target) {
        c.y = ty;
        c.g.position.y = GRAND.y + ty;
        c.floor = c.target;
        G.audio.whoosh(0.3, 900, 1200, 0.04);
      }
      const idle = Math.abs(d) <= 0.01;
      for (const dr of c.doors) {
        const open = idle && c.floor === dr.k;
        dr.body.enabled = !open;
        dr.mesh.visible = !open;
      }
    }
    // touches 0-7 quand le panneau d'ascenseur est ouvert
    if (!this.panel.hidden) for (let k = 0; k < N; k++) if (G.input.hit(`Digit${k}`) || G.input.hit(`Numpad${k}`)) ((this.panel.hidden = true), this.go(this.panelCabin, k));
    // animations
    if (this.tiles && this.floors[2].visible) {
      const c = new THREE.Color();
      for (let i = 0; i < this.tiles.count; i++) {
        const ix = Math.floor(i / 12),
          iz = i % 12;
        c.setHSL((((ix + iz) / 28 + t * 0.15) % 1 + 1) % 1, 0.85, 0.45 + 0.15 * Math.sin(t * 3 + ix * 0.7 - iz * 0.5));
        this.tiles.setColorAt(i, c);
      }
      this.tiles.instanceColor!.needsUpdate = true;
    }
    for (const w of this.water) (w.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(t * 2) * 0.1;
    if (this.spout) this.spout.scale.y = 1 + Math.sin(t * 6) * 0.08;
    for (const g of this.floors)
      if (g.visible)
        for (const o of g.children)
          if (o.userData.spin) o.rotation.y += dt * 0.4;
  }
}

function chairGeo() {
  const seat = new THREE.BoxGeometry(0.9, 0.12, 0.9);
  const back = new THREE.BoxGeometry(0.9, 1.3, 0.12).translate(0, 0.65, 0.42);
  const legs = [-0.38, 0.38].flatMap((x) => [-0.38, 0.38].map((z) => new THREE.BoxGeometry(0.08, 0.6, 0.08).translate(x, -0.3, z)));
  const parts = [seat, back, ...legs];
  // fusion simple de géométries indexées
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  let off = 0;
  for (const g of parts) {
    const p = g.attributes.position.array as Float32Array;
    const n = g.attributes.normal.array as Float32Array;
    pos.push(...p);
    nor.push(...n);
    idx.push(...Array.from(g.index!.array as Uint16Array).map((i) => i + off));
    off += p.length / 3;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function paintingTex(seed: number) {
  const r = (n: number) => {
    const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 184;
  const ctx = c.getContext("2d")!;
  const hue = Math.floor(r(1) * 360);
  const sky = ctx.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, `hsl(${hue},55%,${45 + r(2) * 25}%)`);
  sky.addColorStop(1, `hsl(${(hue + 40) % 360},70%,${70 + r(3) * 15}%)`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 184);
  ctx.fillStyle = `hsl(${(hue + 180) % 360},90%,75%)`;
  ctx.beginPath();
  ctx.arc(40 + r(4) * 170, 30 + r(5) * 40, 10 + r(6) * 14, 0, Math.PI * 2);
  ctx.fill();
  for (let l = 0; l < 3; l++) {
    ctx.fillStyle = `hsl(${(hue + 90 + l * 25) % 360},${35 + l * 10}%,${40 - l * 10}%)`;
    ctx.beginPath();
    ctx.moveTo(0, 184);
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, 90 + l * 28 + Math.sin(x * 0.03 + r(7 + l) * 6) * (18 - l * 4) + r(x + l) * 6);
    ctx.lineTo(256, 184);
    ctx.fill();
  }
  if (r(9) > 0.4) {
    // petit palais à l'horizon
    ctx.fillStyle = "rgba(255,240,210,.85)";
    ctx.fillRect(110, 92, 36, 22);
    ctx.beginPath();
    ctx.arc(128, 92, 11, Math.PI, 0);
    ctx.fill();
  }
  // texture de toile
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = i % 2 ? "#000" : "#fff";
    ctx.fillRect(r(i + 20) * 256, r(i + 3000) * 184, 2, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let aqTex: THREE.CanvasTexture | null = null;
function aquariumTex() {
  if (aqTex) return aqTex;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#1a8ad0");
  g.addColorStop(1, "#04304a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `hsl(${(i * 47) % 360},90%,60%)`;
    const x = (i * 97) % 1000,
      y = 20 + ((i * 53) % 90);
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 5, 0, 0, Math.PI * 2);
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x - 18, y - 6);
    ctx.lineTo(x - 18, y + 6);
    ctx.fill();
  }
  ctx.fillStyle = "#2a6a3a";
  for (let x = 0; x < 1024; x += 30) ctx.fillRect(x, 100 - ((x * 7) % 30), 4, 40);
  aqTex = new THREE.CanvasTexture(c);
  aqTex.colorSpace = THREE.SRGBColorSpace;
  return aqTex;
}
