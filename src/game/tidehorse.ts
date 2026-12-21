// ÉCUME, LE DESTRIER DES MARÉES (création originale AISAM) : cheval de magie qu'on monte, en deux formes.
// · forme EAU : eau vivante translucide qui ondule, crinière et queue d'écume lumineuse, galope sur la mer
// · forme GLACE : cristal solide à facettes, crinière de cristaux, laisse des empreintes de givre
// Allures réalistes : pas (4 temps), trot (diagonal), galop (3 temps) ; encolure, tête et queue animées.
// ZQSD / joystick : avancer et tourner · Maj : galop · Espace : sauter · R : changer de forme · E : descendre
import * as THREE from "three";
import { G, bus, damp } from "../core";
import { SEA } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type SteedForm = "eau" | "glace";

// ------------------------------------------------------------------ géométrie : corps « lofté » d'un seul tenant
interface Ring {
  c: THREE.Vector3;
  w: number;
  h: number;
}
/** Tube lisse le long d'une suite d'anneaux (centre, demi-largeur, demi-hauteur), fermé aux extrémités. */
function loft(rings: Ring[], seg = 28, belly = 0.9) {
  // lissage : on insère des anneaux interpolés (spline de Catmull-Rom)
  const pts = new THREE.CatmullRomCurve3(rings.map((r) => r.c), false, "centripetal");
  const N = rings.length * 4;
  const R: Ring[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const f = u * (rings.length - 1);
    const a = Math.floor(f),
      b = Math.min(rings.length - 1, a + 1),
      k = f - a;
    const s = k * k * (3 - 2 * k);
    R.push({ c: pts.getPoint(u), w: rings[a].w + (rings[b].w - rings[a].w) * s, h: rings[a].h + (rings[b].h - rings[a].h) * s });
  }
  const pos: number[] = [];
  const idx: number[] = [];
  const X = V3(1, 0, 0);
  for (let i = 0; i < R.length; i++) {
    const t = R[Math.min(R.length - 1, i + 1)].c.clone().sub(R[Math.max(0, i - 1)].c).normalize();
    const n = t.clone().cross(X).normalize();
    if (n.y < 0) n.negate();
    for (let j = 0; j <= seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const sy = Math.sin(th);
      const y = sy * R[i].h * (sy < 0 ? belly : 1);
      const x = Math.cos(th) * R[i].w * (1 + 0.06 * sy);
      pos.push(R[i].c.x + x, R[i].c.y + n.y * y, R[i].c.z + n.z * y);
    }
  }
  for (let i = 0; i < R.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j,
        b = a + seg + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  // bouchons
  for (const end of [0, R.length - 1]) {
    const ci = pos.length / 3;
    pos.push(R[end].c.x, R[end].c.y, R[end].c.z);
    for (let j = 0; j < seg; j++) {
      const a = end * (seg + 1) + j;
      if (end === 0) idx.push(ci, a + 1, a);
      else idx.push(ci, a, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Segment de jambe effilé (haut à y = 0, descend de len). */
function limb(r0: number, r1: number, len: number, bulge = 0) {
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    const r = r0 + (r1 - r0) * u + Math.sin(u * Math.PI) * bulge;
    prof.push(new THREE.Vector2(Math.max(0.005, r), -u * len));
  }
  prof.unshift(new THREE.Vector2(0.001, 0));
  prof.push(new THREE.Vector2(0.001, -len));
  return new THREE.LatheGeometry(prof.reverse(), 16);
}

// ------------------------------------------------------------------ matériaux
let flowTex: THREE.CanvasTexture | null = null;
/** carte de normales « eau qui coule » (bruit doux, raccordable) */
function flowNormals() {
  if (flowTex) return flowTex;
  const S = 128;
  const h = new Float32Array(S * S);
  for (let k = 0; k < 40; k++) {
    const cx = Math.random() * S,
      cy = Math.random() * S,
      r = 6 + Math.random() * 22,
      a = Math.random() * 2 - 1;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        let dx = Math.abs(x - cx),
          dy = Math.abs(y - cy);
        dx = Math.min(dx, S - dx);
        dy = Math.min(dy, S - dy);
        h[y * S + x] += a * Math.exp(-(dx * dx + dy * dy) / (r * r));
      }
  }
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  const img = c.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const hx = h[y * S + ((x + 1) % S)] - h[y * S + ((x - 1 + S) % S)];
      const hy = h[((y + 1) % S) * S + x] - h[((y - 1 + S) % S) * S + x];
      const n = V3(-hx * 2, -hy * 2, 1).normalize();
      const i = (y * S + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255;
      img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  flowTex = new THREE.CanvasTexture(cv);
  flowTex.wrapS = flowTex.wrapT = THREE.RepeatWrapping;
  flowTex.repeat.set(2, 2);
  return flowTex;
}
/** ajoute un liseré lumineux (effet de Fresnel) sur les bords, comme la lumière dans l'eau ou la glace */
function withRim(m: THREE.MeshPhysicalMaterial, rim: number, power: number) {
  const u = { uRim: { value: new THREE.Color(rim) }, uPow: { value: power } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim; uniform float uPow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += uRim * pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), uPow);");
  };
  m.customProgramCacheKey = () => "rim" + rim + power;
  return m;
}
let mats: Record<SteedForm, { body: THREE.MeshPhysicalMaterial; hoof: THREE.MeshPhysicalMaterial; eye: THREE.MeshStandardMaterial }> | null = null;
function M() {
  if (mats) return mats;
  const nm = flowNormals();
  mats = {
    eau: {
      body: withRim(new THREE.MeshPhysicalMaterial({ color: 0x1e9ec4, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.62, normalMap: nm, normalScale: new THREE.Vector2(0.9, 0.9), emissive: 0x0a5a7a, emissiveIntensity: 0.35, iridescence: 0.25, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false }), 0x9ff6ff, 2.2),
      hoof: withRim(new THREE.MeshPhysicalMaterial({ color: 0x5fd8f0, roughness: 0.05, transparent: true, opacity: 0.75, normalMap: nm, emissive: 0x2a9ac0, emissiveIntensity: 0.5 }), 0xdfffff, 2),
      eye: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb04a, emissiveIntensity: 2.4 })
    },
    glace: {
      body: withRim(new THREE.MeshPhysicalMaterial({ color: 0xb8d8ff, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.93, flatShading: true, emissive: 0x4a7ed8, emissiveIntensity: 0.3, iridescence: 0.7, iridescenceIOR: 1.35, envMapIntensity: 2 }), 0xeaf4ff, 3),
      hoof: withRim(new THREE.MeshPhysicalMaterial({ color: 0xf0d48a, roughness: 0.15, metalness: 0.6, clearcoat: 1, emissive: 0x6a4a10, emissiveIntensity: 0.2 }), 0xfff2c8, 3),
      eye: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x8fd8ff, emissiveIntensity: 2.6 })
    }
  };
  return mats;
}

