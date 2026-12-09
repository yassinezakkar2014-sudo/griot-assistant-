// DRAGONS À CHEVAUCHER : au Nid des dragons, on choisit un œuf (Feu, Glace, Or, Émeraude, Ombre),
// il éclot, le bébé dragon te suit partout et GRANDIT avec le temps passé ensemble (niveaux 1 à 5).
// Dès le niveau 2 on peut monter sur son dos (touche K) : ZQSD / souris pour diriger, Espace / C pour
// monter / descendre, Maj pour foncer, F ou clic pour cracher du feu (sur les cibles d'entraînement).
import * as THREE from "three";
import { G, bus, damp } from "../core";
import { findFree, imperialCands } from "./spots";
import { DOMAIN_SLOTS } from "../world/imperialdomain";
import { dotTex } from "./desert";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type DragonKind = "feu" | "glace" | "or" | "emeraude" | "ombre";
export const DRAGON_KINDS: Record<DragonKind, { name: string; icon: string; body: number; belly: number; wing: number; eye: number; breath: number }> = {
  feu: { name: "Dragon de Feu", icon: "🔥", body: 0xb0201a, belly: 0xf0a040, wing: 0xd0402a, eye: 0xffd040, breath: 0xff7a1a },
  glace: { name: "Dragon de Glace", icon: "❄️", body: 0x5aa8e0, belly: 0xe0f4ff, wing: 0x9ad8ff, eye: 0xc8f4ff, breath: 0x9fe8ff },
  or: { name: "Dragon d'Or", icon: "👑", body: 0xc89a2a, belly: 0xfff0b0, wing: 0xe8c050, eye: 0xff4020, breath: 0xffd84a },
  emeraude: { name: "Dragon Émeraude", icon: "💚", body: 0x1a8a4a, belly: 0xb8f0a0, wing: 0x3ac87a, eye: 0xf0ff60, breath: 0x7affa0 },
  ombre: { name: "Dragon d'Ombre", icon: "🌑", body: 0x2a1e3a, belly: 0x6a4a8a, wing: 0x4a2a6a, eye: 0xc060ff, breath: 0xb070ff }
};
const KINDS = Object.keys(DRAGON_KINDS) as DragonKind[];
const LEVEL_XP = [0, 60, 240, 600, 1200]; // secondes passées ensemble

