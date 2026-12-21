// MAGIE DU GIVRE (création originale AISAM) — pouvoirs de glace, robes de givre et Pics de Cristal.
// G : rafale de givre (cristaux qui jaillissent là où tu vises, l'eau gèle en banquise)
// H : pas de givre (le sol se couvre de givre, la mer gèle sous tes pas : tu marches sur l'eau)
// N : tempête de neige (tourbillon puis couronne de pics de glace)
// 1 : sculpture de glace (flocon géant, arbre de cristal, arche, fleur) · 2 : pont de glace
// 3 : garde-robe givrée (transformation animée) · 4 : Pics de Cristal (montagnes vides où l'on fait
// naître des châteaux de glace, avec une animation de construction).
import * as THREE from "three";
import { G, bus } from "../core";
import { SEA, fbm } from "../world/terrain";
import { FROST_GOWNS, type FrostGown } from "./frostgowns";
import type { Look } from "./humanoid";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* rien */
    }
  }
};
const easeOutBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

// ------------------------------------------------------------------ matériaux et textures
let mats: { ice: THREE.MeshPhysicalMaterial; wall: THREE.MeshPhysicalMaterial; deep: THREE.MeshPhysicalMaterial; glow: THREE.MeshStandardMaterial; aurora: THREE.MeshStandardMaterial } | null = null;
function M() {
  if (mats) return mats;
  mats = {
    // cristaux : facettes nettes, reflets irisés, cœur bleuté
    ice: new THREE.MeshPhysicalMaterial({ color: 0xcdeeff, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.4, iridescenceIOR: 1.31, transparent: true, opacity: 0.84, emissive: 0x2f7fc0, emissiveIntensity: 0.22, flatShading: true, envMapIntensity: 1.8 }),
    // murs de château : glace épaisse et lisse
    wall: new THREE.MeshPhysicalMaterial({ color: 0xd8f2ff, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.3, iridescenceIOR: 1.31, transparent: true, opacity: 0.9, emissive: 0x3c8ed0, emissiveIntensity: 0.2, envMapIntensity: 1.6 }),
    deep: new THREE.MeshPhysicalMaterial({ color: 0x8fd0f5, roughness: 0.05, clearcoat: 1, iridescence: 0.5, transparent: true, opacity: 0.92, emissive: 0x1a5aa0, emissiveIntensity: 0.32, flatShading: true }),
    glow: new THREE.MeshStandardMaterial({ color: 0xbff0ff, emissive: 0x8fe0ff, emissiveIntensity: 1.8, roughness: 0.2 }),
    aurora: new THREE.MeshStandardMaterial({ color: 0x5fffe0, emissive: 0x7a5cff, emissiveIntensity: 1.6, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
  };
  return mats;
}

/** Cristal hexagonal à pointe (base à y = 0, hauteur 1, rayon 1). */
const CRYSTAL = (() => {
  const g = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 0.72), new THREE.Vector2(0, 1)], 6);
  g.computeVertexNormals();
  return g;
})();
/** Prisme hexagonal (base à y = 0, hauteur 1, rayon 1). */
const PRISM = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
/** Flèche hexagonale (base à y = 0). */
const SPIRE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

function canvasTex(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let texCache: { star: THREE.Texture; frost: THREE.Texture; rune: THREE.Texture } | null = null;
function T() {
  if (texCache) return texCache;
  const star = canvasTex(64, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(200,240,255,0.7)");
    g.addColorStop(1, "rgba(120,200,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      c.beginPath();
      c.moveTo(s / 2 - Math.cos(a) * s * 0.48, s / 2 - Math.sin(a) * s * 0.48);
      c.lineTo(s / 2 + Math.cos(a) * s * 0.48, s / 2 + Math.sin(a) * s * 0.48);
      c.stroke();
    }
  });
  // givre au sol : dendrites à six branches (motif généré)
  const frost = canvasTex(512, (c, s) => {
    c.clearRect(0, 0, s, s);
    c.translate(s / 2, s / 2);
    c.lineCap = "round";
    const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      const x2 = x + Math.cos(a) * len,
        y2 = y + Math.sin(a) * len;
      c.strokeStyle = `rgba(235,250,255,${0.35 + depth * 0.15})`;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
      if (depth <= 0) return;
      const n = 3 + depth;
      for (let i = 1; i <= n; i++) {
        const k = i / (n + 1);
        const bx = x + Math.cos(a) * len * k,
          by = y + Math.sin(a) * len * k;
        const bl = len * (0.42 - k * 0.25) * (0.8 + Math.random() * 0.4);
        branch(bx, by, a + Math.PI / 3, bl, w * 0.6, depth - 1);
        branch(bx, by, a - Math.PI / 3, bl, w * 0.6, depth - 1);
      }
    };
    c.shadowColor = "rgba(160,220,255,0.9)";
    c.shadowBlur = 6;
    for (let k = 0; k < 6; k++) branch(0, 0, (k / 6) * Math.PI * 2, s * 0.47, 5, 2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s / 2);
    g.addColorStop(0, "rgba(220,245,255,0.55)");
    g.addColorStop(0.6, "rgba(200,235,255,0.18)");
    g.addColorStop(1, "rgba(200,235,255,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, s / 2, 0, Math.PI * 2);
    c.fill();
  });
  // sceau des Pics : hexagones concentriques, rayons et glyphes géométriques
  const rune = canvasTex(512, (c, s) => {
    c.translate(s / 2, s / 2);
    c.strokeStyle = "rgba(190,240,255,0.95)";
    c.shadowColor = "rgba(120,210,255,1)";
    c.shadowBlur = 10;
    const hex = (r: number, w: number, rot = 0) => {
      c.lineWidth = w;
      c.beginPath();
      for (let k = 0; k <= 6; k++) {
        const a = rot + (k / 6) * Math.PI * 2;
        k ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.stroke();
    };
    hex(s * 0.47, 4);
    hex(s * 0.4, 2, Math.PI / 6);
    hex(s * 0.2, 3);
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, s * 0.31, 0, Math.PI * 2);
    c.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * s * 0.2, Math.sin(a) * s * 0.2);
      c.lineTo(Math.cos(a) * s * 0.4, Math.sin(a) * s * 0.4);
      c.stroke();
      // glyphe : losange ou triangle
      const gx = Math.cos(a + 0.26) * s * 0.355,
        gy = Math.sin(a + 0.26) * s * 0.355;
      c.beginPath();
      if (k % 2) {
        c.moveTo(gx, gy - 9);
        c.lineTo(gx + 6, gy);
        c.lineTo(gx, gy + 9);
        c.lineTo(gx - 6, gy);
      } else {
        c.moveTo(gx, gy - 8);
        c.lineTo(gx + 7, gy + 6);
        c.lineTo(gx - 7, gy + 6);
      }
      c.closePath();
      c.stroke();
    }
  });
  texCache = { star, frost, rune };
  return texCache;
}