// ------------------------------------------------------------------ modèle
interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  fet: THREE.Group;
  front: boolean;
  side: number;
  off: number;
}
class SteedModel {
  root = new THREE.Group();
  body = new THREE.Group();
  neck = new THREE.Group();
  head = new THREE.Group();
  tail: THREE.Group[] = [];
  legs: Leg[] = [];
  seat = new THREE.Object3D();
  meshes: { m: THREE.Mesh; kind: "body" | "hoof" | "eye" }[] = [];
  maneAnchors: THREE.Object3D[] = [];
  crystals = new THREE.Group();

  constructor() {
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, kind: "body" | "hoof" | "eye") => {
      const m = new THREE.Mesh(geo, M().eau[kind]);
      m.castShadow = true;
      parent.add(m);
      this.meshes.push({ m, kind });
      return m;
    };
    this.root.add(this.body);
    // tronc : croupe ronde, dos creusé, ventre, poitrail
    add(
      this.body,
      loft([
        { c: V3(0, 1.4, 1.2), w: 0.08, h: 0.08 },
        { c: V3(0, 1.43, 1.08), w: 0.28, h: 0.26 },
        { c: V3(0, 1.38, 0.88), w: 0.37, h: 0.38 },
        { c: V3(0, 1.31, 0.56), w: 0.35, h: 0.4 },
        { c: V3(0, 1.26, 0.2), w: 0.34, h: 0.41 },
        { c: V3(0, 1.27, -0.2), w: 0.345, h: 0.43 },
        { c: V3(0, 1.31, -0.52), w: 0.31, h: 0.43 },
        { c: V3(0, 1.31, -0.78), w: 0.26, h: 0.39 },
        { c: V3(0, 1.26, -0.96), w: 0.17, h: 0.28 },
        { c: V3(0, 1.22, -1.04), w: 0.06, h: 0.1 }
      ]),
      "body"
    );
    // encolure arquée
    this.neck.position.set(0, 1.5, -0.78);
    this.body.add(this.neck);
    add(
      this.neck,
      loft([
        { c: V3(0, -0.12, 0.12), w: 0.23, h: 0.36 },
        { c: V3(0, 0.12, -0.14), w: 0.19, h: 0.29 },
        { c: V3(0, 0.38, -0.32), w: 0.15, h: 0.22 },
        { c: V3(0, 0.66, -0.47), w: 0.12, h: 0.16 },
        { c: V3(0, 0.84, -0.54), w: 0.105, h: 0.135 }
      ]),
      "body"
    );
    // tête : front large, ganaches, chanfrein, bout du nez
    this.head.position.set(0, 0.86, -0.56);
    this.head.scale.setScalar(1.22);
    this.neck.add(this.head);
    add(
      this.head,
      loft([
        { c: V3(0, 0.02, 0.06), w: 0.09, h: 0.11 },
        { c: V3(0, -0.06, -0.06), w: 0.13, h: 0.16 },
        { c: V3(0, -0.2, -0.18), w: 0.11, h: 0.13 },
        { c: V3(0, -0.36, -0.29), w: 0.085, h: 0.1 },
        { c: V3(0, -0.5, -0.37), w: 0.08, h: 0.095 },
        { c: V3(0, -0.57, -0.41), w: 0.05, h: 0.06 }
      ]),
      "body"
    );
    for (const s of [-1, 1]) {
      const ear = add(this.head, new THREE.ConeGeometry(0.035, 0.15, 10), "body");
      ear.position.set(s * 0.065, 0.13, 0.06);
      ear.rotation.set(-0.25, 0, s * -0.2);
      ear.scale.set(1, 1, 0.6);
      const eye = add(this.head, new THREE.SphereGeometry(0.028, 14, 10), "eye");
      eye.position.set(s * 0.115, -0.05, -0.1);
      const nostril = add(this.head, new THREE.SphereGeometry(0.018, 10, 8), "hoof");
      nostril.position.set(s * 0.04, -0.52, -0.42);
    }
    // ancrages de la crinière le long de l'encolure + toupet
    for (let k = 0; k < 9; k++) {
      const a = new THREE.Object3D();
      const u = k / 8;
      a.position.set(0, -0.05 + u * 0.82 + Math.sin(u * Math.PI) * 0.08, 0.16 - u * 0.66);
      this.neck.add(a);
      this.maneAnchors.push(a);
    }
    // queue : chaîne de segments
    let parent: THREE.Object3D = this.body;
    const tailBase = V3(0, 1.42, 1.2);
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Group();
      if (k === 0) s.position.copy(tailBase);
      else s.position.set(0, -0.14, 0.02);
      s.rotation.x = k === 0 ? 0.6 : 0.12;
      parent.add(s);
      add(s, limb(0.05 - k * 0.006, 0.045 - k * 0.006, 0.16), "body");
      this.tail.push(s);
      parent = s;
    }
    // jambes : épaule / hanche → genou / jarret → boulet → sabot
    const mk = (x: number, z: number, front: boolean, side: number, off: number) => {
      const hip = new THREE.Group();
      hip.position.set(x, 1.06, z);
      this.body.add(hip);
      add(hip, limb(front ? 0.1 : 0.13, 0.065, 0.48, front ? 0.02 : 0.03), "body");
      const knee = new THREE.Group();
      knee.position.y = -0.48;
      hip.add(knee);
      add(knee, new THREE.SphereGeometry(0.062, 12, 10), "body");
      add(knee, limb(0.048, 0.042, 0.34), "body");
      const fet = new THREE.Group();
      fet.position.y = -0.34;
      knee.add(fet);
      add(fet, new THREE.SphereGeometry(0.052, 12, 10), "body");
      add(fet, limb(0.042, 0.045, 0.13), "body");
      const hoof = add(fet, new THREE.CylinderGeometry(0.055, 0.068, 0.1, 16), "hoof");
      hoof.position.y = -0.17;
      this.legs.push({ hip, knee, fet, front, side, off });
    };
    mk(-0.16, -0.72, true, -1, 0);
    mk(0.16, -0.72, true, 1, 0);
    mk(-0.18, 0.8, false, -1, 0);
    mk(0.18, 0.8, false, 1, 0);
    this.seat.position.set(0, 1.78, -0.25);
    this.body.add(this.seat);
    this.body.add(this.crystals);
    // crinière de cristaux (forme glace)
    const cg = new THREE.OctahedronGeometry(1, 0);
    this.maneAnchors.forEach((a, k) => {
      for (let j = 0; j < 2; j++) {
        const c = new THREE.Mesh(cg, M().glace.body);
        c.scale.set(0.03, 0.12 + (k % 3) * 0.03, 0.05);
        c.position.copy(a.position).add(V3(j ? 0.03 : -0.03, 0.06, 0.03));
        c.rotation.set(0.6, 0, j ? -0.3 : 0.3);
        this.neck.add(c);
        c.userData.ice = true;
        c.visible = false;
      }
    });
    for (let k = 0; k < 7; k++) {
      const c = new THREE.Mesh(cg, M().glace.body);
      c.scale.set(0.035, 0.2, 0.035);
      c.position.set(0, -0.05, 0);
      c.rotation.z = (k - 3) * 0.18;
      this.tail[Math.min(5, 1 + Math.floor(k / 2))].add(c);
      c.userData.ice = true;
      c.visible = false;
    }
  }

  setForm(f: SteedForm) {
    for (const { m, kind } of this.meshes) m.material = M()[f][kind];
    this.root.traverse((o) => o.userData.ice && (o.visible = f === "glace"));
  }

  /** gait : 0 arrêt, 1 pas, 2 trot, 3 galop ; ph = phase (radians) */
  animate(ph: number, gait: number, amt: number, t: number, turn: number) {
    const offs = gait >= 3 ? [0.45, 0.55, 0, 0.1] : gait === 2 ? [0, 0.5, 0.5, 0] : [0.25, 0.75, 0, 0.5];
    const A = gait >= 3 ? 0.62 : gait === 2 ? 0.42 : 0.3;
    this.legs.forEach((L, i) => {
      const p = ph + offs[i] * Math.PI * 2;
      const sw = Math.sin(p);
      const lift = Math.max(0, Math.sin(p + 0.7)); // phase de soutien → lever
      if (L.front) {
        L.hip.rotation.x = sw * A * amt;
        L.knee.rotation.x = -lift * (gait >= 3 ? 1.5 : 1.1) * amt;
        L.fet.rotation.x = lift * 0.6 * amt;
      } else {
        L.hip.rotation.x = -0.12 + sw * A * 0.9 * amt;
        L.knee.rotation.x = 0.18 + lift * (gait >= 3 ? 0.9 : 0.6) * amt;
        L.fet.rotation.x = -0.06 - lift * 0.7 * amt;
      }
    });
    // le corps : balancement, tangage au galop
    const bob = gait >= 3 ? Math.sin(ph) * 0.07 : Math.abs(Math.sin(ph * (gait === 2 ? 2 : 1))) * 0.03;
    this.body.position.y = bob * amt + Math.sin(t * 1.3) * 0.006;
    this.body.rotation.x = (gait >= 3 ? Math.sin(ph + 1.2) * 0.07 : 0) * amt;
    this.body.rotation.z = turn * 0.08;
    // encolure et tête : hochement, regard qui suit le virage
    this.neck.rotation.x = -0.05 + (gait >= 3 ? Math.sin(ph + 2.4) * 0.12 : Math.sin(ph * 2) * 0.05) * amt + Math.sin(t * 0.7) * 0.02;
    this.neck.rotation.y = turn * 0.25 + Math.sin(t * 0.4) * 0.05 * (1 - amt);
    this.head.rotation.x = 0.05 + Math.sin(t * 0.9) * 0.03;
    // oreilles et queue
    this.tail.forEach((s, k) => {
      s.rotation.z = Math.sin(t * 2.2 - k * 0.6) * (0.08 + k * 0.03) * (1 - amt * 0.5);
      if (k) s.rotation.x = 0.1 + amt * (gait >= 3 ? -0.18 : -0.05);
    });
  }
}

