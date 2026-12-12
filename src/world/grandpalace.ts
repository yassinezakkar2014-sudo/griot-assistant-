// LE PALAIS IMPÉRIAL — au bord de l'océan, dans son domaine fortifié relié au centre-ville par l'Avenue Impériale.
// Bâtiment principal : 220 m × 140 m, 12 étages de 9 m + toit-terrasse, ailes, tours d'angle et la Tour Impériale
// (ascenseur panoramique jusqu'au belvédère à plus de 550 m). Façades classiques en pierre, dômes vert-de-gris. Atrium central sous une coupole peinte, 4 ascenseurs vitrés.
// RDC Grand Hall · 1 Trône & Conseil · 2 Salle de bal · 3 Bibliothèque & Galerie · 4 Banquet & Cuisines
// · 5 Piscine & Spa · 6 Suites royales · 7 Fêtes & Cinéma · 8 Jardin d'hiver · 9 Restaurant panoramique
// · 10 Salle de jeux · 11 Observatoire & Trésor · Toit : terrasse et Tour Impériale.
import * as THREE from "three";
import { G, bus } from "../core";
import { mat } from "./materials";
import { furniture } from "../game/deco";
import { ZONES } from "./terrain";
import { buildDomain } from "./imperialdomain";
import { cloakMaterial } from "../game/shipmodel";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const GRAND = V3(-1350, ZONES.imperial.h + 0.45, 470);
const HX = 110,
  HZ = 70,
  FH = 9,
  N = 12,
  A = 18; // demi-côté de l'atrium