// ------------------------------------------------------------------ particules (paillettes de givre)
class Sparkles {
  points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private i = 0;
  constructor(private n: number, size: number, color = 0xdff6ff) {
    this.pos = new Float32Array(n * 3).fill(-99999);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: T().star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    G.scene.add(this.points);
  }
  emit(p: THREE.Vector3, v: THREE.Vector3, life = 1) {
    const k = this.i;
    this.i = (this.i + 1) % this.n;
    this.pos[k * 3] = p.x;
    this.pos[k * 3 + 1] = p.y;
    this.pos[k * 3 + 2] = p.z;
    this.vel[k * 3] = v.x;
    this.vel[k * 3 + 1] = v.y;
    this.vel[k * 3 + 2] = v.z;
    this.life[k] = life;
  }
  update(dt: number) {
    const drag = Math.exp(-dt * 1.4);
    for (let k = 0; k < this.n; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      if (this.life[k] <= 0) {
        this.pos[k * 3 + 1] = -99999;
        continue;
      }
      this.vel[k * 3] *= drag;
      this.vel[k * 3 + 1] = this.vel[k * 3 + 1] * drag - dt * 0.6;
      this.vel[k * 3 + 2] *= drag;
      this.pos[k * 3] += this.vel[k * 3] * dt;
      this.pos[k * 3 + 1] += this.vel[k * 3 + 1] * dt;
      this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const rndDir = (s = 1) => V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(s);

// ------------------------------------------------------------------ Pics de Cristal
export interface Peak {
  x: number;
  z: number;
  top: number;
  R: number;
  P: number;
  k: number;
  seed: number;
}
export const PEAKS_CENTER = { x: -14500, z: 23000 };
const PEAK_DEFS: [number, number, number, number][] = [
  [0, 0, 380, 760],
  [1500, 300, 300, 650],
  [-1300, 700, 330, 680],
  [600, -1500, 260, 600],
  [-900, -1300, 290, 620],
  [300, 1600, 240, 580],
  [-2100, -200, 220, 560]
];
export const PEAKS: Peak[] = PEAK_DEFS.map(([dx, dz, top, R], i) => ({ x: PEAKS_CENTER.x + dx, z: PEAKS_CENTER.z + dz, top, R, P: 66, k: 5 + (i % 3), seed: i * 7.3 + 1.1 }));

export function peakHeight(pk: Peak, x: number, z: number) {
  const d = Math.hypot(x - pk.x, z - pk.z);
  if (d >= pk.R) return -1e9;
  if (d <= pk.P) return pk.top;
  const t = (d - pk.P) / (pk.R - pk.P);
  // falaises sous le plateau, pentes qui s'adoucissent vers la mer
  const prof = Math.pow(1 - t, 1.45) * (1 - 0.2 * t);
  const bump = Math.sin(Math.PI * Math.min(1, t * 1.1));
  const n = (fbm(x * 0.0045 + pk.seed, z * 0.0045 - pk.seed, 4) - 0.5) * 2;
  const ang = Math.atan2(z - pk.z, x - pk.x);
  const rib = Math.pow(Math.abs(Math.sin(ang * pk.k + n * 1.8 + t * 3)), 2.5); // ravines rayonnantes
  const ridge = 1 - Math.abs(fbm(x * 0.007 - pk.seed, z * 0.007 + pk.seed, 4) * 2 - 1); // arêtes
  const detail = (fbm(x * 0.035, z * 0.035, 3) - 0.5) * 9;
  return SEA - 30 + (pk.top + 30) * prof + (ridge * ridge * 75 - rib * 38 + n * 30 + detail) * bump;
}

// ------------------------------------------------------------------ animations de croissance
interface Grow {
  o: THREE.Object3D;
  t: number;
  delay: number;
  dur: number;
  to: THREE.Vector3;
  mode: "y" | "xyz" | "back";
  done?: () => void;
}
interface Temp {
  o: THREE.Object3D;
  t: number;
  life: number;
  bodies: { enabled: boolean }[];
  spin?: number;
}

type CastleStyle = "hex" | "aurore" | "fleche";
const CASTLE_STYLES: { id: CastleStyle; name: string; icon: string; desc: string }[] = [
  { id: "hex", name: "Citadelle hexagonale", icon: "🏰", desc: "remparts de cristal, six tours et un grand donjon" },
  { id: "aurore", name: "Palais des aurores", icon: "🌌", desc: "colonnade, dôme irisé et anneaux d'aurore flottants" },
  { id: "fleche", name: "Flèche du ciel", icon: "🗼", desc: "ruche de tours dont la plus haute dépasse 90 m" }
];

export class FrostMagic {
  on = false;
  private small!: Sparkles;
  private big!: Sparkles;
  private grows: Grow[] = [];
  private temps: Temp[] = [];
  private cd = { blast: 0, storm: 0, sculpt: 0, bridge: 0 };
  private walk = false;
  private walkAcc = 0;
  private lastP = V3();
  private floes: Temp[] = [];
  private storm: { pts: THREE.Points; a: Float32Array; r: Float32Array; h: Float32Array; t: number } | null = null;
  private stream = 0;
  private streamDir = V3();
  private sculptKind = 0;
  private panel!: HTMLElement;
  private prevLook: Look | null = store.get<Look | null>("griot-frost-prevlook", null);
  private trans: { t: number; gown: FrostGown; ring: THREE.Mesh; plane: THREE.Plane; swapped: boolean; ang: number } | null = null;
  private castles: Record<string, CastleStyle> = store.get("griot-frost-castles", {});
  private castleGroups: Record<number, THREE.Group> = {};
  private building: { peak: number; t: number; ang: number } | null = null;
  private runes: THREE.Mesh[] = [];
  private time = 0;

  build() {
    G.renderer.localClippingEnabled = true;
    this.small = new Sparkles(1400, 0.12);
    this.big = new Sparkles(500, 0.55, 0xcfefff);
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-fr]");
      if (!b) return;
      const v = b.dataset.fr!;
      this.panel.hidden = true;
      if (v.startsWith("gown:")) this.transform(v.slice(5));
      else if (v === "undress") this.undress();
      else if (v.startsWith("castle:")) {
        const [, pk, st] = v.split(":");
        this.buildCastle(+pk, st as CastleStyle, true);
      } else if (v.startsWith("melt:")) this.meltCastle(+v.slice(5));
    };
    this.buildPeaks();
    for (const [k, st] of Object.entries(this.castles)) this.buildCastle(+k, st, false);
    G.palace.updaters.push((dt) => this.update(dt));
    G.world.markers.push({ id: "frost-peaks", name: "Pics de Cristal", pos: V3(PEAKS_CENTER.x, 0, PEAKS_CENTER.z), icon: "❄️", visible: () => true });
  }

  // ---------------------------------------------------------------- activation
  toggle(force?: boolean) {
    this.on = force ?? !this.on;
    if (this.on) {
      if (G.elements?.elem) G.elements.choose("off");
      for (let k = 0; k < 120; k++) this.small.emit(G.player.position.clone().add(V3(rnd(-0.6, 0.6), rnd(0, 2), rnd(-0.6, 0.6))), rndDir(1.6).add(V3(0, 1, 0)), rnd(0.8, 1.6));
      G.audio.tone(1568, 0.4, "triangle", 0.06, 2093);
      return "❄️ Magie du givre éveillée ! G : rafale · H : pas de givre (marche sur l'eau) · N : tempête · 1 : sculpture · 2 : pont de glace · 3 : robes de givre · 4 : Pics de Cristal (châteaux de glace).";
    }
    this.walk = false;
    return "La magie du givre s'endort.";
  }

  // ---------------------------------------------------------------- outils
  private mesh(geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = G.scene) {
    const me = new THREE.Mesh(geo, m);
    me.castShadow = true;
    me.receiveShadow = true;
    parent.add(me);
    return me;
  }
  private grow(o: THREE.Object3D, delay: number, dur: number, mode: Grow["mode"] = "back", done?: () => void) {
    const to = o.scale.clone();
    o.scale.set(mode === "y" ? to.x : 0.0001, 0.0001, mode === "y" ? to.z : 0.0001);
    o.visible = false;
    this.grows.push({ o, t: 0, delay, dur, to, mode, done });
  }
  private frostDecal(p: THREE.Vector3, r: number, life: number, grow = 0.6) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T().frost, color: 0xe6f8ff, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI;
    m.position.copy(p).add(V3(0, 0.04, 0));
    m.scale.setScalar(r * 2);
    G.scene.add(m);
    this.grow(m, 0, grow, "xyz");
    this.temps.push({ o: m, t: 0, life, bodies: [] });
    return m;
  }
  private groundAt(x: number, z: number, feet: number) {
    return G.physics.ground(x, feet, z, 3).y;
  }
  private overWater(x: number, z: number) {
    return G.physics.terrain(x, z) < SEA - 0.3 && this.peakSurface(x, z, 1e9) === -Infinity;
  }
  private crystal(parent: THREE.Object3D, p: THREE.Vector3, r: number, h: number, tilt: THREE.Euler, m = M().ice) {
    const c = this.mesh(CRYSTAL, m, parent);
    c.position.copy(p);
    c.rotation.copy(tilt);
    c.scale.set(r, h, r);
    return c;
  }