function scaleTex(base: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const col = new THREE.Color(base);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const cx = x * 16 + (y % 2) * 8,
        cy = y * 16;
      const g = ctx.createRadialGradient(cx, cy + 4, 1, cx, cy + 6, 11);
      g.addColorStop(0, "rgba(255,255,255,.22)");
      g.addColorStop(0.7, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.35)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

/** modèle de dragon procédural (longueur ≈ 9 m à l'échelle 1) */
export class DragonModel {
  root = new THREE.Group();
  body = new THREE.Group();
  wings: THREE.Group[] = [];
  neck: THREE.Object3D[] = [];
  head = new THREE.Group();
  jaw!: THREE.Mesh;
  tail: THREE.Object3D[] = [];
  legs: THREE.Object3D[] = [];
  mouth = new THREE.Object3D();
  seat = new THREE.Object3D();
  constructor(public kind: DragonKind) {
    const d = DRAGON_KINDS[kind];
    const skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: scaleTex(d.body), roughness: 0.42, metalness: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: new THREE.Color(d.wing) });
    const belly = new THREE.MeshStandardMaterial({ color: d.belly, roughness: 0.6 });
    const horn = new THREE.MeshStandardMaterial({ color: 0xf2e8d0, roughness: 0.35 });
    const wingM = new THREE.MeshStandardMaterial({ color: d.wing, roughness: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 0.92, emissive: d.wing, emissiveIntensity: 0.08 });
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: d.eye, emissiveIntensity: 2.4 });
    const r = this.root;
    r.add(this.body);
    // torse
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skin);
    torso.scale.set(1.15, 1.05, 2.3);
    torso.position.y = 2.2;
    this.body.add(torso);
    const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), belly);
    bel.scale.set(0.95, 0.8, 2.05);
    bel.position.set(0, 1.95, 0.05);
    this.body.add(bel);
    // crêtes dorsales
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55 - Math.abs(i - 3) * 0.04, 6), horn);
      s.position.set(0, 3.2 - Math.abs(i - 4) * 0.06, -1.9 + i * 0.45);
      s.rotation.x = 0.35;
      this.body.add(s);
    }
    // cou (vers l'avant = -z)
    let prev: THREE.Object3D = this.body;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 2.6 : 0.42, i === 0 ? -2.0 : -0.42);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.62 - i * 0.06, 20, 14), skin);
      m.scale.set(1, 1, 1.3);
      seg.add(m);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6), horn);
      sp.position.set(0, 0.55 - i * 0.05, 0);
      sp.rotation.x = 0.4;
      seg.add(sp);
      seg.rotation.x = -0.25;
      prev.add(seg);
      this.neck.push(seg);
      prev = seg;
    }
    // tête
    this.head.position.set(0, 0.3, -0.55);
    prev.add(this.head);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), skin);
    skull.scale.set(1, 0.85, 1.2);
    this.head.add(skull);
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.2, 16).rotateX(Math.PI / 2), skin);
    snout.position.set(0, -0.05, -0.9);
    this.head.add(snout);
    this.jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 1.1, 14).rotateX(Math.PI / 2), belly);
    this.jaw.position.set(0, -0.32, -0.75);
    this.head.add(this.jaw);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), eyeM);
      eye.scale.set(1, 0.6, 1.2);
      eye.position.set(s * 0.36, 0.2, -0.38);
      this.head.add(eye);
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 8), horn);
      h1.position.set(s * 0.3, 0.5, 0.35);
      h1.rotation.x = 0.9;
      h1.rotation.z = -s * 0.25;
      this.head.add(h1);
      const nos = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x110000 }));
      nos.position.set(s * 0.12, 0.12, -1.48);
      this.head.add(nos);
    }
    this.mouth.position.set(0, -0.2, -1.6);
    this.head.add(this.mouth);
    // queue (vers l'arrière = +z)
    prev = this.body;
    for (let i = 0; i < 9; i++) {
      const seg = new THREE.Group();
      seg.position.set(0, i === 0 ? 2.1 : 0, i === 0 ? 2.2 : 0.55);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.55 - i * 0.055, 16, 12), skin);
      m.scale.set(1, 0.9, 1.35);
      seg.add(m);
      seg.rotation.x = i === 0 ? 0.25 : 0.04;
      prev.add(seg);
      this.tail.push(seg);
      prev = seg;
    }
    const spade = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4).rotateX(Math.PI / 2), horn);
    spade.position.z = 0.5;
    spade.scale.set(1, 0.3, 1);
    prev.add(spade);
    // pattes
    for (const [x, z] of [
      [-0.8, -1.3],
      [0.8, -1.3],
      [-0.85, 1.4],
      [0.85, 1.4]
    ]) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.8, z);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 1.3, 12), skin);
      th.position.y = -0.6;
      leg.add(th);
      const ft = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), skin);
      ft.scale.set(1, 0.55, 1.4);
      ft.position.set(0, -1.3, -0.15);
      leg.add(ft);
      for (const c of [-0.14, 0, 0.14]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6).rotateX(-Math.PI / 2), horn);
        claw.position.set(c, -1.36, -0.5);
        leg.add(claw);
      }
      this.body.add(leg);
      this.legs.push(leg);
    }
    // ailes (membrane + os)
    for (const s of [-1, 1]) {
      const w = new THREE.Group();
      w.position.set(s * 0.9, 2.9, -0.6);
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(2.2, 0.9);
      shape.lineTo(4.6, 1.3);
      shape.lineTo(6.2, 0.5);
      shape.quadraticCurveTo(5.4, -0.4, 5.2, -1.6);
      shape.quadraticCurveTo(4.3, -0.9, 3.6, -2.4);
      shape.quadraticCurveTo(2.7, -1.4, 2.0, -2.8);
      shape.quadraticCurveTo(1.2, -1.6, 0, -2.2);
      shape.lineTo(0, 0);
      const mem = new THREE.Mesh(new THREE.ShapeGeometry(shape, 12).rotateX(-Math.PI / 2), wingM);
      mem.scale.x = s;
      w.add(mem);
      for (const [x2, z2] of [
        [6.2, -0.5],
        [5.2, 1.6],
        [3.6, 2.4],
        [2.0, 2.8]
      ]) {
        const len = Math.hypot(x2, z2);
        const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, len, 6), skin);
        bone.position.set((s * x2) / 2, 0.02, z2 / 2);
        bone.rotation.z = (-s * Math.PI) / 2;
        bone.rotation.y = s * Math.atan2(z2, x2);
        w.add(bone);
      }
      this.body.add(w);
      this.wings.push(w);
    }
    this.seat.position.set(0, 3.35, -0.6);
    this.body.add(this.seat);
    // selle royale
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.2), new THREE.MeshStandardMaterial({ color: 0x5a1a10, roughness: 0.5 }));
    saddle.position.set(0, 3.18, -0.6);
    this.body.add(saddle);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.06, 1.24), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 }));
    trim.position.set(0, 3.27, -0.6);
    this.body.add(trim);
    r.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
  }

  /** animation : battements d'ailes, queue qui ondule, cou, pattes */
  animate(t: number, flap: number, glide: number, walk: number) {
    for (const w of this.wings) {
      const s = Math.sign(w.position.x);
      w.rotation.z = s * (Math.sin(t * (4 + flap * 4)) * (0.15 + flap * 0.6) + 0.15 - glide * 0.1);
      w.rotation.y = -s * (0.2 - glide * 0.15) - (1 - Math.min(1, flap + glide)) * s * 0.9; // ailes repliées au sol
    }
    this.tail.forEach((seg, i) => (seg.rotation.y = Math.sin(t * 2 - i * 0.5) * 0.12));
    this.neck.forEach((seg, i) => (seg.rotation.y = Math.sin(t * 0.8 - i * 0.4) * 0.05));
    this.legs.forEach((l, i) => (l.rotation.x = walk ? Math.sin(t * 8 + (i % 2 === (i < 2 ? 0 : 1) ? 0 : Math.PI)) * 0.5 * walk : flap > 0.2 ? 0.6 : 0));
    this.body.position.y = Math.sin(t * (2 + flap * 3)) * 0.08 * (flap + glide);
  }
}