/** hauteur de la Tour Impériale au-dessus du toit, et sa position sur le toit */
export const TOWER = { x: -75, z: 0, h: 440 };
export const GRAND_FLOORS = [
  { n: "RDC", name: "Grand Hall d'honneur", icon: "🏛️" },
  { n: "1", name: "Salle du Trône & Conseil", icon: "👑" },
  { n: "2", name: "Salle de bal", icon: "💃" },
  { n: "3", name: "Bibliothèque & Galerie d'art", icon: "📚" },
  { n: "4", name: "Banquet & Cuisines royales", icon: "🍽️" },
  { n: "5", name: "Piscine & Spa", icon: "🏊" },
  { n: "6", name: "Suites royales", icon: "🛏️" },
  { n: "7", name: "Salle des fêtes & Cinéma", icon: "🎬" },
  { n: "8", name: "Jardin d'hiver", icon: "🌿" },
  { n: "9", name: "Restaurant panoramique", icon: "🥂" },
  { n: "10", name: "Salle de jeux", icon: "🎱" },
  { n: "11", name: "Observatoire & Trésor", icon: "🔭" },
  { n: "Toit", name: "Terrasse & Tour Impériale", icon: "🗼" }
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
  /** parvis devant la grande porte, et aire d'atterrissage du vaisseau dans le domaine */
  front = new THREE.Vector3();
  pad = new THREE.Vector3();
  stealth = false;
  private originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private sweep: { on: boolean; t: number; parts: { m: THREE.Mesh; x: number }[] } | null = null;
  private winM!: THREE.MeshPhysicalMaterial;
  private nightMats: { m: THREE.MeshStandardMaterial; day: number; night: number }[] = [];
  private sky!: { g: THREE.Group; floor: THREE.Mesh; y: number; target: number; gate: { enabled: boolean }; gateMesh: THREE.Mesh };
  domain: THREE.Group = new THREE.Group();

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
    this.front.copy(GRAND).add(V3(0, -0.15, HZ + 24));
    this.shell();
    this.exterior();
    this.roof();
    this.skyTower();
    this.stairs();
    this.elevators();
    this.hall(0);
    this.throne(1);
    this.ballroom(2);
    this.library(3);
    this.banquet(4);
    this.pool(5);
    this.suites(6);
    this.party(7);
    this.winterGarden(8);
    this.restaurant(9);
    this.games(10);
    this.observatory(11);
    this.makePanel();
    buildDomain(this);
    // lumières par étage (le moteur garde un petit nombre de lampes actives : celles de l'étage du joueur)
    for (let k = 0; k < N; k++) {
      const y = GRAND.y + k * FH + 6.5;
      const warm = [0xffe2b8, 0xffd2a0, 0xfff0d8, 0xffe6c0, 0xffd8a8, 0xbfe8ff, 0xffe0c8, 0xffc8e8, 0xe0ffd0, 0xffe8c8, 0xd8c8ff, 0xc8d8ff][k];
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
    G.palace.updaters.push((dt, t) => this.update(dt, t));
  }

  isIn(p: THREE.Vector3) {
    return Math.abs(p.x - GRAND.x) < HX + 2 && Math.abs(p.z - GRAND.z) < HZ + 2 && p.y > GRAND.y - 3 && p.y < GRAND.y + N * FH + 30;
  }

  /** téléportation (commandes vocales / carte) : dans le Grand Hall, ou directement à un étage */
  enter(floor = 0) {
    this.inside = true;
    this.root.visible = true;
    if (floor >= N) {
      G.player.teleport(V3(GRAND.x + 40, GRAND.y + N * FH + 0.3, GRAND.z + 30), 0);
      G.player.yaw = Math.PI / 2;
    } else {
      G.player.teleport(floor === 0 ? this.entry.clone() : V3(GRAND.x + (floor === 5 ? -22 : 22), GRAND.y + floor * FH + 0.2, GRAND.z + 15), 0);
      G.player.yaw = floor === 0 ? 0 : floor === 5 ? Math.PI / 2 : -Math.PI / 2;
    }
    if (floor === 0) bus.emit("toast", { text: `👑 Bienvenue au Palais Impérial — ${N} étages + toit. Les ascenseurs vitrés sont autour de l'atrium (E pour choisir l'étage). Sur le toit, la Tour Impériale monte à plus de 550 m !` });
  }

  exit() {
    this.inside = false;
    G.player.teleport(this.front.clone(), 0);
  }

  /** mode furtif : une vague d'invisibilité traverse tout le palais et son domaine (~4 s) */
  setStealth(on: boolean) {
    if (on === this.stealth || this.sweep) return;
    if (on && this.crystal) {
      for (const [m, mt] of this.crystalOrig) m.material = mt;
      this.crystalOrig.clear();
      this.crystal = false;
      if (this.sparkles) this.sparkles.visible = false;
    }
    this.stealth = on;
    const parts: { m: THREE.Mesh; x: number }[] = [];
    const c = new THREE.Vector3();
    const bb = new THREE.Box3();
    for (const r of [this.root, this.domain])
      r.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        if ((m as any).isInstancedMesh) c.set(GRAND.x + (Math.random() - 0.5) * 1000, 0, 0);
        else bb.setFromObject(m).getCenter(c);
        if (on) this.originals.set(m, m.material);
        parts.push({ m, x: c.x });
      });
    this.sweep = { on, t: 0, parts };
    G.audio.whoosh(3, on ? 2400 : 120, on ? 100 : 2400, 0.3);
    bus.emit("cloak:fx", on);
    bus.emit("toast", { text: on ? "👁‍🗨 Le Palais Impérial devient furtif… il disparaît du paysage." : "✨ Le Palais Impérial réapparaît dans toute sa splendeur." });
  }
  private updateSweep(dt: number) {
    const s = this.sweep;
    if (!s) return;
    s.t += dt;
    const k = Math.min(1, s.t / 4);
    const x = GRAND.x - 520 + 1040 * k;
    const cloak = cloakMaterial();
    for (const p of s.parts) {
      if (p.x > x) continue;
      if (s.on) p.m.material = cloak;
      else if (this.originals.has(p.m)) p.m.material = this.originals.get(p.m)!;
    }
    if (k >= 1) {
      if (!s.on) this.originals.clear();
      this.sweep = null;
    }
  }

  // ============================================================== palais de cristal (à minuit, ou sur ordre)
  /** null = automatique (de 23 h 30 à 1 h 30), true/false = forcé par le joueur */
  crystalForce: boolean | null = null;
  crystal = false;
  private crystalOrig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private sparkles: THREE.Points | null = null;
  setCrystal(force: boolean | null) {
    this.crystalForce = force;
    this.updateCrystal(true);
  }
  private updateCrystal(announce = false) {
    const h = G.env.hour;
    const want = !this.stealth && !this.sweep && (this.crystalForce ?? (h >= 23.5 || h < 1.5));
    if (want === this.crystal) return;
    this.crystal = want;
    if (want) {
      const cm = new THREE.MeshPhysicalMaterial({ color: 0xd8f6ff, emissive: 0x58c8ff, emissiveIntensity: 0.55, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
      const edge = new THREE.MeshBasicMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
      this.common.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        this.crystalOrig.set(m, m.material);
        m.material = (m as any).isInstancedMesh ? edge : cm;
      });
      if (!this.sparkles) {
        const n = 2500;
        const a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          a[i * 3] = GRAND.x + (Math.random() - 0.5) * 2 * (HX + 140);
          a[i * 3 + 1] = GRAND.y + Math.random() * (N * FH + 60);
          a[i * 3 + 2] = GRAND.z + (Math.random() - 0.5) * 2 * (HZ + 20);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(a, 3));
        this.sparkles = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8fbff, size: 1.4, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.common.add(this.sparkles);
      }
      this.sparkles.visible = true;
      G.audio.whoosh(2.5, 300, 2600, 0.2);
    } else {
      for (const [m, mt] of this.crystalOrig) m.material = mt;
      this.crystalOrig.clear();
      if (this.sparkles) this.sparkles.visible = false;
    }
    if (announce || want) bus.emit("toast", { text: want ? "💎 Le Palais Impérial devient un palais de cristal, transparent et lumineux comme un diamant géant." : "🏛️ Le Palais Impérial reprend sa pierre et son or.", kind: want ? "gold" : undefined });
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
    const floorMats = [0xd8c8a8, 0xc8b08a, 0xc4bcd8, 0xc8b490, 0xd0bc98, 0xb8d0d8, 0xd0bcb0, 0x3a2a4a, 0xa8c098, 0xd8c8b0, 0x5a4a6a, 0xb0a8c8].map(
      (c) => new THREE.MeshStandardMaterial({ map: (mat.floor as THREE.MeshStandardMaterial).map, color: c, roughness: 0.12, metalness: 0.08 })
    );
    const ceilM = new THREE.MeshStandardMaterial({ color: 0xd8c49a, roughness: 0.7 });
    const wallM = new THREE.MeshStandardMaterial({ color: 0xd9c6a2, roughness: 0.55 });
    const pilM = (mat.marble as THREE.MeshStandardMaterial).clone();
    pilM.color.setHex(0xe8dcc4);
    const winM = new THREE.MeshPhysicalMaterial({ color: 0x8fb8e0, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, emissive: 0xffc878, emissiveIntensity: 0 });
    this.winM = winM;
    const terraceM = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.6 });
    const gold = mat.gold;
    // dalles (avec trémies : atrium, escalier d'honneur au 1er)
    for (let k = 0; k <= N; k++) {
      const y = k * FH;
      const holes: [number, number, number, number][] = k === 0 ? [] : [[-A, -A, A, A]];
      if (k === 1) holes.push([-7, -40, 7, -22]);
      this.slab(-1, y, holes, k < N ? floorMats[k] : terraceM, ceilM);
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
        // grande porte d'entrée au RDC, façade nord (+z) : 9 m de large, 8 m de haut
        const door = k === 0 && sz === 1;
        const spans: [number, number][] = door ? [[-HX, -4.6], [4.6, HX]] : [[-HX, HX]];
        for (const [x1, x2] of spans) {
          this.box(-1, x1, y0, sz * HZ, x2, y0 + FH - 0.6, sz * (HZ + 0.5), null);
          this.box(-1, x1, y0, sz * (HZ - 0.1), x2, y0 + 1.2, sz * (HZ + 0.4), wallM, false);
          const w = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, FH - 2.2), winM);
          w.position.set(GRAND.x + (x1 + x2) / 2, GRAND.y + y0 + 1.2 + (FH - 2.2) / 2, GRAND.z + sz * (HZ + 0.2));
          this.common.add(w);
        }
        if (door) this.box(-1, -4.6, 8, HZ, 4.6, FH - 0.6, HZ + 0.5, wallM);
        const pil: THREE.Matrix4[] = [];
        for (let x = -HX; x <= HX; x += 10) if (!door || Math.abs(x) > 5) pil.push(this.M(x, y0 + FH / 2 - 0.3, sz * (HZ - 0.4), 0, 1.6, FH - 0.6, 1.2));
        this.inst(-1, new THREE.BoxGeometry(1, 1, 1), pilM, pil);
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
    for (let k = 1; k <= N; k++) {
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
    const dome = new THREE.Mesh(new THREE.SphereGeometry(A * 1.45, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), copperMat());
    dome.position.set(GRAND.x, GRAND.y + top, GRAND.z);
    this.common.add(dome);
    // coupole peinte (ciel) vue de l'intérieur de l'atrium
    const fresco = new THREE.Mesh(
      new THREE.SphereGeometry(A * 1.43, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xa8c8ec, emissive: 0x405a80, emissiveIntensity: 0.5, roughness: 0.8, side: THREE.BackSide })
    );
    fresco.position.copy(dome.position);
    this.common.add(fresco);
    this.cyl(-1, 3.5, 7, new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.55 }), 0, top + A * 1.45 - 0.5, 0, false, 24);
    for (let i = 0; i < 16; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(A * 1.45, 0.18, 6, 48, Math.PI), gold);
      rib.position.copy(dome.position);
      rib.rotation.y = (i / 16) * Math.PI;
      this.common.add(rib);
    }
    const crown = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), mat.glowGold);
    crown.position.set(GRAND.x, GRAND.y + top + A * 1.45 + 8, GRAND.z);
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
      for (let k = 1; k <= N; k++) {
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
      for (let k = 0; k <= N; k++) {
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
    // porte monumentale (grande ouverte sur le parvis) : deux battants dorés repliés contre le mur
    const leafM = new THREE.MeshStandardMaterial({ color: 0x3a2614, roughness: 0.4, emissive: 0x3a2208, emissiveIntensity: 0.3 });
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7.6, 4.4), leafM);
      leaf.position.set(GRAND.x + s * 4.4, GRAND.y + 3.8, GRAND.z + HZ - 2.4);
      this.common.add(leaf);
    }
    this.box(k, -4.6, 0, HZ - 0.6, -4, 8, HZ - 0.1, goldEdge, false);
    this.box(k, 4, 0, HZ - 0.6, 4.6, 8, HZ - 0.1, goldEdge, false);
    this.box(k, -4.6, 7, HZ - 0.6, 4.6, 8, HZ - 0.1, goldEdge, false);
    this.label(k, "♛  PALAIS IMPÉRIAL  ♛", 0, 8.4, HZ - 0.7, Math.PI, 18);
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
      bus.emit("toast", { text: "🛎️ Bienvenue ! Ascenseurs autour de l'atrium : 1 Trône · 2 Bal · 3 Bibliothèque · 4 Banquet · 5 Piscine · 6 Suites · 7 Fêtes & Cinéma · 8 Jardin d'hiver · 9 Restaurant · 10 Jeux · 11 Observatoire · Toit : Tour Impériale." })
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

  // ============================================================== extérieur : portique, ailes, tours d'angle, couronnement
  private exterior() {
    const c = -1;
    const stone = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.55 });
    const stone2 = new THREE.MeshStandardMaterial({ color: 0xe0d2b4, roughness: 0.6 });
    const gold = mat.gold;
    const marble = (mat.marble as THREE.MeshStandardMaterial).clone();
    marble.color.setHex(0xfbf6ea);
    const copper = copperMat();
    const ct = classicTex();
    const facM = new THREE.MeshStandardMaterial({ map: ct.map, emissive: 0xffffff, emissiveMap: ct.emi, emissiveIntensity: 0, roughness: 0.6 });
    this.nightMats.push({ m: facM, day: 0, night: 1.0 });
    const top = N * FH;
    const plane = (w: number, h: number, u0: number, v0: number, x: number, y: number, z: number, ry: number) => {
      const m = new THREE.Mesh(facadeGeo(w, h, u0, v0), facM);
      m.position.set(GRAND.x + x, GRAND.y + y, GRAND.z + z);
      m.rotation.y = ry;
      this.common.add(m);
    };
    /** habille les 4 faces d'un volume avec la façade classique */
    const clad = (x1: number, x2: number, z1: number, z2: number, y0: number, y1: number, o = 0.06) => {
      const w = x2 - x1,
        d = z2 - z1,
        h = y1 - y0,
        ym = (y0 + y1) / 2;
      plane(w, h, 0, y0, (x1 + x2) / 2, ym, z2 + o, 0);
      plane(w, h, 0, y0, (x1 + x2) / 2, ym, z1 - o, Math.PI);
      plane(d, h, 0, y0, x2 + o, ym, (z1 + z2) / 2, Math.PI / 2);
      plane(d, h, 0, y0, x1 - o, ym, (z1 + z2) / 2, -Math.PI / 2);
    };
    /** toit à la Mansart en cuivre vert-de-gris */
    const mansard = (cx: number, cz: number, hw: number, hd: number, y: number, h: number) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(Math.SQRT2 * 0.72, Math.SQRT2, 1, 4).rotateY(Math.PI / 4), copper);
      m.scale.set(hw, h, hd);
      m.position.set(GRAND.x + cx, GRAND.y + y + h / 2, GRAND.z + cz);
      this.common.add(m);
    };
    /** dôme vert-de-gris sur tambour, lanterne et flèche dorée */
    const dome = (x: number, z: number, y: number, r: number) => {
      this.cyl(c, r, r * 0.45, stone, x, y, z, false, 40);
      this.cyl(c, r + 0.4, 0.5, gold, x, y + r * 0.45, z, false, 40);
      const d = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), copper);
      d.scale.y = 1.35;
      d.position.set(GRAND.x + x, GRAND.y + y + r * 0.45, GRAND.z + z);
      this.common.add(d);
      for (let i = 0; i < 8; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.12, 5, 24, Math.PI / 2), gold);
        rib.scale.y = 1.35;
        rib.position.copy(d.position);
        rib.rotation.y = (i / 8) * Math.PI * 2;
        this.common.add(rib);
      }
      const yt = y + r * 0.45 + r * 1.35;
      this.cyl(c, r * 0.18, r * 0.35, stone, x, yt - 0.3, z, false, 16);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), copper);
      cap.position.set(GRAND.x + x, GRAND.y + yt - 0.3 + r * 0.35, GRAND.z + z);
      this.common.add(cap);
      this.cyl(c, r * 0.05, r * 0.6, gold, x, yt + r * 0.5, z, false, 10, 0.02);
      const bea = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.4, r * 0.07), 12, 8), mat.glowGold);
      bea.position.set(GRAND.x + x, GRAND.y + yt + r * 1.1, GRAND.z + z);
      this.common.add(bea);
    };
    // façades classiques en pierre (fenêtres à fronton, pilastres) — porte d'entrée au RDC côté +z
    const F0 = HZ + 0.56;
    plane(2 * HX, top - FH, 0, FH, 0, FH + (top - FH) / 2, F0, 0);
    for (const [x1, x2] of [[-HX, -4.6], [4.6, HX]]) plane(x2 - x1, FH, x1 + HX, 0, (x1 + x2) / 2, FH / 2, F0, 0);
    plane(2 * HX, top, 0, 0, 0, top / 2, -F0, Math.PI);
    for (const sx of [-1, 1]) plane(2 * HZ, top, 0, 0, sx * (HX + 0.56), top / 2, 0, (sx * Math.PI) / 2);
    // corniches à chaque étage tout autour du bâtiment (dorée au sommet)
    for (let k = 1; k <= N; k++) {
      const y = k * FH;
      const m = k === N ? gold : stone2;
      this.box(c, -HX - 0.8, y - 0.7, HZ + 0.4, HX + 0.8, y - 0.2, HZ + 0.9, m, false);
      this.box(c, -HX - 0.8, y - 0.7, -HZ - 0.9, HX + 0.8, y - 0.2, -HZ - 0.4, m, false);
      this.box(c, HX + 0.4, y - 0.7, -HZ - 0.8, HX + 0.9, y - 0.2, HZ + 0.8, m, false);
      this.box(c, -HX - 0.9, y - 0.7, -HZ - 0.8, -HX - 0.4, y - 0.2, HZ + 0.8, m, false);
    }
    // soubassement en bossage
    this.box(c, -HX - 0.7, 0, HZ + 0.3, -4.8, 1.4, HZ + 0.8, stone2, false);
    this.box(c, 4.8, 0, HZ + 0.3, HX + 0.7, 1.4, HZ + 0.8, stone2, false);
    // parvis surélevé + grand portique à 10 colonnes corinthiennes devant la porte (façade +z)
    this.box(c, -36, -0.45, HZ + 0.5, 36, 0, HZ + 20, marble);
    this.box(c, -36, -0.45, HZ + 20, 36, -0.22, HZ + 21.2, marble);
    const cols: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    for (let i = 0; i < 10; i++) {
      const x = -31.5 + i * 7;
      if (Math.abs(x) < 4) continue;
      cols.push(this.M(x, 13, HZ + 15, 0, 1, 26, 1));
      caps.push(this.M(x, 25.4, HZ + 15, 0, 3.2, 1.2, 3.2));
      caps.push(this.M(x, 0.4, HZ + 15, 0, 3.2, 0.8, 3.2));
      G.physics.addBox({ x: GRAND.x + x - 1.3, y: GRAND.y, z: GRAND.z + HZ + 13.7 }, { x: GRAND.x + x + 1.3, y: GRAND.y + 26, z: GRAND.z + HZ + 16.3 }, "grand");
    }
    this.inst(c, new THREE.CylinderGeometry(1.15, 1.35, 1, 24), marble, cols);
    this.inst(c, new THREE.BoxGeometry(1, 1, 1), gold, caps);
    this.box(c, -36, 26, HZ + 0.5, 36, 29, HZ + 18, stone, false);
    this.box(c, -36.5, 29, HZ + 0.5, 36.5, 30, HZ + 18.5, gold, false);
    // fronton triangulaire et ses armoiries dorées
    const ped = new THREE.Shape();
    ped.moveTo(-36, 0);
    ped.lineTo(36, 0);
    ped.lineTo(0, 13);
    ped.lineTo(-36, 0);
    const pm = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 17, bevelEnabled: false }), stone);
    pm.position.set(GRAND.x, GRAND.y + 30, GRAND.z + HZ + 0.5);
    this.common.add(pm);
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.6, 32).rotateX(Math.PI / 2), gold);
    arms.position.set(GRAND.x, GRAND.y + 34.5, GRAND.z + HZ + 17.6);
    this.common.add(arms);
    const crownM = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.9, 1.8, 10, 1, true), gold);
    crownM.position.set(GRAND.x, GRAND.y + 39, GRAND.z + HZ + 17.4);
    this.common.add(crownM);
    for (const sx of [-1, 0, 1]) this.F(c, "statue", sx * 34, HZ + 17, 0, 1.6).position.y = GRAND.y + (sx === 0 ? 43 : 30);
    const sign = signMesh("♛  PALAIS IMPÉRIAL  ♛", 46);
    sign.position.set(GRAND.x, GRAND.y + 22.5, GRAND.z + HZ + 18.1);
    this.common.add(sign);
    // pavillons d'angle (plus hauts que le corps central), toits à la Mansart et dômes vert-de-gris
    const PH = top + 18;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x1 = sx > 0 ? HX + 0.5 : -HX - 16,
          x2 = sx > 0 ? HX + 16 : -HX - 0.5,
          z1 = sz > 0 ? HZ - 14 : -HZ - 16,
          z2 = sz > 0 ? HZ + 16 : -HZ + 14;
        const cx = (x1 + x2) / 2,
          cz = (z1 + z2) / 2;
        this.box(c, x1, 0, z1, x2, PH, z2, stone);
        clad(x1, x2, z1, z2, 0, PH);
        for (let y = FH; y < PH; y += FH) this.box(c, x1 - 0.5, y - 0.7, z1 - 0.5, x2 + 0.5, y - 0.2, z2 + 0.5, stone2, false);
        this.box(c, x1 - 0.9, PH, z1 - 0.9, x2 + 0.9, PH + 1.2, z2 + 0.9, gold, false);
        mansard(cx, cz, (x2 - x1) / 2, (z2 - z1) / 2, PH + 1.2, 6);
        dome(cx, cz, PH + 6.5, 6.5);
      }
    // deux grandes ailes classiques (est et ouest) : 6 niveaux, colonnades, toits à la Mansart et dômes
    const WH = 54;
    for (const sx of [-1, 1]) {
      const x1 = sx * (HX + 14),
        x2 = sx * (HX + 130);
      this.box(c, x1, 0, -52, x2, WH, 52, stone);
      for (const sz of [-1, 1]) plane(116, WH, 0, 0, (x1 + x2) / 2, WH / 2, sz * 52.06, sz < 0 ? Math.PI : 0);
      plane(104, WH, 0, 0, x2 + sx * 0.06, WH / 2, 0, (sx * Math.PI) / 2);
      for (let y = FH; y < WH; y += FH) this.box(c, Math.min(x1, x2), y - 0.7, -52.5, Math.max(x1, x2) + 0.5, y - 0.2, 52.5, stone2, false);
      // colonnade géante de l'aile, côté +z
      const wc: THREE.Matrix4[] = [];
      for (let i = 0; i < 12; i++) {
        const x = sx * (HX + 20 + i * 10);
        wc.push(this.M(x, 15, 58, 0, 1, 30, 1));
        G.physics.addBox({ x: GRAND.x + x - 1.2, y: GRAND.y, z: GRAND.z + 56.8 }, { x: GRAND.x + x + 1.2, y: GRAND.y + 30, z: GRAND.z + 59.2 }, "grand");
      }
      this.inst(c, new THREE.CylinderGeometry(1.1, 1.3, 1, 20), marble, wc);
      this.box(c, x1, 30, 52, x2, 33, 61, stone2, false);
      this.box(c, x1, 33, 52, x2, 34, 61.5, gold, false);
      this.box(c, x1 - sx * 0.5, WH, -53, x2 + sx * 0.5, WH + 1.5, 53, gold, false);
      mansard((x1 + x2) / 2, 0, 58, 52, WH + 1.5, 7);
      for (const dx of [40, 95]) dome(sx * (HX + 14 + dx), 0, WH + 8, 12);
      // jonction aile / bâtiment
      this.box(c, sx * HX, 0, -40, sx * (HX + 14), WH - 8, 40, stone2);
    }
    // anneau doré à la base du dôme de l'atrium
    const dr = new THREE.Mesh(new THREE.TorusGeometry(A * 1.45 + 0.3, 0.5, 10, 96), gold);
    dr.rotation.x = Math.PI / 2;
    dr.position.set(GRAND.x, GRAND.y + top + 0.3, GRAND.z);
    this.common.add(dr);
  }

  // ============================================================== toit-terrasse (accès par les 4 ascenseurs)
  private roof() {
    const c = -1;
    const top = N * FH;
    const gold = mat.gold;
    const stone = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.55 });
    // parapet tout autour (solide) + main courante dorée
    for (const [x1, z1, x2, z2] of [
      [-HX, HZ - 1, HX, HZ],
      [-HX, -HZ, HX, -HZ + 1],
      [HX - 1, -HZ, HX, HZ],
      [-HX, -HZ, -HX + 1, HZ]
    ]) {
      this.box(c, x1, top, z1, x2, top + 1.3, z2, stone);
      this.box(c, x1 - 0.1, top + 1.3, z1 - 0.1, x2 + 0.1, top + 1.45, z2 + 0.1, gold, false);
    }
    // statues et vases sur la balustrade, comme sur les grands palais classiques
    for (let x = -HX + 8; x <= HX - 8; x += 16) for (const sz of [-1, 1]) this.F(-1, "statue", x, sz * (HZ - 0.5), sz > 0 ? 0 : Math.PI, 1.3).position.y = GRAND.y + top + 1.45;
    // jardins suspendus, palmiers, transats et fontaines
    const hedge = mat.hedge;
    for (const [x, z] of [[-40, -45], [40, -45], [-40, 45], [40, 45], [80, -45], [80, 45]]) {
      this.box(c, x - 12, top, z - 6, x + 12, top + 0.9, z + 6, hedge);
      for (const dx of [-8, 0, 8]) this.F(-1, "plante", x + dx, z, 0, 1.5).position.y = GRAND.y + top + 0.9;
    }
    for (const [x, z] of [[-95, -55], [-95, 55], [95, -60], [95, 60], [60, 0], [-30, 30]]) this.F(-1, "arbre", x, z, 0, 1.5).position.y = GRAND.y + top;
    for (let i = 0; i < 6; i++) this.F(-1, "canape", 30 + i * 9, -62, 0, 1.2).position.y = GRAND.y + top;
    this.F(-1, "fontaine", 85, 0, 0, 1.6).position.y = GRAND.y + top;
    this.label(-1, "TERRASSE PANORAMIQUE", 0, top + 4, A + 6, 0, 18);
    G.interact.add({
      id: "grand-roof-view",
      pos: V3(GRAND.x + 100, GRAND.y + top + 1, GRAND.z),
      radius: 6,
      enabled: () => G.mode === "foot" && Math.abs(G.player.position.y - (GRAND.y + top)) < 3,
      label: () => "🌅 Admirer la vue sur l'océan et la ville",
      action: () => bus.emit("toast", { text: "🌅 D'ici on voit l'océan à l'ouest, l'Avenue Impériale qui file vers le centre-ville à l'est, et la Montagne Royale au nord." })
    });
  }

  // ============================================================== Tour Impériale : ascenseur panoramique jusqu'au belvédère
  private skyTower() {
    const c = -1;
    const top = N * FH;
    const T = TOWER;
    const deckY = top + T.h;
    const stone = new THREE.MeshStandardMaterial({ color: 0xf6f0e2, roughness: 0.45, metalness: 0.1 });
    const gold = mat.gold;
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe6ff, roughness: 0.04, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
    // fût de la tour (solide), anneaux dorés et anneaux lumineux
    this.cyl(c, 10, T.h, stone, T.x, top, T.z, true, 40, 7.5);
    for (let y = 30; y < T.h; y += 30) {
      const r = 10 - (y / T.h) * 2.5;
      this.cyl(c, r + 0.6, 1.2, gold, T.x, top + y, T.z, false, 40);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.7, 0.25, 8, 48), mat.glowGold);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(GRAND.x + T.x, GRAND.y + top + y + 2, GRAND.z + T.z);
      this.common.add(ring);
    }
    // rail de l'ascenseur panoramique (face sud de la tour, côté -z)
    const cz = T.z - 12.5;
    this.box(c, T.x - 2.6, top, cz + 2.2, T.x - 2.2, deckY + 4, cz + 2.6, gold, false);
    this.box(c, T.x + 2.2, top, cz + 2.2, T.x + 2.6, deckY + 4, cz + 2.6, gold, false);
    // belvédère : plateforme carrée de 48 m avec un trou pour la cabine, garde-corps vitré
    const DY = deckY;
    const half = 24;
    const holes: [number, number, number, number][] = [[T.x - 2.6, cz - 2.6, T.x + 2.6, cz + 2.6]];
    const xs = [T.x - half, T.x + half, holes[0][0], holes[0][2]].sort((a, b) => a - b);
    const zs = [T.z - half, T.z + half, holes[0][1], holes[0][3]].sort((a, b) => a - b);
    const deckM = new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        if (i === 1 && j === 1) continue;
        this.box(c, xs[i], DY - 0.8, zs[j], xs[i + 1], DY, zs[j + 1], deckM);
      }
    for (const [x1, z1, x2, z2] of [
      [T.x - half, T.z + half - 0.3, T.x + half, T.z + half],
      [T.x - half, T.z - half, T.x + half, T.z - half + 0.3],
      [T.x + half - 0.3, T.z - half, T.x + half, T.z + half],
      [T.x - half, T.z - half, T.x - half + 0.3, T.z + half]
    ]) {
      this.box(c, x1, DY, z1, x2, DY + 1.6, z2, glass);
      this.box(c, x1 - 0.05, DY + 1.6, z1 - 0.05, x2 + 0.05, DY + 1.75, z2 + 0.05, gold, false);
    }
    // murets fixes de chaque côté de la cabine, et portillon (fermé quand la cabine n'est pas en haut)
    this.box(c, T.x - 2.8, DY, cz - 2.6, T.x - 2.6, DY + 1.6, cz + 2.6, gold);
    this.box(c, T.x + 2.6, DY, cz - 2.6, T.x + 2.8, DY + 1.6, cz + 2.6, gold);
    const gateBody = G.physics.addBox({ x: GRAND.x + T.x - 2.6, y: GRAND.y + DY, z: GRAND.z + cz - 2.8 }, { x: GRAND.x + T.x + 2.6, y: GRAND.y + DY + 1.6, z: GRAND.z + cz - 2.6 }, "grand");
    const gateMesh = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 0.2), mat.glowGold);
    gateMesh.position.set(GRAND.x + T.x, GRAND.y + DY + 0.8, GRAND.z + cz - 2.7);
    this.common.add(gateMesh);
    // télescopes et pavillon vitré au sommet
    for (const [dx, dz] of [[16, 16], [-16, 16], [16, -18], [-16, -18]]) {
      this.cyl(c, 0.25, 1.2, gold, T.x + dx, DY, T.z + dz, false, 10);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 14), mat.graphite);
      tube.rotation.z = 1.1;
      tube.position.set(GRAND.x + T.x + dx, GRAND.y + DY + 1.4, GRAND.z + T.z + dz);
      this.common.add(tube);
    }
    const pav = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 6, 40, 1, true), glass);
    pav.position.set(GRAND.x + T.x, GRAND.y + DY + 3, GRAND.z + T.z);
    this.common.add(pav);
    this.cyl(c, 13, 1, gold, T.x, DY + 6, T.z, false, 40);
    // flèche et joyau au sommet (plus de 620 m)
    this.cyl(c, 6, 60, gold, T.x, DY + 7, T.z, false, 24, 0.4);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(5), new THREE.MeshStandardMaterial({ color: 0x0a1a3a, emissive: 0x3fa8ff, emissiveIntensity: 2.4, metalness: 0.9, roughness: 0.1 }));
    jewel.scale.set(1, 1.6, 1);
    jewel.position.set(GRAND.x + T.x, GRAND.y + DY + 74, GRAND.z + T.z);
    this.skyJewel = jewel;
    this.common.add(jewel);
    this.label(-1, "BELVÉDÈRE IMPÉRIAL", T.x, DY + 4.2, T.z - 12.2, Math.PI, 14);
    G.interact.add({
      id: "grand-sky-view",
      pos: V3(GRAND.x + T.x + 18, GRAND.y + DY + 1, GRAND.z + T.z),
      radius: 8,
      enabled: () => G.mode === "foot" && Math.abs(G.player.position.y - (GRAND.y + DY)) < 3,
      label: () => "🔭 Regarder au télescope",
      action: () => bus.emit("toast", { text: `🔭 Tu es à ${Math.round(GRAND.y + DY)} m d'altitude, au sommet du plus haut bâtiment du royaume ! Tu vois tout : l'océan, les îles, la ville et la Montagne Royale.` })
    });
    // cabine panoramique (sol = plate-forme mobile, parois vitrées solides)
    const g = new THREE.Group();
    const fl = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 4.6), mat.gold);
    fl.position.y = -0.15;
    g.add(fl);
    const walls: THREE.Mesh[] = [];
    for (const [w, d, x, z] of [
      [4.6, 0.12, 0, 2.3],
      [0.12, 4.6, -2.3, 0],
      [0.12, 4.6, 2.3, 0]
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), glass);
      m.position.set(x, 1.5, z);
      g.add(m);
      walls.push(m);
    }
    const roofC = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.2, 4.8), mat.gold);
    roofC.position.y = 3.1;
    g.add(roofC);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.05, 3.6), mat.glowWhite);
    lamp.position.y = 3.0;
    g.add(lamp);
    g.position.set(GRAND.x + T.x, GRAND.y + top, GRAND.z + cz);
    this.common.add(g);
    G.physics.addDynamic(fl, "elevator");
    for (const w of walls) G.physics.addDynamic(w, "elevator");
    this.sky = { g, floor: fl, y: 0, target: 0, gate: gateBody, gateMesh };
    // la porte de la cabine (côté -z) : ouverte seulement à l'arrêt
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3, 0.12), glass);
    door.position.set(0, 1.5, -2.3);
    g.add(door);
    const doorBody = G.physics.addDynamic(door, "elevator");
    (this.sky as any).door = { body: doorBody, mesh: door };
    const atTop = () => this.sky.y > T.h - 0.05;
    G.interact.add({
      id: "grand-sky-lift",
      pos: () => g.position.clone().add(V3(0, 1, 0)),
      radius: 3.2,
      enabled: () => G.mode === "foot" && Math.abs(G.player.position.y - g.position.y) < 2 && this.sky.target * T.h === this.sky.y,
      label: () => (atTop() ? "🛗 Redescendre sur le toit" : "🛗 Monter au belvédère de la Tour Impériale"),
      action: () => {
        this.sky.target = atTop() ? 0 : 1;
        G.audio.whoosh(1.2, 200, 900, 0.06);
        bus.emit("toast", { text: atTop() ? "🛗 Descente vers la terrasse…" : `🛗 Ascenseur panoramique : ${T.h} m de montée, accroche-toi !` });
      }
    });
    for (const [lvl, yy] of [[0, top], [1, DY]] as const)
      G.interact.add({
        id: `grand-sky-call-${lvl}`,
        pos: V3(GRAND.x + T.x + 4.5, GRAND.y + yy + 1, GRAND.z + cz - 4),
        radius: 2.8,
        enabled: () => G.mode === "foot" && Math.abs(G.player.position.y - (GRAND.y + yy)) < 2 && this.sky.target !== lvl && this.sky.target * T.h === this.sky.y,
        label: () => "🛗 Appeler l'ascenseur panoramique",
        action: () => (this.sky.target = lvl)
      });
  }

  private updateSky(dt: number) {
    const s = this.sky;
    const goal = s.target * TOWER.h;
    const d = goal - s.y;
    const moving = Math.abs(d) > 0.001;
    if (moving) {
      const v = Math.min(18, Math.abs(d) * 1.2 + 1) * dt;
      s.y += Math.sign(d) * Math.min(Math.abs(d), v);
      if (Math.abs(goal - s.y) < 0.001) s.y = goal;
      s.g.position.y = GRAND.y + N * FH + s.y;
    }
    const atTop = !moving && s.target === 1;
    s.gate.enabled = !atTop;
    s.gateMesh.visible = !atTop;
    const door = (s as any).door as { body: { enabled: boolean }; mesh: THREE.Mesh };
    door.body.enabled = moving;
    door.mesh.visible = moving;
  }

  /** la nuit, les fenêtres s'allument et la façade brille */
  private updateNight() {
    const h = G.env.hour;
    const night = Math.max(h < 6 || h > 19.5 ? 1 : h < 7 ? 7 - h : h > 18.5 ? h - 18.5 : 0, (G as any).eclipseLevel ?? 0);
    if (this.winM) this.winM.emissiveIntensity = night * 0.55;
    for (const n of this.nightMats) n.m.emissiveIntensity = n.day + (n.night - n.day) * night;
  }

  // ============================================================== 7 : Salle des fêtes & Cinéma royal
  private party(k: number) {
    const y = k * FH;
    // cinéma (ouest) : écran géant animé + 12 rangées de fauteuils rouges en gradins
    this.label(k, "CINÉMA ROYAL", -65, y + 7, A + 4.2, 0);
    const scr = document.createElement("canvas");
    scr.width = 512;
    scr.height = 256;
    const sctx = scr.getContext("2d")!;
    const stex = new THREE.CanvasTexture(scr);
    stex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(40, 18), new THREE.MeshBasicMaterial({ map: stex }));
    screen.position.set(GRAND.x - 105, GRAND.y + y + 7.5, GRAND.z);
    screen.rotation.y = Math.PI / 2;
    screen.scale.set(0.9, 0.9, 1);
    this.floors[k].add(screen);
    const drawFilm = (t: number) => {
      const g = sctx.createLinearGradient(0, 0, 512, 256);
      g.addColorStop(0, `hsl(${(t * 20) % 360},70%,25%)`);
      g.addColorStop(1, `hsl(${(t * 20 + 120) % 360},70%,45%)`);
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, 512, 256);
      sctx.fillStyle = "#ffd27a";
      sctx.font = "bold 34px Georgia";
      sctx.textAlign = "center";
      sctx.fillText(this.film, 256, 120);
      sctx.font = "20px Georgia";
      sctx.fillStyle = "#fff";
      sctx.fillText("♛ Cinéma du Palais Impérial ♛", 256, 170);
      for (let i = 0; i < 20; i++) {
        sctx.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(t * 3 + i)})`;
        sctx.beginPath();
        sctx.arc((i * 97 + t * 40) % 512, (i * 53) % 256, 2, 0, 7);
        sctx.fill();
      }
      stex.needsUpdate = true;
    };
    drawFilm(0);
    this.filmDraw = drawFilm;
    const red = new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.8 });
    const seats: THREE.Matrix4[] = [];
    for (let row = 0; row < 12; row++) {
      const x = -90 + row * 4.4;
      const yy = y + Math.min(row, 10) * 0.42;
      if (row > 0) this.box(k, x - 2.2, y, -32, x + 2.2, yy, 32, new THREE.MeshStandardMaterial({ color: 0x1a1020, roughness: 0.9 }));
      for (let i = 0; i < 26; i++) {
        const z = -30 + i * 2.4;
        if (Math.abs(z) < 2) continue;
        seats.push(new THREE.Matrix4().compose(V3(GRAND.x + x, GRAND.y + yy + 0.55, GRAND.z + z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -Math.PI / 2), V3(1.4, 1.4, 1.4)));
      }
    }
    this.inst(k, chairGeo(), red, seats);
    const films = ["Le Dragon et la Princesse", "Les Secrets de l'Océan", "Mission Étoiles", "La Reine des Sables", "Le Grand Bal", "Aventure au Pôle"];
    this.ia(k, "film", -80, 0, "🎬 Lancer un film", () => {
      this.film = films[Math.floor(Math.random() * films.length)];
      bus.emit("toast", { text: `🎬 Le film « ${this.film} » commence ! Pop-corn offert 🍿` });
      G.audio.whoosh(1.5, 120, 600, 0.06);
    });
    // salle des fêtes (est) : boule à facettes, ballons, buffet, piste
    this.label(k, "SALLE DES FÊTES", 65, y + 7, A + 4.2, 0);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, flatShading: true }));
    ball.position.set(GRAND.x + 65, GRAND.y + y + 6.6, GRAND.z);
    ball.userData.spin = true;
    this.floors[k].add(ball);
    const balloons: THREE.Matrix4[] = [];
    const bcols: THREE.Color[] = [];
    for (let i = 0; i < 90; i++) {
      const x = 32 + ((i * 37) % 70),
        z = -60 + ((i * 53) % 120);
      if (Math.abs(z) < 24 && x < 100) continue;
      balloons.push(this.M(x, y + 6.8 + (i % 4) * 0.3, z, 0, 1, 1.2, 1));
      bcols.push(new THREE.Color().setHSL((i * 0.13) % 1, 0.8, 0.55));
    }
    this.inst(k, new THREE.SphereGeometry(0.6, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), balloons, bcols);
    const dance: THREE.Matrix4[] = [];
    const dcols: THREE.Color[] = [];
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        dance.push(this.M(46 + i * 4, y + 0.06, -18 + j * 4, 0, 3.9, 0.1, 3.9));
        dcols.push(new THREE.Color().setHSL(((i + j) % 6) / 6, 0.8, 0.5));
      }
    this.inst(k, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3 }), dance, dcols);
    for (const z of [-50, 50]) {
      this.F(k, "table", 70, z, 0, 1.6);
      for (const dx of [-8, 0, 8]) this.cyl(k, 0.9, 0.5, new THREE.MeshStandardMaterial({ color: [0xff8ac8, 0xffe07a, 0x8ad8ff][(dx + 8) / 8] }), 70 + dx, y + 1.5, z, false, 20);
    }
    this.ia(k, "party", 65, 0, "🎉 Lancer la fête !", () => {
      G.emotes.play("dance");
      G.fireworks.show(12);
      bus.emit("toast", { text: "🎉 C'est la fête au Palais ! La boule à facettes tourne, tout le monde danse." });
    });
    this.ia(k, "cake", 70, 50, "🎂 Prendre une part de gâteau", () => bus.emit("toast", { text: "🎂 Miam ! Gâteau à la fraise et à la crème, spécialité du chef impérial." }));
  }
  private film = "Bienvenue au cinéma";
  private skyJewel: THREE.Mesh | null = null;
  private filmT = 0;
  private filmDraw: ((t: number) => void) | null = null;

  // ============================================================== 8 : Jardin d'hiver
  private winterGarden(k: number) {
    const y = k * FH;
    this.label(k, "JARDIN D'HIVER", -65, y + 7, A + 4.2, 0);
    const grass = new THREE.MeshStandardMaterial({ color: 0x5a9a48, roughness: 0.95 });
    for (const sx of [-1, 1]) this.box(k, sx * 24, y, -66, sx * 106, y + 0.12, 66, grass, false);
    for (const [x, z] of [[-90, -50], [-90, 50], [-50, -55], [-50, 55], [90, -50], [90, 50], [50, -55], [50, 55], [-100, 0], [100, 0], [-30, -60], [30, 60]])
      this.F(k, "arbre", x, z, (x + z) * 0.1, 1.3);
    // massifs de fleurs (des milliers de fleurs en une seule passe)
    const fl: THREE.Matrix4[] = [];
    const fc: THREE.Color[] = [];
    for (let i = 0; i < 1400; i++) {
      const sx = i % 2 ? 1 : -1;
      const x = sx * (30 + ((i * 7.3) % 70)),
        z = -60 + ((i * 13.7) % 120);
      if (Math.abs(z) < 26 && Math.abs(x) < 60) continue;
      fl.push(this.M(x, y + 0.45, z, i, 0.5, 0.5, 0.5));
      fc.push(new THREE.Color().setHSL([0.95, 0.12, 0.8, 0.02, 0.6][i % 5], 0.8, 0.6));
    }
    this.inst(k, new THREE.IcosahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), fl, fc);
    // bassin aux nénuphars + pont
    const pond = this.box(k, -75, y + 0.05, -16, -40, y + 0.2, 16, new THREE.MeshStandardMaterial({ color: 0x3a98c8, roughness: 0.05, metalness: 0.3, emissive: 0x0a3050, emissiveIntensity: 0.4 }), false);
    if (pond) this.water.push(pond);
    const lily: THREE.Matrix4[] = [];
    for (let i = 0; i < 30; i++) lily.push(this.M(-73 + ((i * 7) % 31), y + 0.24, -14 + ((i * 11) % 28), i, 1, 1, 1));
    this.inst(k, new THREE.CylinderGeometry(0.7, 0.7, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x3a8a3a }), lily);
    this.box(k, -60, y, -2, -55, y + 0.7, 2, new THREE.MeshStandardMaterial({ color: 0x8a5a30 }), false);
    this.F(k, "fontaine", 65, 0, 0, 2);
    for (const [x, z] of [[45, -30], [85, -30], [45, 30], [85, 30]]) this.F(k, "canape", x, z, 0, 1.2);
    // papillons
    const bf: THREE.Matrix4[] = [];
    for (let i = 0; i < 40; i++) bf.push(this.M(-100 + ((i * 29) % 200), y + 2 + (i % 4), -60 + ((i * 17) % 120), i, 1, 1, 1));
    this.inst(k, new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshBasicMaterial({ color: 0xff9ad8, side: THREE.DoubleSide }), bf);
    this.ia(k, "flowers", -30, 40, "🌸 Sentir les fleurs", () => bus.emit("toast", { text: "🌸 Ça sent la rose, le jasmin et la fleur d'oranger… le jardin d'hiver fleurit toute l'année." }));
    this.ia(k, "bench", 45, -30, "🪑 S'asseoir au jardin", () => G.player.sit(V3(GRAND.x + 45, GRAND.y + y + 0.5, GRAND.z - 30), 0));
  }

  // ============================================================== 9 : Restaurant panoramique
  private restaurant(k: number) {
    const y = k * FH;
    this.label(k, "RESTAURANT PANORAMIQUE", -65, y + 7, A + 4.2, 0, 18);
    const linen = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.85 });
    const chairs: THREE.Matrix4[] = [];
    const glasses: THREE.Matrix4[] = [];
    for (const sx of [-1, 1])
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          const x = sx * (36 + i * 15),
            z = -54 + j * 36;
          if (Math.abs(z) < 26 && sx > 0 && i < 2) continue;
          this.cyl(k, 1.8, 1.05, linen, x, y, z, true, 28);
          this.cyl(k, 0.25, 0.3, mat.glowGold, x, y + 1.05, z, false, 10);
          for (let a = 0; a < 4; a++) {
            const ang = (a / 4) * Math.PI * 2;
            chairs.push(new THREE.Matrix4().compose(V3(GRAND.x + x + Math.cos(ang) * 2.8, GRAND.y + y + 0.6, GRAND.z + z + Math.sin(ang) * 2.8), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -ang - Math.PI / 2), V3(1.1, 1.1, 1.1)));
            glasses.push(this.M(x + Math.cos(ang) * 1.2, y + 1.2, z + Math.sin(ang) * 1.2, 0, 1, 1, 1));
          }
        }
    this.inst(k, chairGeo(), new THREE.MeshStandardMaterial({ color: 0xf0e0c0, roughness: 0.6 }), chairs);
    this.inst(k, new THREE.CylinderGeometry(0.1, 0.06, 0.3, 10), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0 }), glasses);
    // bar doré et vitrine des desserts
    this.box(k, 40, y, -8, 72, y + 1.3, -4, new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.3 }));
    this.box(k, 39.8, y + 1.3, -8.2, 72.2, y + 1.4, -3.8, mat.gold, false);
    const desserts: THREE.Matrix4[] = [];
    const dc: THREE.Color[] = [];
    for (let i = 0; i < 24; i++) {
      desserts.push(this.M(42 + i * 1.25, y + 1.6, -6, 0, 0.45, 0.35, 0.45));
      dc.push(new THREE.Color().setHSL((i * 0.17) % 1, 0.6, 0.7));
    }
    this.inst(k, new THREE.CylinderGeometry(1, 1, 1, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), desserts, dc);
    this.F(k, "piano", 95, 30, -Math.PI / 2, 1.5);
    const menu = ["🍰 un fraisier royal", "🍫 un fondant au chocolat", "🍨 une coupe de glace à la pistache", "🥐 des cornes de gazelle", "🍮 une crème brûlée", "🧁 des cupcakes dorés"];
    this.ia(k, "dessert", 56, -2, "🍰 Commander un dessert (5 pièces)", () => {
      if (!G.economy.spend(5, "Dessert au restaurant panoramique")) return;
      bus.emit("toast", { text: `🍽️ Le serveur t'apporte ${menu[Math.floor(Math.random() * menu.length)]}. Bon appétit !` });
    });
    this.ia(k, "piano9", 93, 30, "🎹 Jouer du piano", () => {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.5, "triangle", 0.05), i * 180));
      bus.emit("toast", { text: "🎹 Une mélodie douce flotte au-dessus des tables…" });
    });
    this.ia(k, "view9", -105, 0, "🌊 Regarder l'océan", () => bus.emit("toast", { text: "🌊 Le soleil se couche sur l'océan… les bateaux rentrent au port impérial." }));
  }

  // ============================================================== 10 : Salle de jeux
  private games(k: number) {
    const y = k * FH;
    this.label(k, "SALLE DE JEUX", -65, y + 7, A + 4.2, 0);
    const felt = new THREE.MeshStandardMaterial({ color: 0x0a6a3a, roughness: 0.9 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.5 });
    // billards
    for (const [x, z] of [[-90, -40], [-70, -40], [-90, 40], [-70, 40]]) {
      this.box(k, x - 4.5, y, z - 2.4, x + 4.5, y + 1.0, z + 2.4, wood);
      this.box(k, x - 4.1, y + 1.0, z - 2.0, x + 4.1, y + 1.06, z + 2.0, felt, false);
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshStandardMaterial({ color: [0xffffff, 0xffd000, 0x1040c0, 0xd02020, 0x6a10a0, 0x101010][i], roughness: 0.2 }));
        b.position.set(GRAND.x + x - 1.5 + i * 0.5, GRAND.y + y + 1.2, GRAND.z + z + ((i * 37) % 3) * 0.3 - 0.3);
        this.floors[k].add(b);
      }
    }
    // bornes d'arcade (écrans lumineux)
    const arcade = new THREE.MeshStandardMaterial({ color: 0x1a1030, roughness: 0.4 });
    for (let i = 0; i < 10; i++) {
      const z = -54 + i * 12;
      if (Math.abs(z) < 24) continue;
      this.box(k, -104, y, z - 1.2, -100, y + 3.2, z + 1.2, arcade);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(i / 10, 0.9, 0.55) }));
      s.position.set(GRAND.x - 99.9, GRAND.y + y + 2.1, GRAND.z + z);
      s.rotation.y = Math.PI / 2;
      this.floors[k].add(s);
    }
    // ping-pong et baby-foot (est)
    this.label(k, "PING-PONG & BABY-FOOT", 65, y + 7, A + 4.2, 0, 16);
    for (const [x, z] of [[50, -40], [80, -40], [50, 40], [80, 40]]) {
      this.box(k, x - 3.4, y + 0.8, z - 1.9, x + 3.4, y + 0.9, z + 1.9, new THREE.MeshStandardMaterial({ color: 0x1a4aa8, roughness: 0.6 }));
      this.box(k, x - 0.05, y + 0.9, z - 1.9, x + 0.05, y + 1.1, z + 1.9, mat.glowWhite, false);
      this.cyl(k, 0.15, 0.8, wood, x - 3, y, z, false, 8);
      this.cyl(k, 0.15, 0.8, wood, x + 3, y, z, false, 8);
    }
    for (const z of [-8, 8]) this.box(k, 95, y, z - 1.5, 100, y + 1.1, z + 1.5, new THREE.MeshStandardMaterial({ color: 0x2a8a3a }));
    const games = ["🕹️ Arcade : 12 500 points, nouveau record du palais !", "🕹️ Arcade : tu as battu le boss dragon !", "🕹️ Arcade : course spatiale gagnée !", "🕹️ Arcade : 3 étoiles au niveau 9 !"];
    this.ia(k, "arcade", -98, 40, "🕹️ Jouer à l'arcade (+2 pièces)", () => {
      G.economy.add(2, "Arcade du palais");
      bus.emit("toast", { text: games[Math.floor(Math.random() * games.length)] });
      G.audio.tone(880, 0.12, "square", 0.04, 1320);
    });
    this.ia(k, "billard", -80, -36, "🎱 Faire une partie de billard", () => bus.emit("toast", { text: Math.random() < 0.5 ? "🎱 Bille noire empochée : tu gagnes la partie !" : "🎱 Oh non, la blanche est tombée… revanche ?" }));
    this.ia(k, "pingpong", 65, -36, "🏓 Jouer au ping-pong", () => {
      for (let i = 0; i < 6; i++) setTimeout(() => G.audio.tone(i % 2 ? 900 : 700, 0.05, "square", 0.04), i * 220);
      bus.emit("toast", { text: "🏓 Ping… pong… ping… 11 à 9, victoire royale !" });
    });
  }

  // ============================================================== boucle
  private update(dt: number, t: number) {
    const p = G.player.position;
    const cam = G.camera.position;
    // le palais se voit de loin (c'est le plus grand bâtiment du royaume) ; les étages intérieurs seulement de près
    const dist = Math.hypot(cam.x - GRAND.x, cam.z - GRAND.z);
    // en vol, le palais reste visible partout ; au sol, seulement à portée de vue (allège l'iPad)
    this.root.visible = dist < (G.mobile ? 5000 : 9000) || this.root.position.y > 1;
    this.domain.visible = dist < (G.mobile ? 3500 : 6000);
    this.updateSweep(dt);
    this.updateNight();
    this.updateCrystal();
    if (this.sparkles?.visible) (this.sparkles.material as THREE.PointsMaterial).opacity = 0.6 + Math.sin(t * 3) * 0.3;
    if (!this.root.visible) {
      this.inside = false;
      return;
    }
    this.updateSky(dt);
    const wasInside = this.inside;
    this.inside = this.isIn(p);
    this.floor = Math.max(0, Math.min(N, Math.floor((p.y - GRAND.y + 1) / FH)));
    const nearDoor = dist < 160 && cam.y < GRAND.y + 30;
    const key = this.inside ? this.floor : nearDoor ? -2 : -3;
    if (key !== this.lastFloor || wasInside !== this.inside) {
      this.lastFloor = key;
      this.floors.forEach((g, i) => (g.visible = this.inside ? Math.abs(i - this.floor) <= 1 : nearDoor && i === 0));
      if (this.inside && key >= 0) bus.emit("toast", { text: `${GRAND_FLOORS[this.floor].icon} ${this.floor === N ? "" : "Étage "}${GRAND_FLOORS[this.floor].n} — ${GRAND_FLOORS[this.floor].name}` });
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
    if (!this.panel.hidden) for (let k = 0; k <= Math.min(9, N); k++) if (G.input.hit(`Digit${k}`) || G.input.hit(`Numpad${k}`)) ((this.panel.hidden = true), this.go(this.panelCabin, k));
    // animations
    if (this.tiles && this.floors[2].visible && this.inside) {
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
    if (this.skyJewel) this.skyJewel.rotation.y += dt * 0.6;
    if (this.filmDraw && this.inside && this.floor >= 6 && this.floor <= 8 && t - this.filmT > 0.12) ((this.filmT = t), this.filmDraw(t));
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

/** texture de façade : rangées de fenêtres cintrées entre pilastres */
/** enseigne dorée sur fond bleu nuit */
function signMesh(text: string, w: number) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 160;
  const x = c.getContext("2d")!;
  x.fillStyle = "#0b1a3a";
  x.fillRect(0, 0, 1024, 160);
  x.strokeStyle = "#ffd27a";
  x.lineWidth = 8;
  x.strokeRect(10, 10, 1004, 140);
  x.fillStyle = "#ffd27a";
  x.font = "bold 76px Georgia, serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 512, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 160) / 1024), new THREE.MeshBasicMaterial({ map: t }));
}

let copperCache: THREE.MeshStandardMaterial | null = null;
/** cuivre vert-de-gris des toits et des dômes */
export function copperMat() {
  return (copperCache ??= new THREE.MeshStandardMaterial({ color: 0x5f9f86, roughness: 0.5, metalness: 0.3 }));
}

/** travée de façade classique (10 m × 9 m) : pierre claire, pilastres, fenêtre à fronton, balustrade ; + carte d'émission (fenêtres allumées la nuit) */
let classicCache: { map: THREE.CanvasTexture; emi: THREE.CanvasTexture } | null = null;
export function classicTex() {
  if (classicCache) return classicCache;
  const mk = (night: boolean) => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const x = c.getContext("2d")!;
    x.fillStyle = night ? "#000" : "#ece2cb";
    x.fillRect(0, 0, 256, 256);
    if (!night) {
      // assises de pierre
      x.strokeStyle = "rgba(150,130,95,0.25)";
      x.lineWidth = 1;
      for (let y = 22; y < 256; y += 22) {
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(256, y);
        x.stroke();
      }
      // pilastres
      for (const px of [0, 232]) {
        x.fillStyle = "#f7f1e3";
        x.fillRect(px, 0, 24, 256);
        x.fillStyle = "rgba(120,100,70,0.35)";
        x.fillRect(px === 0 ? 22 : 232, 0, 2, 256);
      }
      x.fillStyle = "#c9a85a";
      x.fillRect(0, 0, 256, 6);
      x.fillStyle = "#d9c9a4";
      x.fillRect(0, 6, 256, 10);
      // fronton de fenêtre
      x.fillStyle = "#f7f1e3";
      x.beginPath();
      x.moveTo(72, 58);
      x.lineTo(128, 30);
      x.lineTo(184, 58);
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(110,90,60,0.4)";
      x.fillRect(72, 58, 112, 4);
      // encadrement
      x.fillStyle = "#fbf7ee";
      x.fillRect(80, 64, 96, 148);
    }
    // vitre
    x.fillStyle = night ? "#ffd28a" : "#3a4c66";
    x.fillRect(88, 72, 80, 132);
    if (!night) {
      const g = x.createLinearGradient(88, 72, 168, 204);
      g.addColorStop(0, "rgba(190,215,240,0.45)");
      g.addColorStop(0.5, "rgba(190,215,240,0)");
      x.fillStyle = g;
      x.fillRect(88, 72, 80, 132);
    }
    // petits-bois
    x.fillStyle = night ? "#000" : "#fbf7ee";
    x.fillRect(126, 72, 4, 132);
    for (const y of [104, 138, 172]) x.fillRect(88, y, 80, 3);
    if (!night) {
      // balustrade sous la fenêtre
      x.fillStyle = "#f3ecdc";
      x.fillRect(70, 212, 116, 8);
      x.fillRect(70, 244, 116, 6);
      for (let b = 76; b < 184; b += 12) x.fillRect(b, 220, 6, 24);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  classicCache = { map: mk(false), emi: mk(true) };
  return classicCache;
}

/** plan de façade de w × h mètres, UV en travées (10 m × 9 m), décalées de (u0, v0) mètres pour aligner les travées */
export function facadeGeo(w: number, h: number, u0 = 0, v0 = 0) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (u0 + uv.getX(i) * w) / 10, (v0 + uv.getY(i) * h) / 9);
  return g;
}