  // ---------------------------------------------------------------- G : rafale de givre
  blast() {
    if (this.cd.blast > 0 || G.mode !== "foot") return;
    this.cd.blast = 0.7;
    const dir = V3();
    G.camera.getWorldDirection(dir);
    this.streamDir.copy(dir);
    this.stream = 0.45;
    G.player.pose("palm");
    G.audio.whoosh(0.5, 2400, 600, 0.08);
    const from = G.player.position.clone().add(V3(0, 1.4, 0));
    let hit: THREE.Vector3 | null = null;
    let water = false;
    const p = from.clone();
    for (let d = 1; d < 80; d += 0.8) {
      p.copy(from).addScaledVector(dir, d);
      if (p.y <= SEA + 0.05 && this.overWater(p.x, p.z)) {
        hit = p.clone().setY(SEA);
        water = true;
        break;
      }
      const gy = this.groundAt(p.x, p.z, p.y + 0.3);
      if (p.y <= gy + 0.05 || G.physics.pointInSolid(p)) {
        hit = p.clone().setY(Math.max(gy, p.y - 0.5));
        break;
      }
    }
    if (!hit) return;
    const at = hit;
    setTimeout(() => (water ? this.floe(at, 4.5, 120) : this.cluster(at)), 260);
  }

  private cluster(p: THREE.Vector3) {
    const g = new THREE.Group();
    g.position.copy(p);
    G.scene.add(g);
    const n = 7 + Math.floor(Math.random() * 5);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const lean = k === 0 ? 0 : rnd(0.35, 0.9);
      const h = k === 0 ? rnd(3, 4.2) : rnd(1.2, 3);
      const c = this.crystal(g, V3(Math.cos(a) * rnd(0, 0.6), -0.1, Math.sin(a) * rnd(0, 0.6)), h * 0.16, h, new THREE.Euler(Math.sin(a) * lean, 0, Math.cos(a) * lean), k % 3 ? M().ice : M().deep);
      this.grow(c, k * 0.05, 0.5);
    }
    this.frostDecal(p, 3.5, 110);
    for (let k = 0; k < 40; k++) this.small.emit(p.clone().add(V3(0, 1, 0)), rndDir(5).add(V3(0, 3, 0)), rnd(0.6, 1.4));
    G.audio.tone(2600, 0.25, "triangle", 0.05, 3400);
    setTimeout(() => G.audio.tone(3100, 0.18, "sine", 0.04, 3900), 90);
    this.temps.push({ o: g, t: 0, life: 110, bodies: [] });
  }

  /** banquise sur l'eau (praticable) */
  private floe(p: THREE.Vector3, r: number, life: number, quiet = false) {
    const g = new THREE.Group();
    g.position.set(p.x, SEA, p.z);
    G.scene.add(g);
    const slab = this.mesh(new THREE.CylinderGeometry(r, r * 1.08, 0.7, 6), M().deep, g);
    slab.position.y = -0.27;
    slab.rotation.y = Math.random();
    const top = this.mesh(new THREE.CylinderGeometry(r * 0.96, r, 0.06, 6), new THREE.MeshPhysicalMaterial({ color: 0xf2fbff, roughness: 0.35, clearcoat: 0.6, emissive: 0x3a7ab0, emissiveIntensity: 0.1 }), g);
    top.position.y = 0.08;
    top.rotation.y = slab.rotation.y;
    this.grow(g, 0, quiet ? 0.25 : 0.45, "xyz");
    const h = r * 0.82;
    const body = G.physics.addBox({ x: p.x - h, y: SEA - 0.6, z: p.z - h }, { x: p.x + h, y: SEA + 0.1, z: p.z + h }, "frost");
    if (!quiet) {
      for (let k = 0; k < 30; k++) this.small.emit(V3(p.x + rnd(-r, r), SEA + 0.3, p.z + rnd(-r, r)), V3(0, rnd(1, 3), 0), rnd(0.5, 1.2));
      G.audio.tone(900, 0.3, "triangle", 0.05, 1800);
    }
    const t: Temp = { o: g, t: 0, life, bodies: [body] };
    this.temps.push(t);
    return t;
  }

  // ---------------------------------------------------------------- H : pas de givre
  toggleWalk() {
    this.walk = !this.walk;
    this.lastP.copy(G.player.position);
    bus.emit("toast", { text: this.walk ? "❄️ Pas de givre : le sol gèle sous tes pas, tu peux marcher sur la mer." : "Pas de givre désactivé." });
  }
  private updateWalk(dt: number) {
    const pl = G.player;
    const p = pl.position;
    if (this.overWater(p.x, p.z)) {
      // la mer gèle juste devant et sous toi
      const f = pl.forward();
      const ahead = p.clone().addScaledVector(f, 1.6);
      const need = (q: THREE.Vector3) => !this.floes.some((fl) => fl.o.position.distanceTo(V3(q.x, SEA, q.z)) < 2.2);
      for (const q of [V3(p.x, 0, p.z), ahead]) if (need(q) && this.overWater(q.x, q.z)) this.floes.push(this.floe(q, 2.6, 70, true));
      if (this.floes.length > 70) {
        const old = this.floes.shift()!;
        old.t = Math.max(old.t, old.life - 1.5);
      }
      if (p.y < SEA - 0.2) {
        p.y = SEA + 0.1;
        pl.velocity.y = 0;
      }
      if (Math.random() < dt * 30) this.small.emit(p.clone().add(V3(rnd(-0.5, 0.5), 0.1, rnd(-0.5, 0.5))), V3(0, rnd(0.5, 1.5), 0), 0.8);
    }
    this.walkAcc += p.distanceTo(this.lastP);
    this.lastP.copy(p);
    if (this.walkAcc > 1.6 && pl.onGround) {
      this.walkAcc = 0;
      this.frostDecal(V3(p.x, p.y, p.z), rnd(1, 1.6), 40, 0.35);
    }
  }

  // ---------------------------------------------------------------- N : tempête de neige
  stormStart() {
    if (this.cd.storm > 0 || G.mode !== "foot") return bus.emit("toast", { text: "⏳ La tempête se recharge…" });
    this.cd.storm = 14;
    const N = 1100;
    const a = new Float32Array(N),
      r = new Float32Array(N),
      h = new Float32Array(N);
    for (let i = 0; i < N; i++) ((a[i] = Math.random() * Math.PI * 2), (r[i] = rnd(1.5, 16)), (h[i] = rnd(0, 14)));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xf4fbff, size: 0.16, map: T().star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false;
    G.scene.add(pts);
    this.storm = { pts, a, r, h, t: 0 };
    G.player.pose("spin");
    G.audio.whoosh(6, 200, 900, 0.16);
    bus.emit("toast", { text: "🌨️ Tempête de neige !" });
  }
  private updateStorm(dt: number) {
    const s = this.storm!;
    s.t += dt;
    const c = G.player.position;
    const pos = s.pts.geometry.attributes.position as THREE.BufferAttribute;
    const k = Math.min(1, s.t / 1.5);
    for (let i = 0; i < s.a.length; i++) {
      s.a[i] += dt * (3.2 - s.r[i] * 0.12);
      s.h[i] = (s.h[i] + dt * (1.5 + (16 - s.r[i]) * 0.15)) % 14;
      const rr = s.r[i] * k;
      pos.setXYZ(i, c.x + Math.cos(s.a[i]) * rr, c.y + s.h[i], c.z + Math.sin(s.a[i]) * rr);
    }
    pos.needsUpdate = true;
    (s.pts.material as THREE.PointsMaterial).opacity = s.t > 6 ? Math.max(0, 1 - (s.t - 6) * 2) : 1;
    if (s.t > 6 && !(s as any).burst) {
      (s as any).burst = true;
      // couronne de pics de glace
      const g = new THREE.Group();
      g.position.copy(c);
      G.scene.add(g);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const rr = 6 + (i % 2) * 2.5;
        const h = rnd(3.5, 6.5);
        const cr = this.crystal(g, V3(Math.cos(a) * rr, -0.3, Math.sin(a) * rr), h * 0.14, h, new THREE.Euler(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45));
        this.grow(cr, i * 0.025, 0.4);
      }
      this.frostDecal(c.clone(), 13, 90, 0.5);
      for (let i = 0; i < 160; i++) this.big.emit(c.clone().add(V3(0, 1, 0)), V3(rnd(-1, 1), rnd(0, 0.6), rnd(-1, 1)).normalize().multiplyScalar(rnd(6, 16)), rnd(0.8, 1.6));
      this.temps.push({ o: g, t: 0, life: 90, bodies: [] });
      bus.emit("shake", 0.5);
      G.audio.tone(80, 0.9, "sine", 0.3, 40);
      G.audio.tone(2093, 0.6, "triangle", 0.06, 2637);
    }
    if (s.t > 6.6) {
      G.scene.remove(s.pts);
      this.storm = null;
    }
  }

  // ---------------------------------------------------------------- 1 : sculptures de glace
  sculpt() {
    if (this.cd.sculpt > 0 || G.mode !== "foot") return;
    this.cd.sculpt = 2;
    const pl = G.player;
    const f = pl.forward();
    const p = pl.position.clone().addScaledVector(f, 7);
    p.y = this.groundAt(p.x, p.z, pl.position.y + 2);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.y = Math.atan2(f.x, f.z) + Math.PI;
    G.scene.add(g);
    const kind = this.sculptKind++ % 4;
    const m = M();
    let spin = 0;
    let name = "";
    if (kind === 0) {
      // flocon géant flottant
      name = "Flocon géant";
      const flake = new THREE.Group();
      flake.position.y = 3.6;
      g.add(flake);
      const core = this.mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 6), m.glow, flake);
      core.rotation.x = Math.PI / 2;
      this.grow(core, 0, 0.4);
      for (let k = 0; k < 6; k++) {
        const arm = new THREE.Group();
        arm.rotation.z = (k / 6) * Math.PI * 2;
        flake.add(arm);
        const bar = this.mesh(BOX, m.ice, arm);
        bar.scale.set(0.2, 2.6, 0.16);
        this.grow(bar, 0.15 + k * 0.05, 0.5, "y");
        for (let j = 1; j <= 3; j++)
          for (const s of [-1, 1]) {
            const br = this.mesh(BOX, m.ice, arm);
            br.position.set(0, j * 0.62, 0);
            br.rotation.z = s * (Math.PI / 3);
            br.scale.set(0.12, 0.85 - j * 0.18, 0.1);
            this.grow(br, 0.5 + j * 0.12 + k * 0.03, 0.35, "y");
          }
        const tip = this.mesh(new THREE.OctahedronGeometry(0.28, 0), m.glow, arm);
        tip.position.y = 2.75;
        this.grow(tip, 1, 0.3);
      }
      spin = 0.35;
      (g as any).floatPart = flake;
    } else if (kind === 1) {
      name = "Arbre de cristal";
      const trunk = this.crystal(g, V3(), 0.4, 4.2, new THREE.Euler(), m.deep);
      this.grow(trunk, 0, 0.7, "y");
      for (let lv = 0; lv < 3; lv++)
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + lv;
          const br = this.crystal(g, V3(0, 1.4 + lv * 0.9, 0), 0.14, 2.2 - lv * 0.4, new THREE.Euler(Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9));
          this.grow(br, 0.5 + lv * 0.25 + k * 0.04, 0.45, "y");
          const leaf = this.mesh(new THREE.OctahedronGeometry(0.32, 0), m.glow, g);
          leaf.position.set(Math.cos(a) * -Math.sin(0.9) * (2.2 - lv * 0.4) * 0.0 + Math.cos(a + Math.PI / 2) * 0, 0, 0);
          const tipLocal = V3(0, 2.2 - lv * 0.4, 0).applyEuler(br.rotation).add(br.position);
          leaf.position.copy(tipLocal);
          this.grow(leaf, 1.1 + lv * 0.2 + k * 0.04, 0.3);
        }
    } else if (kind === 2) {
      name = "Arche de givre";
      for (let k = 0; k <= 14; k++) {
        const a = (k / 14) * Math.PI;
        const blk = this.mesh(BOX, k % 2 ? m.ice : m.deep, g);
        blk.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4 * 1.25, 0);
        blk.rotation.z = a - Math.PI / 2;
        blk.scale.set(0.75, 0.55, 0.9);
        blk.position.y -= 0.27;
        this.grow(blk, Math.min(k, 14 - k) * 0.09, 0.4);
        if (k > 1 && k < 13 && k % 2 === 0) {
          const ic = this.mesh(SPIRE, m.ice, g);
          ic.position.copy(blk.position).add(V3(0, -0.25, 0));
          ic.rotation.x = Math.PI;
          ic.scale.set(0.12, rnd(0.5, 1.1), 0.12);
          this.grow(ic, 1 + k * 0.03, 0.3, "y");
        }
      }
    } else {
      name = "Fleur de glace";
      const stem = this.crystal(g, V3(), 0.12, 1.6, new THREE.Euler(), m.deep);
      this.grow(stem, 0, 0.4, "y");
      const head = new THREE.Group();
      head.position.y = 1.6;
      g.add(head);
      const core = this.mesh(new THREE.IcosahedronGeometry(0.32, 1), m.glow, head);
      this.grow(core, 0.4, 0.3);
      for (let k = 0; k < 8; k++) {
        const pet = new THREE.Group();
        pet.rotation.y = (k / 8) * Math.PI * 2;
        head.add(pet);
        const leaf = this.mesh(new THREE.SphereGeometry(1, 16, 10), m.wall, pet);
        leaf.scale.set(0.35, 0.06, 1);
        leaf.position.z = 0.95;
        pet.rotation.x = -1.2; // fermée, puis s'ouvre
        (pet as any).open = { t: -0.5 - k * 0.04, to: -0.25 };
        this.grow(leaf, 0.3 + k * 0.03, 0.3);
        (g as any).petals = [...((g as any).petals ?? []), pet];
      }
    }
    for (let k = 0; k < 60; k++) this.small.emit(p.clone().add(V3(rnd(-1.5, 1.5), rnd(0, 4), rnd(-1.5, 1.5))), rndDir(1.5).add(V3(0, 1, 0)), rnd(0.8, 1.8));
    this.frostDecal(p, 3, 150);
    [1760, 2217, 2637].forEach((fq, i) => setTimeout(() => G.audio.tone(fq, 0.3, "triangle", 0.05), i * 110));
    const t: Temp = { o: g, t: 0, life: 150, bodies: [], spin };
    this.temps.push(t);
    const sc = this.temps.filter((x) => (x.o as any).isSculpture);
    (g as any).isSculpture = true;
    if (sc.length >= 10) sc[0].t = sc[0].life - 1.5;
    bus.emit("toast", { text: `❄️ ${name}` });
  }

  // ---------------------------------------------------------------- 2 : pont de glace
  bridge() {
    if (this.cd.bridge > 0 || G.mode !== "foot") return;
    this.cd.bridge = 4;
    const pl = G.player;
    const f = pl.forward();
    // le pont suit l'axe le plus proche (nord, sud, est ou ouest)
    const ax = Math.abs(f.x) > Math.abs(f.z) ? V3(Math.sign(f.x), 0, 0) : V3(0, 0, Math.sign(f.z));
    const L = 48,
      H = 7,
      W = 3.8,
      step = 0.6;
    const base = pl.position.clone();
    const g = new THREE.Group();
    G.scene.add(g);
    const bodies: { enabled: boolean }[] = [];
    const n = Math.round(L / step);
    for (let i = 0; i <= n; i++) {
      const s = i * step;
      const y = base.y + 4 * H * (s / L) * (1 - s / L);
      const c = base.clone().addScaledVector(ax, s + 0.6);
      const slab = this.mesh(new THREE.BoxGeometry(ax.x ? step + 0.04 : W, 0.4, ax.z ? step + 0.04 : W), i % 4 ? M().wall : M().ice, g);
      slab.position.set(c.x, y - 0.2, c.z);
      this.grow(slab, i * 0.03, 0.25, "xyz");
      const hx = ax.x ? step / 2 : W / 2,
        hz = ax.z ? step / 2 : W / 2;
      const b = G.physics.addBox({ x: c.x - hx, y: y - 0.4, z: c.z - hz }, { x: c.x + hx, y, z: c.z + hz }, "frost");
      b.enabled = false;
      setTimeout(() => (b.enabled = true), i * 30);
      bodies.push(b);
      if (i % 5 === 0)
        for (const sd of [-1, 1]) {
          const side = V3(ax.z, 0, -ax.x).multiplyScalar(sd * (W / 2 - 0.15));
          const post = this.crystal(g, V3(c.x + side.x, y, c.z + side.z), 0.12, 1.1, new THREE.Euler(), M().ice);
          this.grow(post, i * 0.03 + 0.2, 0.3, "y");
        }
      if (i % 3 === 0) this.small.emit(V3(c.x, y + 0.2, c.z), V3(0, 1.2, 0), 1);
    }
    G.audio.whoosh(1.5, 600, 2400, 0.08);
    this.temps.push({ o: g, t: 0, life: 120, bodies });
    bus.emit("toast", { text: "🌉 Pont de glace !" });
  }

  // ---------------------------------------------------------------- 3 : robes de givre
  wardrobe() {
    const cur = G.player.body.look.gown;
    this.panel.innerHTML = `<div class="gp-title">👗 Robes de givre</div><p>Choisis une robe : la magie du givre te transforme.</p><div class="gp-grid">${FROST_GOWNS.map(
      (g) => `<button data-fr="gown:${g.id}"><i style="background:#${g.skirt.toString(16).padStart(6, "0")}"></i>${g.icon} ${g.name}${cur === g.id ? " ✓" : ""}<br><small>${g.desc}</small></button>`
    ).join("")}</div>${cur ? `<button class="gp-close" data-fr="undress">Reprendre ma tenue d'avant</button> ` : ""}<button class="gp-close" data-fr="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  transform(id: string) {
    const gown = FROST_GOWNS.find((g) => g.id === id);
    if (!gown || this.trans) return;
    if (G.mode !== "foot") return bus.emit("toast", { text: "Pose le pied au sol pour te transformer." });
    if (!G.player.body.look.gown) {
      this.prevLook = { ...G.player.body.look, acc: [...G.player.body.look.acc] };
      store.set("griot-frost-prevlook", this.prevLook);
    }
    const ring = this.mesh(new THREE.TorusGeometry(0.62, 0.035, 10, 64), M().glow);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = false;
    this.trans = { t: 0, gown, ring, plane: new THREE.Plane(V3(0, -1, 0), 0), swapped: false, ang: G.player.yaw };
    G.player.pose("spin");
    G.audio.whoosh(2.4, 300, 3200, 0.12);
    [1047, 1319, 1568, 2093, 2637].forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.5, "triangle", 0.05), 300 + i * 260));
    (G as any).camHook = (dt: number) => this.transCam(dt);
  }

  private transCam(_dt: number) {
    const tr = this.trans;
    if (!tr) return;
    const p = G.player.position;
    const a = tr.ang + Math.PI + Math.sin(tr.t * 0.9) * 0.9; // devant le personnage, qui tourne doucement
    const d = 3.4 - Math.min(1, tr.t / 3) * 0.6;
    G.camera.position.set(p.x - Math.sin(a) * d, p.y + 1.2, p.z - Math.cos(a) * d);
    G.camera.lookAt(p.x, p.y + 1.05, p.z);
  }

  private updateTrans(dt: number) {
    const tr = this.trans!;
    tr.t += dt;
    const pl = G.player;
    const p = pl.position;
    // spirale de givre qui enveloppe le corps
    if (tr.t < 2.6)
      for (let k = 0; k < 12; k++) {
        const a = tr.t * 9 + k * 0.52;
        const y = ((tr.t * 1.1 + k * 0.17) % 2.2) + 0.05;
        const r = 0.55 + Math.sin(y * 2) * 0.1;
        this.small.emit(V3(p.x + Math.cos(a) * r, p.y + y, p.z + Math.sin(a) * r), V3(-Math.sin(a) * 1.5, 0.6, Math.cos(a) * 1.5), 0.7);
      }
    if (tr.t > 0.55 && !tr.swapped) {
      tr.swapped = true;
      const g = tr.gown;
      const cur = pl.body.look;
      pl.setLook({ ...cur, top: "robe", topColor: g.bodice, pants: g.pants ?? g.skirt, shoes: g.shoes ?? 0xdff2ff, hair: g.hair ?? cur.hair, gown: g.id, acc: cur.acc.filter((a) => !["casquette", "chapeau", "casque", "bonnet", "couronne", "tiare"].includes(a)) });
      pl.body.setGownClip(tr.plane);
      for (let k = 0; k < 140; k++) this.big.emit(p.clone().add(V3(0, 1, 0)), rndDir(3), rnd(0.4, 1.1));
      G.audio.tone(2637, 0.5, "sine", 0.07, 3520);
    }
    // anneau de lumière qui remonte du sol : la robe se matérialise en dessous
    const ry = p.y + Math.min(2.15, Math.max(0, (tr.t - 0.55) / 1.7) * 2.15);
    tr.ring.position.set(p.x, ry, p.z);
    tr.ring.scale.setScalar(1 + Math.sin(tr.t * 8) * 0.04 + (tr.t > 2.3 ? (tr.t - 2.3) * 3 : 0));
    (tr.ring.material as THREE.MeshStandardMaterial).opacity = 1;
    tr.plane.constant = ry;
    if (tr.t > 2.4) {
      pl.body.setGownClip(null);
      G.scene.remove(tr.ring);
      for (let k = 0; k < 120; k++) this.small.emit(p.clone().add(V3(0, rnd(0, 2.2), 0)), V3(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6)), rnd(0.8, 1.6));
      bus.emit("toast", { text: `✨ ${tr.gown.icon} Robe « ${tr.gown.name} » !` });
      this.trans = null;
      setTimeout(() => {
        if (!this.trans && !this.building) (G as any).camHook = null;
      }, 250);
    }
  }

  undress() {
    const prev = this.prevLook;
    const cur = G.player.body.look;
    G.player.setLook(prev ? { ...prev, gown: undefined } : { ...cur, gown: undefined, top: "tshirt" });
    for (let k = 0; k < 80; k++) this.small.emit(G.player.position.clone().add(V3(0, rnd(0, 2), 0)), rndDir(2.5), rnd(0.5, 1.2));
    bus.emit("toast", { text: "La robe de givre fond en paillettes." });
  }

  // ---------------------------------------------------------------- 4 : Pics de Cristal
  private peakSurface = (x: number, z: number, _feet: number) => {
    let best = -Infinity;
    for (const pk of PEAKS) {
      const h = peakHeight(pk, x, z);
      if (h > best) best = h;
    }
    return best > SEA - 0.5 ? best : -Infinity;
  };

  private buildPeaks() {
    G.physics.surfaces.push((x, z) => this.peakSurface(x, z, 0));
    const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
    const NS = 200;
    PEAKS.forEach((pk, idx) => {
      const radii: number[] = [0, pk.P * 0.5, pk.P];
      for (let u = 1; u <= 64; u++) radii.push(pk.P + (pk.R * 1.02 - pk.P) * Math.pow(u / 64, 1.25));
      const NR = radii.length;
      const pos = new Float32Array(NR * (NS + 1) * 3);
      const col = new Float32Array(NR * (NS + 1) * 3);
      for (let j = 0; j < NR; j++)
        for (let i = 0; i <= NS; i++) {
          const a = (i / NS) * Math.PI * 2;
          const x = pk.x + Math.cos(a) * radii[j],
            z = pk.z + Math.sin(a) * radii[j];
          const h = Math.max(SEA - 40, peakHeight(pk, x, z));
          const k = (j * (NS + 1) + i) * 3;
          pos[k] = x - pk.x;
          pos[k + 1] = h;
          pos[k + 2] = z - pk.z;
        }
      const idxs: number[] = [];
      for (let j = 0; j < NR - 1; j++)
        for (let i = 0; i < NS; i++) {
          const a = j * (NS + 1) + i,
            b = a + NS + 1;
          idxs.push(a, a + 1, b, a + 1, b + 1, b);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setIndex(idxs);
      geo.computeVertexNormals();
      const nrm = geo.attributes.normal as THREE.BufferAttribute;
      const c = new THREE.Color();
      for (let v = 0; v < nrm.count; v++) {
        const ny = nrm.getY(v);
        const y = pos[v * 3 + 1];
        const n = fbm(pos[v * 3] * 0.02 + idx, pos[v * 3 + 2] * 0.02, 3);
        const hk = clamp01((y - SEA) / (pk.top * 0.45));
        const snow = clamp01((ny - 0.8 + (1 - hk) * 0.12) / 0.1);
        const glacier = clamp01((ny - 0.6) / 0.15) * (1 - snow) * hk;
        const rock = 1 - snow - glacier;
        const strata = 0.85 + Math.sin(y * 0.22 + n * 4) * 0.08 + n * 0.25;
        c.setRGB(0.94 * snow + 0.58 * glacier + 0.27 * strata * rock, 0.96 * snow + 0.78 * glacier + 0.28 * strata * rock, 1.0 * snow + 0.92 * glacier + 0.33 * strata * rock);
        if (y < SEA + 5) c.lerp(new THREE.Color(0.14, 0.16, 0.2), clamp01((SEA + 5 - y) / 6));
        col[v * 3] = c.r;
        col[v * 3 + 1] = c.g;
        col[v * 3 + 2] = c.b;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const mesh = new THREE.Mesh(geo, rockMat);
      mesh.position.set(pk.x, 0, pk.z);
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      G.scene.add(mesh);
      // affleurements de cristaux géants sur les pentes
      const inst = new THREE.InstancedMesh(CRYSTAL, M().ice, 34);
      const mtx = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * Math.PI * 2;
        const t = rnd(0.12, 0.7);
        const d = pk.P + (pk.R - pk.P) * t;
        const x = pk.x + Math.cos(a) * d,
          z = pk.z + Math.sin(a) * d;
        const h = peakHeight(pk, x, z);
        if (h < SEA + 3) continue;
        q.setFromEuler(new THREE.Euler(Math.sin(a) * rnd(0.3, 0.7), rnd(0, 6), -Math.cos(a) * rnd(0.3, 0.7)));
        const s = rnd(2, 5);
        mtx.compose(V3(x, h - 1.5, z), q, V3(s, s * rnd(3, 5), s));
        inst.setMatrixAt(k, mtx);
      }
      inst.castShadow = true;
      G.scene.add(inst);
      // sceau de création + pierre de givre au sommet
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshBasicMaterial({ map: T().rune, color: 0x9fe6ff, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
      rune.rotation.x = -Math.PI / 2;
      rune.position.set(pk.x, pk.top + 0.08, pk.z);
      G.scene.add(rune);
      this.runes.push(rune);
      const stone = this.crystal(G.scene, V3(pk.x, pk.top, pk.z + pk.P - 14), 0.7, 2.4, new THREE.Euler(), M().deep);
      stone.castShadow = true;
      G.physics.addBox({ x: pk.x - 0.6, y: pk.top, z: pk.z + pk.P - 14.6 }, { x: pk.x + 0.6, y: pk.top + 2.2, z: pk.z + pk.P - 13.4 }, "frost-stone");
      G.interact.add({
        id: "frost-peak-" + idx,
        pos: V3(pk.x, pk.top + 1, pk.z + pk.P - 14),
        radius: 6,
        enabled: () => G.mode === "foot" && !this.building,
        label: () => (this.castles[idx] ? "🏰 Changer ou faire fondre le château de glace" : "❄️ Faire naître un château de glace"),
        action: () => this.castlePanel(idx)
      });
    });
  }

  goPeaks(idx?: number) {
    let i = idx ?? PEAKS.findIndex((_, k) => !this.castles[k]);
    if (i < 0) i = 0;
    const pk = PEAKS[i];
    G.player.teleport(V3(pk.x, pk.top + 0.1, pk.z + pk.P - 6), 0);
    const free = PEAKS.filter((_, k) => !this.castles[k]).length;
    return `❄️ Pics de Cristal, sommet ${i + 1}/7 (${pk.top} m). ${free} sommets libres. Approche-toi de la pierre de givre pour faire naître un château de glace.`;
  }

  /** sommet le plus proche du joueur (ou -1) */
  nearPeak() {
    const p = G.player.position;
    return PEAKS.findIndex((pk) => Math.hypot(p.x - pk.x, p.z - pk.z) < pk.P + 30 && p.y > pk.top - 20);
  }

  castlePanel(idx: number) {
    this.panel.innerHTML = `<div class="gp-title">🏰 Château de glace — sommet ${idx + 1}</div><div class="gp-grid">${CASTLE_STYLES.map((s) => `<button data-fr="castle:${idx}:${s.id}">${s.icon} ${s.name}${this.castles[idx] === s.id ? " ✓" : ""}<br><small>${s.desc}</small></button>`).join("")}</div>${this.castles[idx] ? `<button class="gp-close" data-fr="melt:${idx}">Faire fondre ce château</button> ` : ""}<button class="gp-close" data-fr="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  meltCastle(idx: number) {
    const g = this.castleGroups[idx];
    if (g) {
      for (const b of (g.userData.bodies as { enabled: boolean }[]) ?? []) b.enabled = false;
      const t: Temp = { o: g, t: 0, life: 3, bodies: [] };
      this.temps.push(t);
      delete this.castleGroups[idx];
    }
    delete this.castles[idx];
    store.set("griot-frost-castles", this.castles);
    this.runes[idx].visible = true;
    bus.emit("toast", { text: "💧 Le château de glace fond doucement…" });
  }

  buildCastle(idx: number, style: CastleStyle, animate: boolean) {
    const pk = PEAKS[idx];
    if (!pk) return;
    if (this.castleGroups[idx]) {
      const old = this.castleGroups[idx];
      for (const b of (old.userData.bodies as { enabled: boolean }[]) ?? []) b.enabled = false;
      G.scene.remove(old);
    }
    this.castles[idx] = style;
    store.set("griot-frost-castles", this.castles);
    const g = new THREE.Group();
    g.position.set(pk.x, pk.top, pk.z);
    G.scene.add(g);
    this.castleGroups[idx] = g;
    const bodies: { enabled: boolean; box?: THREE.Box3 }[] = [];
    g.userData.bodies = bodies;
    const m = M();
    const O = V3(pk.x, pk.top, pk.z);
    const box = (cx: number, cz: number, hx: number, hz: number, y0: number, y1: number) => {
      const b = G.physics.addBox({ x: O.x + cx - hx, y: O.y + y0, z: O.z + cz - hz }, { x: O.x + cx + hx, y: O.y + y1, z: O.z + cz + hz }, "frost-castle");
      b.enabled = !animate;
      bodies.push(b);
      return b;
    };
    const T0 = (t: number) => (animate ? t : 0);
    const D = (d: number) => (animate ? d : 0.001);
    const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, delay: number, dur: number, mode: Grow["mode"] = "y", ry = 0) => {
      const me = this.mesh(geo, mat, g);
      me.position.set(x, y, z);
      me.scale.set(sx, sy, sz);
      me.rotation.y = ry;
      this.grow(me, T0(delay), D(dur), mode);
      return me;
    };
    // givre qui se répand sur le sommet + socle
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T().frost, color: 0xe6f8ff, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    decal.rotation.x = -Math.PI / 2;
    decal.position.y = 0.05;
    decal.scale.setScalar(96);
    g.add(decal);
    this.grow(decal, T0(0), D(1.6), "xyz");
    this.runes[idx].visible = false;

    let tipY = 40;
    if (style === "hex") {
      part(PRISM, m.deep, 0, 0, 0, 31, 1.6, 31, 1.2, 1.6, "y", Math.PI / 6);
      box(0, 0, 25, 25, -1, 1.6);
      for (let s = 0; s < 3; s++) {
        part(BOX, m.wall, 0, 0, 31.5 + s * 1.1, 10, 1.6 - s * 0.55, 1.1, 1.6 + s * 0.1, 0.4);
        box(0, 31.5 + s * 1.1, 5, 0.55, -1, 1.6 - s * 0.55);
      }
      // remparts : six côtés, porte au sud
      const R = 24;
      let n = 0;
      for (let side = 0; side < 6; side++) {
        const a0 = (side / 6) * Math.PI * 2 + Math.PI / 6,
          a1 = a0 + Math.PI / 3;
        for (let k = 0; k < 5; k++) {
          const u = (k + 0.5) / 5;
          const x = Math.cos(a0) * R * (1 - u) + Math.cos(a1) * R * u,
            z = Math.sin(a0) * R * (1 - u) + Math.sin(a1) * R * u;
          const ang = Math.atan2(Math.sin(a1) - Math.sin(a0), Math.cos(a1) - Math.cos(a0));
          const gate = Math.abs(x) < 4 && z > 0;
          const delay = 2.6 + n++ * 0.11;
          if (gate) {
            part(BOX, m.wall, x, 1.6 + 6.5, z, 4.7, 2.5, 1.5, delay, 0.6, "y", -ang);
            part(SPIRE, m.glow, x, 1.6 + 9, z, 0.6, 2.4, 0.6, delay + 0.6, 0.4, "back");
            continue;
          }
          part(BOX, m.wall, x, 1.6, z, 4.85, 9, 1.5, delay, 0.9, "y", -ang);
          part(CRYSTAL, m.ice, x, 10.6, z, 0.5, 1.6, 0.5, delay + 0.9, 0.35, "back");
          box(x, z, 1.4, 1.4, 1.6, 10.6);
        }
      }
      // tours d'angle
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const x = Math.cos(a) * R,
          z = Math.sin(a) * R;
        const h = 22 + (k % 3) * 4;
        const d0 = 4.2 + k * 0.35;
        part(PRISM, m.wall, x, 1.6, z, 3.6, h, 3.6, d0, 1.4);
        part(PRISM, m.deep, x, 1.6 + h, z, 4.2, 1.2, 4.2, d0 + 1.3, 0.3, "xyz");
        part(SPIRE, m.ice, x, 2.8 + h, z, 3.9, 14, 3.9, d0 + 1.5, 0.7, "back");
        part(new THREE.OctahedronGeometry(1, 0), m.glow, x, 2.8 + h + 14.8, z, 0.7, 1.1, 0.7, d0 + 2.1, 0.4, "back");
        box(x, z, 3.3, 3.3, 1.6, 1.6 + h);
      }
      // donjon
      part(PRISM, m.wall, 0, 1.6, -5, 9.5, 30, 9.5, 7, 2.2);
      part(PRISM, m.deep, 0, 31.6, -5, 10.5, 1.4, 10.5, 9, 0.4, "xyz");
      part(SPIRE, m.ice, 0, 33, -5, 9.5, 28, 9.5, 9.3, 0.9, "back");
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        part(SPIRE, m.ice, Math.cos(a) * 9.2, 33, -5 + Math.sin(a) * 9.2, 1.3, 9, 1.3, 9.8 + k * 0.08, 0.45, "back");
      }
      part(BOX, m.glow, 0, 1.6, -5 + 8.3, 3.4, 6, 0.3, 8.6, 0.6); // porte lumineuse du donjon
      box(0, -5, 8.4, 8.4, 1.6, 31.6);
      // fontaine de cristaux dans la cour
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const c = part(CRYSTAL, k ? m.ice : m.glow, Math.cos(a) * (k ? 1.4 : 0), 1.6, 12 + Math.sin(a) * (k ? 1.4 : 0), k ? 0.5 : 0.7, k ? 2.5 : 4.2, k ? 0.5 : 0.7, 10.4 + k * 0.06, 0.4, "back");
        c.rotation.set(Math.sin(a) * (k ? 0.4 : 0), 0, Math.cos(a) * (k ? 0.4 : 0));
      }
      tipY = 61;
    } else if (style === "aurore") {
      part(new THREE.CylinderGeometry(1, 1, 1, 48).translate(0, 0.5, 0), m.deep, 0, 0, 0, 29, 1.6, 29, 1.2, 1.6);
      box(0, 0, 24, 24, -1, 1.6);
      for (let s = 0; s < 3; s++) {
        part(BOX, m.wall, 0, 0, 29.5 + s * 1.1, 10, 1.6 - s * 0.55, 1.1, 1.6 + s * 0.1, 0.4);
        box(0, 29.5 + s * 1.1, 5, 0.55, -1, 1.6 - s * 0.55);
      }
      const N = 18;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2;
        const x = Math.cos(a) * 22,
          z = Math.sin(a) * 22;
        const h = k % 2 ? 18 : 23;
        part(CRYSTAL, m.wall, x, 1.6, z, 1.5, h, 1.5, 2.4 + k * 0.16, 1.1);
        box(x, z, 1.2, 1.2, 1.6, 1.6 + h);
      }
      const lint = part(new THREE.TorusGeometry(22, 0.7, 10, 96), m.glow, 0, 19, 0, 1, 1, 1, 5.6, 0.9, "xyz");
      lint.rotation.x = Math.PI / 2;
      const dome = part(new THREE.SphereGeometry(13, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), m.wall, 0, 1.6, 0, 1, 1.25, 1, 6.2, 2.2);
      (dome.material as THREE.MeshPhysicalMaterial) = m.wall;
      box(0, 0, 9, 9, 1.6, 14);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        part(PRISM, m.wall, Math.cos(a) * 14, 1.6, Math.sin(a) * 14, 1.8, 16, 1.8, 7.8 + k * 0.25, 1);
        part(SPIRE, m.ice, Math.cos(a) * 14, 17.6, Math.sin(a) * 14, 2, 16, 2, 8.8 + k * 0.25, 0.6, "back");
        box(Math.cos(a) * 14, Math.sin(a) * 14, 1.7, 1.7, 1.6, 17.6);
      }
      part(SPIRE, m.ice, 0, 17.5, 0, 2.2, 14, 2.2, 9.5, 0.7, "back");
      [10, 7, 4].forEach((r, k) => {
        const ring = part(new THREE.TorusGeometry(r, 0.45, 10, 72), m.aurora, 0, 36 + k * 6, 0, 1, 1, 1, 10.4 + k * 0.4, 0.8, "xyz");
        ring.rotation.x = Math.PI / 2 + (k - 1) * 0.15;
        ring.userData.spin = 0.3 + k * 0.2;
      });
      tipY = 50;
    } else {
      part(PRISM, m.deep, 0, 0, 0, 24, 1.6, 24, 1.2, 1.6, "y", Math.PI / 6);
      box(0, 0, 19, 19, -1, 1.6);
      for (let s = 0; s < 3; s++) {
        part(BOX, m.wall, 0, 0, 24.5 + s * 1.1, 9, 1.6 - s * 0.55, 1.1, 1.6 + s * 0.1, 0.4);
        box(0, 24.5 + s * 1.1, 4.5, 0.55, -1, 1.6 - s * 0.55);
      }
      const towers: [number, number, number][] = [[0, 0, 60]];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        towers.push([Math.cos(a) * 11, Math.sin(a) * 11, [26, 38, 30, 44, 28, 34][k]]);
      }
      towers.forEach(([x, z, h], k) => {
        const d0 = k ? 2.6 + k * 0.6 : 6.5;
        const r = k ? 3.8 : 5.4;
        part(PRISM, m.wall, x, 1.6, z, r, h, r, d0, k ? 1.4 : 3);
        part(PRISM, m.deep, x, 1.6 + h, z, r + 0.6, 1, r + 0.6, d0 + (k ? 1.4 : 3), 0.3, "xyz");
        part(SPIRE, m.ice, x, 2.6 + h, z, r * 0.95, k ? 12 : 30, r * 0.95, d0 + (k ? 1.6 : 3.2), k ? 0.6 : 1, "back");
        box(x, z, r * 0.85, r * 0.85, 1.6, 1.6 + h);
        if (k) {
          // passerelle de cristal vers la grande tour
          const br = part(BOX, m.ice, x / 2, Math.min(h, 24) - 2, z / 2, 1.6, 0.5, 6, d0 + 1.8, 0.5, "xyz", Math.atan2(x, z));
          br.castShadow = true;
        }
      });
      part(new THREE.OctahedronGeometry(1, 0), m.glow, 0, 93.5, 0, 1.6, 2.6, 1.6, 9.9, 0.5, "back");
      tipY = 95;
    }
    // étoile de cristal finale
    const star = part(new THREE.OctahedronGeometry(1, 0), m.glow, 0, tipY + 4, 0, 2.6, 2.6, 2.6, animate ? 11.6 : 0, D(0.7), "back");
    star.userData.spin = 0.6;
    g.userData.star = star;
    if (!animate) {
      for (const b of bodies) b.enabled = true;
      return;
    }
    // animation de construction : caméra cinématique autour du sommet
    G.player.teleport(V3(pk.x, pk.top + 0.1, pk.z + pk.P - 5), 0);
    this.building = { peak: idx, t: 0, ang: 0 };
    (G as any).camHook = (dt: number) => this.buildCam(dt);
    G.audio.whoosh(3, 120, 1400, 0.14);
    bus.emit("toast", { text: `❄️ Le château « ${CASTLE_STYLES.find((s) => s.id === style)!.name} » prend forme…` });
    const notes = [523, 659, 784, 988, 1175, 1319, 1568, 1976, 2349];
    notes.forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.7, "triangle", 0.045), 1200 + i * 1150));
  }

  private buildCam(dt: number) {
    const b = this.building;
    if (!b) return;
    const pk = PEAKS[b.peak];
    b.ang += dt * 0.32;
    const k = Math.min(1, b.t / 13);
    const r = 115 - k * 15;
    const y = pk.top + 28 + k * 34;
    G.camera.position.set(pk.x + Math.sin(b.ang + 0.4) * r, y, pk.z + Math.cos(b.ang + 0.4) * r);
    G.camera.lookAt(pk.x, pk.top + 14 + k * 16, pk.z);
  }

  private updateBuild(dt: number) {
    const b = this.building!;
    b.t += dt;
    const pk = PEAKS[b.peak];
    const c = V3(pk.x, pk.top, pk.z);
    // paillettes qui montent avec la glace
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = rnd(3, 30);
      this.small.emit(c.clone().add(V3(Math.cos(a) * r, rnd(0, Math.min(40, b.t * 4)), Math.sin(a) * r)), V3(0, rnd(2, 6), 0), rnd(0.8, 1.8));
    }
    if (b.t < 1.6) for (let k = 0; k < 14; k++) this.big.emit(c.clone().add(V3(rnd(-16, 16), 0.3, rnd(-16, 16))), V3(0, rnd(3, 9), 0), rnd(0.8, 1.5));
    if (b.t > 12.3 && !(b as any).final) {
      (b as any).final = true;
      const g = this.castleGroups[b.peak];
      const star = g?.userData.star as THREE.Object3D | undefined;
      const sp = star ? star.getWorldPosition(V3()) : c.clone().add(V3(0, 50, 0));
      for (let k = 0; k < 260; k++) this.big.emit(sp.clone(), rndDir(1).normalize().multiplyScalar(rnd(8, 26)), rnd(1, 2.2));
      bus.emit("shake", 0.25);
      [1047, 1319, 1568, 2093].forEach((f) => G.audio.tone(f, 1.4, "triangle", 0.05));
    }
    if (b.t > 14.2) {
      for (const bd of (this.castleGroups[b.peak]?.userData.bodies as { enabled: boolean }[]) ?? []) bd.enabled = true;
      this.building = null;
      if (!this.trans) (G as any).camHook = null;
      bus.emit("toast", { text: "🏰 Ton château de glace est terminé ! Il restera ici, même après avoir fermé le jeu." });
    }
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.time += dt;
    for (const k of Object.keys(this.cd) as (keyof typeof this.cd)[]) this.cd[k] = Math.max(0, this.cd[k] - dt);
    const inp = G.input;
    if (this.on && G.mode === "foot" && !G.armor?.worn && !G.mecha?.active && !this.trans && !this.building) {
      if (inp.hit("KeyG")) this.blast();
      if (inp.hit("KeyH")) this.toggleWalk();
      if (inp.hit("KeyN")) this.stormStart();
      if (inp.hit("Digit1")) this.sculpt();
      if (inp.hit("Digit2")) this.bridge();
      if (inp.hit("Digit3")) this.wardrobe();
      if (inp.hit("Digit4")) {
        const near = this.nearPeak();
        if (near >= 0) this.castlePanel(near);
        else bus.emit("toast", { text: this.goPeaks() });
      }
      if (inp.hit("Digit5")) {
        const st = (G as any).steed;
        bus.emit("toast", { text: st.model ? st.setForm(st.form === "eau" ? "glace" : "eau") : st.summon() });
      }
      if (inp.hit("Digit6")) {
        const rp = (G as any).rampart;
        bus.emit("toast", { text: rp.phase === "frozen" ? rp.melt() : rp.start() });
      }
      if (this.walk) this.updateWalk(dt);
    }
    // aura de givre discrète autour des mains
    if (this.on && G.mode === "foot" && Math.random() < dt * 14) {
      const p = G.player.position;
      this.small.emit(V3(p.x + rnd(-0.4, 0.4), p.y + rnd(0.8, 1.4), p.z + rnd(-0.4, 0.4)), V3(rnd(-0.2, 0.2), rnd(0.1, 0.5), rnd(-0.2, 0.2)), rnd(0.6, 1.2));
    }
    // flot de cristaux de la rafale
    if (this.stream > 0) {
      this.stream -= dt;
      const from = G.player.position.clone().add(V3(0, 1.4, 0)).addScaledVector(this.streamDir, 0.8);
      for (let k = 0; k < 26; k++) this.small.emit(from.clone().add(rndDir(0.12)), this.streamDir.clone().multiplyScalar(rnd(28, 46)).add(rndDir(2.2)), rnd(0.9, 1.6));
      for (let k = 0; k < 3; k++) this.big.emit(from.clone(), this.streamDir.clone().multiplyScalar(rnd(22, 36)).add(rndDir(1.2)), rnd(0.8, 1.3));
    }
    if (this.storm) this.updateStorm(dt);
    if (this.trans) this.updateTrans(dt);
    if (this.building) this.updateBuild(dt);
    // croissances
    for (const gr of this.grows) {
      gr.t += dt;
      const u = clamp01((gr.t - gr.delay) / gr.dur);
      if (gr.t < gr.delay) continue;
      gr.o.visible = true;
      const e = gr.mode === "back" ? easeOutBack(u) : easeOut(u);
      if (gr.mode === "y") gr.o.scale.set(gr.to.x, Math.max(0.0001, gr.to.y * e), gr.to.z);
      else gr.o.scale.set(Math.max(0.0001, gr.to.x * e), Math.max(0.0001, gr.to.y * e), Math.max(0.0001, gr.to.z * e));
      if (u >= 1) gr.done?.();
    }
    this.grows = this.grows.filter((gr) => gr.t < gr.delay + gr.dur);
    // objets temporaires (fonte) + rotations
    for (const tp of this.temps) {
      tp.t += dt;
      if (tp.spin) tp.o.rotation.y += dt * tp.spin;
      const fp = (tp.o as any).floatPart as THREE.Object3D | undefined;
      if (fp) fp.position.y = 3.6 + Math.sin(this.time * 1.2) * 0.25;
      for (const pet of ((tp.o as any).petals as THREE.Object3D[]) ?? []) {
        const op = (pet as any).open;
        op.t += dt;
        if (op.t > 0) pet.rotation.x = -1.2 + (1.2 + op.to) * easeOut(clamp01(op.t / 1.2));
      }
      const left = tp.life - tp.t;
      if (left < 3) {
        const k = Math.max(0.001, left / 3);
        tp.o.scale.set(tp.o.scale.x, Math.max(0.001, k), tp.o.scale.z);
        if (left < 1.2) for (const b of tp.bodies) b.enabled = false;
      }
    }
    this.temps = this.temps.filter((tp) => {
      if (tp.t < tp.life) return true;
      G.scene.remove(tp.o);
      for (const b of tp.bodies) b.enabled = false;
      this.floes = this.floes.filter((f) => f !== tp);
      return false;
    });
    // anneaux et étoiles des châteaux, sceaux qui pulsent
    for (const g of Object.values(this.castleGroups))
      for (const o of g.children)
        if (o.userData.spin) o.rotation.z += dt * o.userData.spin;
    for (const r of this.runes) ((r.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(this.time * 2) * 0.25), (r.rotation.z += dt * 0.05);
    this.small.update(dt);
    this.big.update(dt);
  }
}