export class Dragons {
  kind: DragonKind | null = null;
  xp = 0;
  riding = false;
  model: DragonModel | null = null;
  nest = new THREE.Vector3();
  private eggs: { g: THREE.Mesh; kind: DragonKind }[] = [];
  private hatching: { egg: THREE.Mesh; t: number; kind: DragonKind } | null = null;
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private bank = 0;
  private camYaw = 0;
  private camPitch = -0.2;
  private t = 0;
  private fire!: THREE.Points;
  private fireData: { p: THREE.Vector3; v: THREE.Vector3; life: number }[] = [];
  private fireCool = 0;
  private hud!: HTMLElement;

  level() {
    let l = 1;
    for (let i = 0; i < LEVEL_XP.length; i++) if (this.xp >= LEVEL_XP[i]) l = i + 1;
    return l;
  }
  private scale() {
    return [0.22, 0.45, 0.65, 0.85, 1.05][this.level() - 1];
  }

  build() {
    try {
      const s = JSON.parse(localStorage.getItem("griot-dragon") || "null");
      if (s && KINDS.includes(s.kind)) (this.kind = s.kind), (this.xp = +s.xp || 0);
    } catch {}
    // Nid des dragons : sur le plateau impérial, à l'ouest de l'entrée
    this.nest.copy(findFree([DOMAIN_SLOTS.nest.clone(), ...imperialCands([-330, 300], [-250, -150], [400, 250])], 18, 18));
    const rock = new THREE.MeshStandardMaterial({ color: 0x6a5a4a, roughness: 0.9 });
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 1.6, 40), rock);
    base.position.set(this.nest.x, this.nest.y + 0.8, this.nest.z);
    g.add(base);
    G.physics.addBox({ x: this.nest.x - 12, y: this.nest.y - 2, z: this.nest.z - 12 }, { x: this.nest.x + 12, y: this.nest.y + 1.6, z: this.nest.z + 12 }, "dragon-nest");
    const straw = new THREE.Mesh(new THREE.TorusGeometry(9, 0.8, 10, 48), new THREE.MeshStandardMaterial({ color: 0xb89a5a, roughness: 1 }));
    straw.rotation.x = Math.PI / 2;
    straw.position.set(this.nest.x, this.nest.y + 1.75, this.nest.z);
    g.add(straw);
    const rune = new THREE.Mesh(new THREE.RingGeometry(10.5, 11.2, 64), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    rune.rotation.x = -Math.PI / 2;
    rune.position.set(this.nest.x, this.nest.y + 1.65, this.nest.z);
    g.add(rune);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4 + (i % 3), 1.4), rock);
      st.position.set(this.nest.x + Math.cos(a) * 15.5, this.nest.y + 2.2, this.nest.z + Math.sin(a) * 15.5);
      st.rotation.y = a;
      g.add(st);
    }
    KINDS.forEach((k, i) => {
      const a = (i / KINDS.length) * Math.PI * 2;
      const d = DRAGON_KINDS[k];
      const egg = new THREE.Mesh(
        new THREE.SphereGeometry(0.9, 28, 20),
        new THREE.MeshPhysicalMaterial({ color: d.body, roughness: 0.25, metalness: 0.4, clearcoat: 1, emissive: d.breath, emissiveIntensity: 0.18, map: scaleTex(d.body) })
      );
      egg.scale.set(1, 1.35, 1);
      egg.position.set(this.nest.x + Math.cos(a) * 5, this.nest.y + 2.8, this.nest.z + Math.sin(a) * 5);
      egg.userData.base = egg.position.clone();
      g.add(egg);
      this.eggs.push({ g: egg, kind: k });
      G.interact.add({
        id: "dragon-egg-" + k,
        pos: egg.position,
        radius: 3,
        enabled: () => G.mode === "foot" && !this.hatching,
        label: () => (this.kind === k ? `${d.icon} Ton ${d.name} (niv. ${this.level()})` : `🥚 Faire éclore l'œuf : ${d.icon} ${d.name}`),
        action: () => this.hatch(k)
      });
    });
    g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true) : 0));
    G.scene.add(g);
    G.world.markers.push({ id: "dragons", name: "Nid des dragons", pos: this.nest.clone(), icon: "🐉", visible: () => true });
    // souffle de feu
    const N = 400;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3).fill(-1e5), 3));
    this.fire = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xff7a1a, size: 0.9, map: dotTex(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.fire.frustumCulled = false;
    G.scene.add(this.fire);
    for (let i = 0; i < N; i++) this.fireData.push({ p: V3(0, -1e5, 0), v: V3(), life: 0 });
    this.hud = document.createElement("div");
    this.hud.className = "dragon-hud";
    this.hud.hidden = true;
    document.body.appendChild(this.hud);
    if (this.kind) this.spawn();
    G.palace.updaters.push((dt) => this.update(dt));
  }

  private save() {
    try {
      localStorage.setItem("griot-dragon", JSON.stringify({ kind: this.kind, xp: Math.round(this.xp) }));
    } catch {}
  }

  private spawn() {
    if (this.model) G.scene.remove(this.model.root);
    this.model = new DragonModel(this.kind!);
    this.model.root.scale.setScalar(this.scale());
    this.pos.copy(G.player.position).add(V3(3, 2, 3));
    this.model.root.position.copy(this.pos);
    G.scene.add(this.model.root);
    (this.fire.material as THREE.PointsMaterial).color.setHex(DRAGON_KINDS[this.kind!].breath);
  }

  hatch(k: DragonKind) {
    if (this.kind === k && this.model) return bus.emit("toast", { text: `${DRAGON_KINDS[k].icon} Ton ${DRAGON_KINDS[k].name} est déjà là ! Niveau ${this.level()} — ${this.level() >= 2 ? "K pour le chevaucher." : "passe du temps avec lui pour qu'il grandisse."}` });
    if (this.riding) this.dismount();
    const egg = this.eggs.find((e) => e.kind === k)!;
    this.hatching = { egg: egg.g, t: 0, kind: k };
    bus.emit("toast", { text: `🥚 L'œuf ${DRAGON_KINDS[k].icon} tremble… il va éclore !` });
    G.audio.tone(220, 0.4, "triangle", 0.06, 440);
  }

  /** commande (voix / menu) : monter ou descendre */
  toggleRide() {
    if (this.riding) return this.dismount();
    if (!this.model) return bus.emit("toast", { text: "🐉 Tu n'as pas encore de dragon : va au Nid des dragons (carte 🐉) pour faire éclore un œuf.", kind: "warn" });
    if (this.level() < 2) return bus.emit("toast", { text: `🐣 Ton dragon est encore un bébé (niv. 1). Reste avec lui encore ${Math.ceil((LEVEL_XP[1] - this.xp) / 60)} min pour pouvoir le chevaucher.` });
    if (G.mode !== "foot") return bus.emit("toast", { text: "Descends d'abord de ton véhicule.", kind: "warn" });
    G.flight?.active && G.flight.toggle(false);
    this.riding = true;
    this.pos.copy(G.player.position).add(V3(0, 0.5, 0));
    this.yaw = G.player.yaw;
    this.camYaw = this.yaw;
    this.vel.set(0, 6, 0);
    G.mode = "ride" as any;
    bus.emit("mode");
    this.hud.hidden = false;
    bus.emit("toast", { text: `🐉 En selle ! ZQSD / souris : diriger · Espace / C : monter / descendre · Maj : foncer · F ou clic : souffle · K ou E : descendre` });
    G.audio.whoosh(1, 200, 1400, 0.12);
  }

  dismount() {
    if (!this.riding) return;
    this.riding = false;
    G.mode = "foot";
    const ground = G.physics.ground(this.pos.x, this.pos.y + 2, this.pos.z, 400).y;
    G.player.teleport(V3(this.pos.x + 3, Math.max(ground, this.pos.y - 30) + 0.2, this.pos.z), this.yaw);
    this.hud.hidden = true;
    bus.emit("mode");
  }

  private breathe(dt: number) {
    if (!this.model) return;
    this.fireCool -= dt;
    const m = this.model;
    const mouth = m.mouth.getWorldPosition(V3());
    const dir = V3(0, 0, -1).applyQuaternion(m.head.getWorldQuaternion(new THREE.Quaternion())).normalize();
    for (let k = 0; k < 14; k++) {
      const f = this.fireData.find((x) => x.life <= 0);
      if (!f) break;
      f.p.copy(mouth);
      f.v.copy(dir).multiplyScalar(30 + Math.random() * 15).add(V3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6)).add(this.vel);
      f.life = 0.6 + Math.random() * 0.3;
    }
    if (this.fireCool <= 0) {
      this.fireCool = 0.25;
      for (let d = 6; d <= 26; d += 5) G.combat?.damageArea(mouth.clone().addScaledVector(dir, d * this.scale()), 4);
      G.audio.whoosh(0.3, 120, 600, 0.06);
    }
    m.jaw.rotation.x = 0.5;
  }

  private update(dt: number) {
    this.t += dt;
    // œufs qui brillent doucement / éclosion
    for (const e of this.eggs) {
      if (this.hatching?.egg === e.g) continue;
      e.g.position.y = e.g.userData.base.y + Math.sin(this.t * 1.5 + e.g.position.x) * 0.08;
      e.g.rotation.y += dt * 0.3;
    }
    if (this.hatching) {
      const h = this.hatching;
      h.t += dt;
      h.egg.rotation.z = Math.sin(h.t * 30) * 0.2 * Math.min(1, h.t);
      h.egg.scale.setScalar(1 + h.t * 0.1).y *= 1.35;
      if (h.t > 2.2) {
        h.egg.rotation.z = 0;
        h.egg.scale.set(1, 1.35, 1);
        this.kind = h.kind;
        this.xp = 0;
        this.hatching = null;
        this.spawn();
        this.pos.copy(h.egg.position);
        this.save();
        G.audio.tone(523, 0.5, "sine", 0.08, 1046);
        bus.emit("toast", { text: `🐣 Un bébé ${DRAGON_KINDS[h.kind].name} est né ! Il te suit partout et grandit avec toi (niveau 2 → tu peux le chevaucher avec K).` });
      }
    }
    if (!this.model) return;
    const m = this.model;
    const pl = G.player;
    // croissance
    const before = this.level();
    this.xp += dt * (this.riding ? 2 : 1);
    if (this.level() !== before) {
      bus.emit("toast", { text: `🐉 Ton ${DRAGON_KINDS[this.kind!].name} a grandi : niveau ${this.level()} !${this.level() === 2 ? " Tu peux maintenant le chevaucher (K)." : ""}` });
      this.save();
    }
    if (Math.floor(this.t) % 20 === 0 && Math.floor(this.t - dt) % 20 !== 0) this.save();
    const sc = damp(m.root.scale.x, this.scale(), 1, dt);
    m.root.scale.setScalar(sc);
    m.jaw.rotation.x = damp(m.jaw.rotation.x, 0, 6, dt);
    if (G.mode === "foot" && G.input.hit("KeyK")) this.toggleRide();

    if (this.riding) {
      const inp = G.input;
      const look = inp.consumeMouse();
      this.camYaw -= look.x;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch - look.y, -1.2, 0.8);
      const fwdIn = inp.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]) - inp.touchMove.y;
      const sideIn = inp.axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]) + inp.touchMove.x;
      const up = inp.down("Space", "TouchJump") ? 1 : inp.down("KeyC", "TouchDown") ? -1 : 0;
      const fast = inp.down("ShiftLeft", "ShiftRight", "TouchRun");
      const speed = (fast ? 70 : 32) * (0.6 + this.level() * 0.12);
      // le dragon s'aligne sur la caméra
      const target = this.camYaw;
      let dy = target - this.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * 2.5);
      this.bank = damp(this.bank, THREE.MathUtils.clamp(-dy * 1.5 - sideIn * 0.4, -0.8, 0.8), 4, dt);
      const fwd = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = V3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const want = fwd.multiplyScalar(Math.max(0, fwdIn) * speed - Math.max(0, -fwdIn) * 8).addScaledVector(right, sideIn * speed * 0.4);
      want.y = up * speed * 0.55 + (fwdIn > 0 ? -this.camPitch * speed * 0.5 : 0) * 0;
      this.vel.x = damp(this.vel.x, want.x, 2, dt);
      this.vel.z = damp(this.vel.z, want.z, 2, dt);
      this.vel.y = damp(this.vel.y, want.y, 3, dt);
      this.pos.addScaledVector(this.vel, dt);
      const ground = G.physics.terrain(this.pos.x, this.pos.z);
      const water = G.physics.waterLevel;
      this.pos.y = Math.max(this.pos.y, Math.max(ground, water) + 0.2, -100);
      this.pos.y = Math.min(this.pos.y, 3000);
      const hs = Math.hypot(this.vel.x, this.vel.z);
      this.pitch = damp(this.pitch, THREE.MathUtils.clamp(-this.vel.y * 0.03, -0.5, 0.5), 3, dt);
      m.root.position.copy(this.pos);
      m.root.rotation.set(this.pitch, this.yaw, this.bank, "YXZ");
      m.animate(this.t, Math.min(1, 0.3 + (up > 0 ? 0.7 : 0) + (hs < 10 ? 0.5 : 0)), hs > 20 ? 1 : 0, 0);
      // le joueur en selle
      const seat = m.seat.getWorldPosition(V3());
      pl.position.copy(seat).add(V3(0, -0.85, 0));
      pl.yaw = this.yaw;
      pl.body.root.position.copy(pl.position);
      pl.body.root.rotation.set(0, this.yaw, 0);
      pl.body.animate(dt, 0, false, true);
      // caméra derrière le dragon
      const dist = 7 + sc * 9;
      const cdir = V3(-Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), -Math.cos(this.camYaw) * Math.cos(this.camPitch));
      const cam = G.camera;
      cam.position.copy(seat).addScaledVector(cdir, -dist).add(V3(0, 1.5 + sc, 0));
      cam.lookAt(seat.clone().addScaledVector(cdir, 10));
      if (inp.down("KeyF", "Mouse0", "TouchAction")) this.breathe(dt);
      if (inp.hit("KeyK", "KeyE")) this.dismount();
      this.hud.innerHTML = `${DRAGON_KINDS[this.kind!].icon} <b>${DRAGON_KINDS[this.kind!].name}</b> · niv. ${this.level()} · ${Math.round(hs * 3.6)} km/h · alt. ${Math.round(this.pos.y - ground)} m`;
    } else {
      // compagnon : suit le joueur (vole au-dessus de l'épaule quand bébé, atterrit à côté quand grand)
      const back = V3(Math.sin(pl.yaw), 0, Math.cos(pl.yaw));
      const side = V3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
      // sur le côté et un peu devant : jamais entre le joueur et la caméra
      const want = pl.position.clone().addScaledVector(back, -(0.5 + sc * 2)).addScaledVector(side, 2 + sc * 6);
      const flying = this.level() === 1 || pl.position.y - G.physics.terrain(pl.position.x, pl.position.z) > 3 || G.flight?.active;
      want.y = flying ? pl.position.y + 1.4 + sc * 2 + Math.sin(this.t * 2) * 0.3 : G.physics.ground(want.x, pl.position.y + 3, want.z, 6).y;
      if (this.pos.distanceTo(pl.position) > 300) this.pos.copy(want);
      const k = Math.min(1, dt * 2.2);
      const before2 = this.pos.clone();
      this.pos.lerp(want, k);
      const mv = this.pos.clone().sub(before2);
      const spd = mv.length() / Math.max(dt, 1e-4);
      if (Math.hypot(mv.x, mv.z) > 0.01) this.yaw = Math.atan2(-mv.x, -mv.z);
      m.root.position.copy(this.pos);
      m.root.rotation.set(0, this.yaw, 0, "YXZ");
      m.animate(this.t, flying ? 0.7 : 0, 0, flying ? 0 : Math.min(1, spd / 6));
    }
    // particules de feu
    const a = this.fire.geometry.attributes.position as THREE.BufferAttribute;
    let any = false;
    this.fireData.forEach((f, i) => {
      if (f.life > 0) {
        f.life -= dt;
        f.p.addScaledVector(f.v, dt);
        f.v.multiplyScalar(1 - dt * 1.5);
        f.v.y += dt * 4;
        a.setXYZ(i, f.p.x, f.p.y, f.p.z);
        any = true;
      } else a.setXYZ(i, 0, -1e5, 0);
    });
    if (any || this.fire.visible) a.needsUpdate = true;
    (this.fire.material as THREE.PointsMaterial).size = 0.5 + this.scale() * 1.2;
  }
}