// ------------------------------------------------------------------ comportement
export class TideSteed {
  model: SteedModel | null = null;
  form: SteedForm = "eau";
  riding = false;
  /** galop verrouillé (bouton tactile) */
  gallop = false;
  private pos = V3();
  private vel = V3();
  private vy = 0;
  private yaw = 0;
  private speed = 0;
  private ph = 0;
  private t = 0;
  private camYaw = 0;
  private camPitch = -0.15;
  private turn = 0;
  private onGround = true;
  private hud!: HTMLElement;
  private foam!: THREE.Points;
  private fp: Float32Array = new Float32Array(0);
  private fv: Float32Array = new Float32Array(0);
  private fl: Float32Array = new Float32Array(0);
  private fi = 0;
  private prints: { m: THREE.Mesh; t: number }[] = [];
  private printAcc = 0;

  build() {
    this.hud = document.createElement("div");
    this.hud.className = "dragon-hud";
    this.hud.hidden = true;
    document.body.appendChild(this.hud);
    const N = 700;
    this.fp = new Float32Array(N * 3).fill(-99999);
    this.fv = new Float32Array(N * 3);
    this.fl = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.fp, 3));
    const sprite = (() => {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 64;
      const c = cv.getContext("2d")!;
      const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.4, "rgba(200,250,255,0.6)");
      gr.addColorStop(1, "rgba(150,230,255,0)");
      c.fillStyle = gr;
      c.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    this.foam = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8fbff, size: 0.13, map: sprite, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.foam.frustumCulled = false;
    G.scene.add(this.foam);
    G.palace.updaters.push((dt) => this.update(dt));
    G.interact.add({
      id: "tide-steed",
      pos: () => this.pos.clone().add(V3(0, 0.6, 0)),
      radius: 3.4,
      enabled: () => !!this.model && !this.riding,
      label: () => `Monter sur Écume (${this.form === "eau" ? "eau" : "glace"})`,
      action: () => bus.emit("toast", { text: this.mount() })
    });
  }

  private emit(p: THREE.Vector3, v: THREE.Vector3, life: number) {
    const k = this.fi;
    this.fi = (this.fi + 1) % this.fl.length;
    this.fp.set([p.x, p.y, p.z], k * 3);
    this.fv.set([v.x, v.y, v.z], k * 3);
    this.fl[k] = life;
  }

  /** fait apparaître Écume à côté du joueur (dans un tourbillon d'eau ou de givre) */
  summon(form?: SteedForm) {
    if (form) this.form = form;
    if (!this.model) {
      this.model = new SteedModel();
      G.scene.add(this.model.root);
    }
    this.model.setForm(this.form);
    const pl = G.player;
    const side = V3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
    this.pos.copy(pl.position).addScaledVector(side, 2.6).addScaledVector(pl.forward(), 1.5);
    this.pos.y = this.groundAt(this.pos.x, this.pos.z, pl.position.y + 2);
    this.yaw = pl.yaw;
    this.model.root.position.copy(this.pos);
    this.model.root.rotation.y = this.yaw;
    this.model.root.scale.setScalar(0.01);
    (this.model.root.userData as any).appear = 0;
    for (let k = 0; k < 160; k++) {
      const a = Math.random() * Math.PI * 2;
      this.emit(this.pos.clone().add(V3(Math.cos(a) * 1.2, Math.random() * 2.2, Math.sin(a) * 1.2)), V3(-Math.sin(a) * 2, 1 + Math.random() * 2, Math.cos(a) * 2), 1 + Math.random());
    }
    G.audio.whoosh(1.2, this.form === "eau" ? 200 : 1200, this.form === "eau" ? 900 : 3000, 0.1);
    return this.form === "eau" ? "🌊 Écume, le destrier des marées, surgit de l'eau ! Approche-toi : E pour monter. R : forme de glace." : "🧊 Écume apparaît, sculpté dans la glace ! E pour monter. R : forme d'eau.";
  }

  setForm(f: SteedForm) {
    this.form = f;
    if (!this.model) return this.summon(f);
    this.model.setForm(f);
    for (let k = 0; k < 220; k++) this.emit(this.pos.clone().add(V3((Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.8, (Math.random() - 0.5) * 2.6)), V3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3), 0.8 + Math.random() * 0.8);
    if (f === "glace") [1568, 2093, 2637].forEach((q, i) => setTimeout(() => G.audio.tone(q, 0.3, "triangle", 0.05), i * 80));
    else G.audio.whoosh(0.9, 300, 1200, 0.1);
    bus.emit("toast", { text: f === "glace" ? "🧊 Écume se fige en cristal solide !" : "🌊 Écume redevient eau vivante !" });
    return f === "glace" ? "🧊 Forme de glace." : "🌊 Forme d'eau.";
  }

  mount() {
    if (!this.model) this.summon();
    if (G.mode !== "foot") return "Descends d'abord de ton véhicule.";
    G.flight?.active && G.flight.toggle(false);
    this.riding = true;
    this.camYaw = this.yaw;
    G.mode = "ride" as any;
    bus.emit("mode");
    this.hud.hidden = false;
    G.audio.tone(330, 0.2, "triangle", 0.05, 440);
    return "🐎 En selle sur Écume ! ZQSD / joystick : avancer et tourner · Maj : galop · Espace : sauter · R : eau ↔ glace · E : descendre.";
  }

  dismount() {
    if (!this.riding) return;
    this.riding = false;
    G.mode = "foot";
    const side = V3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const p = this.pos.clone().addScaledVector(side, -1.4);
    p.y = this.groundAt(p.x, p.z, this.pos.y + 2);
    G.player.teleport(p, this.yaw);
    for (const L of [G.player.body.legL, G.player.body.legR]) L.upper.rotation.z = 0;
    this.hud.hidden = true;
    bus.emit("mode");
  }

  private groundAt(x: number, z: number, feet: number) {
    let y = G.physics.ground(x, feet, z, 0.9, 0.5).y;
    // forme d'eau : galope à la surface de la mer · forme de glace : la mer gèle sous ses sabots
    if (G.physics.terrain(x, z) < SEA && y < SEA + 0.12) y = SEA + 0.12;
    return y;
  }

  private update(dt: number) {
    this.t += dt;
    // écume / éclats
    for (let k = 0; k < this.fl.length; k++) {
      if (this.fl[k] <= 0) continue;
      this.fl[k] -= dt;
      if (this.fl[k] <= 0) {
        this.fp[k * 3 + 1] = -99999;
        continue;
      }
      this.fv[k * 3 + 1] -= dt * (this.form === "eau" ? 3 : 1);
      for (let a = 0; a < 3; a++) this.fp[k * 3 + a] += this.fv[k * 3 + a] * dt;
    }
    (this.foam.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.foam.material as THREE.PointsMaterial).color.setHex(this.form === "eau" ? 0xd8fbff : 0xeef6ff);
    for (const p of this.prints) {
      p.t += dt;
      (p.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - p.t / 30));
    }
    this.prints = this.prints.filter((p) => (p.t < 30 ? true : (G.scene.remove(p.m), false)));
    const m = this.model;
    if (!m) return;
    const ap = (m.root.userData as any).appear;
    if (ap !== undefined && ap < 1) {
      (m.root.userData as any).appear = Math.min(1, ap + dt * 1.4);
      const e = 1 - Math.pow(1 - (m.root.userData as any).appear, 3);
      m.root.scale.setScalar(Math.max(0.01, e));
    }
    // texture d'eau qui coule
    const nm = flowNormals();
    nm.offset.set(this.t * 0.05, -this.t * 0.18);

    const inp = G.input;
    const pl = G.player;
    let fwdIn = 0,
      sideIn = 0,
      fast = false;
    if (this.riding) {
      const look = inp.consumeMouse();
      this.camYaw -= look.x;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - look.y, -0.9, 0.5);
      fwdIn = inp.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]) - inp.touchMove.y;
      sideIn = inp.axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]) + inp.touchMove.x;
      fast = this.gallop || inp.down("ShiftLeft", "ShiftRight", "TouchRun");
      if (inp.hit("KeyR")) this.setForm(this.form === "eau" ? "glace" : "eau");
      if (inp.hit("Space", "TouchJump") && this.onGround) {
        this.vy = 6.5;
        this.onGround = false;
      }
      if (inp.hit("KeyE", "KeyK")) {
        this.dismount();
        return;
      }
    }
    // vitesse : pas 1,8 m/s · trot 4,5 · galop 13 (Maj) ; la souris oriente le cheval
    const target = fwdIn > 0 ? (fast ? 14 : 4.6) : fwdIn < 0 ? -1.4 : 0;
    this.speed = damp(this.speed, target, fast ? 1.4 : 2.2, dt);
    let dyaw = 0;
    if (this.riding) {
      const want = this.camYaw - sideIn * 0.6;
      dyaw = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      const rate = 1.6 + 1.2 * Math.min(1, Math.abs(this.speed) / 6);
      this.yaw += THREE.MathUtils.clamp(dyaw, -rate * dt, rate * dt);
      this.camYaw -= sideIn * dt * 1.4;
    }
    this.turn = damp(this.turn, THREE.MathUtils.clamp(dyaw * 2, -1, 1), 4, dt);
    const fwd = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.vel.copy(fwd).multiplyScalar(this.speed);
    const np = this.pos.clone().addScaledVector(this.vel, dt);
    G.physics.resolve(np, 0.8, 1.9);
    this.pos.x = np.x;
    this.pos.z = np.z;
    const gy = this.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.9);
    this.vy -= 22 * dt;
    this.pos.y += this.vy * dt;
    if (this.pos.y <= gy) {
      if (!this.onGround && this.vy < -4) for (let k = 0; k < 40; k++) this.emit(this.pos.clone().add(V3((Math.random() - 0.5) * 1.5, 0.1, (Math.random() - 0.5) * 2)), V3((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3), 0.8);
      this.pos.y = gy;
      this.vy = 0;
      this.onGround = true;
    } else if (this.pos.y - gy > 0.3) this.onGround = false;
    const sp = Math.abs(this.speed);
    const gait = sp < 0.2 ? 0 : sp < 3 ? 1 : sp < 8 ? 2 : 3;
    const freq = gait >= 3 ? 2.1 : gait === 2 ? 1.45 : 0.95;
    this.ph += dt * Math.PI * 2 * (gait ? freq * Math.min(1.25, 0.55 + sp / (gait >= 3 ? 13 : gait === 2 ? 4.6 : 1.8) * 0.45) : 0);
    const amt = gait === 0 ? 0 : Math.min(1, sp / 1.2);
    m.root.position.copy(this.pos);
    m.root.rotation.set(0, this.yaw, 0);
    m.animate(this.ph, gait, this.onGround ? amt : 0.4, this.t, this.turn);
    // crinière et queue d'écume (forme eau) · paillettes (forme glace)
    const wantFoam = this.form === "eau" ? 3 + sp * 0.6 : 1 + sp * 0.15;
    for (let k = 0; k < wantFoam * dt * 30; k++) {
      const a = m.maneAnchors[Math.floor(Math.random() * m.maneAnchors.length)].getWorldPosition(V3());
      this.emit(a.add(V3((Math.random() - 0.5) * 0.08, 0.05, (Math.random() - 0.5) * 0.08)), fwd.clone().multiplyScalar(-1.2 - sp * 0.5).add(V3((Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.4)), 0.5 + Math.random() * 0.5);
      if (this.form === "eau" && Math.random() < 0.5) {
        const tp = m.tail[2 + Math.floor(Math.random() * 4)].getWorldPosition(V3());
        this.emit(tp, fwd.clone().multiplyScalar(-1 - sp * 0.4).add(V3(0, -0.4, 0)), 0.6);
      }
    }
    // sabots : éclaboussures sur la mer, empreintes de givre
    const onSea = G.physics.terrain(this.pos.x, this.pos.z) < SEA && this.pos.y < SEA + 0.2;
    if (gait && this.onGround) {
      if (onSea && Math.random() < dt * (6 + sp * 2))
        for (let k = 0; k < 6; k++) this.emit(this.pos.clone().add(V3((Math.random() - 0.5) * 0.8, 0.05, (Math.random() - 0.5) * 1.6)), V3((Math.random() - 0.5) * 2, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 2).addScaledVector(fwd, -sp * 0.2), 0.7);
      this.printAcc += sp * dt;
      if (this.form === "glace" && this.printAcc > 1.1) {
        this.printAcc = 0;
        const pm = new THREE.Mesh(new THREE.CircleGeometry(onSea ? 0.9 : 0.35, 6), new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        pm.rotation.x = -Math.PI / 2;
        pm.position.copy(this.pos).add(V3(0, 0.03, 0));
        G.scene.add(pm);
        this.prints.push({ m: pm, t: 0 });
      }
    }
    if (this.riding) {
      // cavalier : jambes de part et d'autre du dos
      const seat = m.seat.getWorldPosition(V3());
      pl.position.copy(seat).add(V3(0, -0.5, 0));
      pl.yaw = this.yaw;
      pl.body.root.position.copy(pl.position);
      pl.body.root.rotation.set(0, this.yaw, 0);
      pl.body.animate(dt, 0, false, true);
      pl.body.legL.upper.rotation.set(0.55, 0, -0.42);
      pl.body.legR.upper.rotation.set(0.55, 0, 0.42);
      pl.body.legL.lower.rotation.x = pl.body.legR.lower.rotation.x = -0.75;
      pl.body.armL.upper.rotation.x = pl.body.armR.upper.rotation.x = -0.55;
      // caméra derrière le cheval
      const cy = this.camYaw;
      const d = 5.2 + sp * 0.08;
      const cdir = V3(-Math.sin(cy) * Math.cos(this.camPitch), Math.sin(this.camPitch), -Math.cos(cy) * Math.cos(this.camPitch));
      const cam = G.camera;
      cam.position.copy(seat).addScaledVector(cdir, -d).add(V3(0, 0.9, 0));
      const floor = this.groundAt(cam.position.x, cam.position.z, cam.position.y + 2) + 0.4;
      if (cam.position.y < floor) cam.position.y = floor;
      cam.lookAt(seat.clone().addScaledVector(cdir, 6).add(V3(0, 0.3, 0)));
      this.hud.innerHTML = `🐎 <b>Écume</b> · ${this.form === "eau" ? "🌊 eau" : "🧊 glace"} · ${["à l'arrêt", "pas", "trot", "galop"][gait]} · ${Math.round(sp * 3.6)} km/h · R : changer de forme · E : descendre`;
    } else if (G.mode === "foot" && this.pos.distanceTo(pl.position) > 6) {
      // compagnon : trotte vers toi quand tu t'éloignes
      const to = pl.position.clone().sub(this.pos);
      to.y = 0;
      const want = Math.atan2(-to.x, -to.z);
      const dy2 = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += THREE.MathUtils.clamp(dy2, -2 * dt, 2 * dt);
      this.speed = damp(this.speed, to.length() > 25 ? 12 : 4, 2, dt);
      if (to.length() > 400) this.summon();
    }
  }
}
