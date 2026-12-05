// POUVOIRS ÉLÉMENTAIRES : choisis un élément (feu, eau, glace, foudre, vent, terre) au Temple des
// éléments ou dans le menu. G : projectile élémentaire · H : capacité de mouvement (débloquée niveau 2)
// · N : explosion de zone (niveau 4). L'expérience vient de l'entraînement (cibles, robots, mannequins).
import * as THREE from "three";
import { G, bus } from "../core";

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

export type ElemId = "feu" | "eau" | "glace" | "foudre" | "vent" | "terre";
interface ElemDef {
  id: ElemId;
  name: string;
  icon: string;
  color: number;
  shot: string;
  move: string;
  burst: string;
}
export const ELEMENTS: ElemDef[] = [
  { id: "feu", name: "Feu", icon: "🔥", color: 0xff6a1a, shot: "Boule de feu", move: "Propulsion de flammes (super saut)", burst: "Nova de feu" },
  { id: "eau", name: "Eau", icon: "💧", color: 0x2ab0ff, shot: "Jet d'eau", move: "Vague surfeuse (glisse rapide)", burst: "Raz-de-marée" },
  { id: "glace", name: "Glace", icon: "❄️", color: 0xbfeaff, shot: "Lance de glace", move: "Chemin de glace (glissade)", burst: "Tempête de givre" },
  { id: "foudre", name: "Foudre", icon: "⚡", color: 0xfff06a, shot: "Éclair", move: "Saut-éclair (téléportation)", burst: "Orage" },
  { id: "vent", name: "Vent", icon: "🌪", color: 0xd8fff0, shot: "Lame de vent", move: "Planer dans les airs", burst: "Tornade" },
  { id: "terre", name: "Terre", icon: "🪨", color: 0xa8743a, shot: "Rocher", move: "Pilier de pierre (monter)", burst: "Séisme" }
];

export class Elements {
  elem: ElemDef | null = null;
  xp = store.get<Record<string, number>>("griot-elem-xp", {});
  private shots: { m: THREE.Mesh; v: THREE.Vector3; life: number; dmg: number; grav: number }[] = [];
  private fx: { o: THREE.Object3D; t: number; life: number; grow: number }[] = [];
  private cd = { shot: 0, move: 0, burst: 0 };
  private aura: THREE.Points | null = null;
  private glide = 0;
  private surf = 0;
  private panel!: HTMLElement;
  private t = 0;

  level(id = this.elem?.id) {
    if (!id) return 0;
    const x = this.xp[id] ?? 0;
    return Math.min(5, 1 + Math.floor(Math.sqrt(x / 40)));
  }

  build() {
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-el]")?.dataset.el;
      if (!a) return;
      this.panel.hidden = true;
      if (a !== "close") this.choose(a as ElemId | "off");
    };
    // Temple des éléments : sur la colline à l'ouest des jardins
    const p = V3(-420, 0, -820);
    p.y = G.physics.ground(p.x, 3000, p.z, 4000).y;
    const root = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.6 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(16, 17, 1.2, 6), stone);
    base.position.set(p.x, p.y + 0.6, p.z);
    root.add(base);
    G.physics.addBox({ x: p.x - 13, y: p.y - 1, z: p.z - 13 }, { x: p.x + 13, y: p.y + 1.2, z: p.z + 13 }, "temple");
    ELEMENTS.forEach((el, i) => {
      const a = (i / 6) * Math.PI * 2;
      const x = p.x + Math.cos(a) * 12,
        z = p.z + Math.sin(a) * 12;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 7, 12), stone);
      col.position.set(x, p.y + 1.2 + 3.5, z);
      root.add(col);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), new THREE.MeshStandardMaterial({ color: 0, emissive: el.color, emissiveIntensity: 2 }));
      orb.position.set(x, p.y + 1.2 + 8, z);
      orb.userData.base = orb.position.y;
      root.add(orb);
      G.physics.addBox({ x: x - 1, y: p.y, z: z - 1 }, { x: x + 1, y: p.y + 8.2, z: z + 1 }, "temple");
      G.interact.add({ id: "elem-" + el.id, pos: V3(x, p.y + 2, z), radius: 3, enabled: () => G.mode === "foot", label: () => `${el.icon} Recevoir l'élément ${el.name}`, action: () => this.choose(el.id) });
    });
    G.scene.add(root);
    G.world.markers.push({ id: "temple-elem", name: "Temple des éléments", pos: p.clone(), icon: "🔥", visible: () => true });
    this.templePos = p.clone().add(V3(0, 1.4, 0));
    G.palace.updaters.push((dt) => this.update(dt));
    G.palace.updaters.push((_d, t) => root.children.forEach((o) => o.userData.base && (o.position.y = o.userData.base + Math.sin(t * 2 + o.position.x) * 0.4)));
  }
  templePos = V3();

  panelOpen() {
    this.panel.innerHTML = `<div class="gp-title">🔥 Pouvoirs élémentaires</div><div class="gp-grid">${ELEMENTS.map(
      (e) => `<button data-el="${e.id}"><i style="background:#${e.color.toString(16).padStart(6, "0")}"></i>${e.icon} ${e.name} · niv. ${this.level(e.id)}<br><small>G : ${e.shot} · H : ${e.move} · N : ${e.burst}</small></button>`
    ).join("")}</div><p>Niveau 2 : capacité de mouvement (H) · niveau 4 : explosion de zone (N). Entraîne-toi sur les cibles et les robots.</p>${this.elem ? `<button class="gp-close" data-el="off">Retirer l'élément</button> ` : ""}<button class="gp-close" data-el="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  choose(id: ElemId | "off") {
    if (id === "off") {
      this.elem = null;
      if (this.aura) G.scene.remove(this.aura);
      this.aura = null;
      return bus.emit("toast", { text: "L'élément te quitte." });
    }
    const e = ELEMENTS.find((x) => x.id === id);
    if (!e) return;
    this.elem = e;
    this.makeAura(e.color);
    G.audio.whoosh(1, 200, 1600, 0.12);
    bus.emit("toast", { text: `${e.icon} Élément ${e.name} (niveau ${this.level()}) — G : ${e.shot}${this.level() >= 2 ? ` · H : ${e.move}` : ""}${this.level() >= 4 ? ` · N : ${e.burst}` : ""}` });
  }

  private makeAura(color: number) {
    if (this.aura) G.scene.remove(this.aura);
    const N = 70;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.aura = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.09, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.aura.frustumCulled = false;
    G.scene.add(this.aura);
  }

  private gainXp(n: number) {
    if (!this.elem) return;
    const before = this.level();
    this.xp[this.elem.id] = (this.xp[this.elem.id] ?? 0) + n;
    store.set("griot-elem-xp", this.xp);
    const after = this.level();
    if (after > before) {
      bus.emit("toast", { text: `⬆️ ${this.elem.icon} ${this.elem.name} niveau ${after} !${after === 2 ? ` Nouvelle capacité (H) : ${this.elem.move}` : after === 4 ? ` Nouvelle capacité (N) : ${this.elem.burst}` : ""}` });
      G.audio.tone(784, 0.3, "triangle", 0.08, 1568);
    }
  }

  // ---------------------------------------------------------------- dégâts communs (cibles d'entraînement + PvP)
  private hitArea(p: THREE.Vector3, r: number, dmg: number) {
    let n = 0;
    G.combat?.damageArea(p, r);
    for (const d of G.eye?.dummies ?? []) if (d.g.position.distanceTo(p) < r + 1) ((d.shake = 2), (d.hit += 1), n++);
    for (const b of (G.pvp as any)?.bots ?? []) if (!b.dead && b.body.position.distanceTo(p) < r + 1) ((G.pvp as any).hitBot(b, dmg), n++);
    if (G.pvp?.on)
      for (const [id, rr] of G.net?.peers ?? []) {
        const st = (rr as any).state;
        if (st?.pv?.[0] > 0 && !st.pv[3] && (rr as any).target.distanceTo(p) < r + 1) (G.net.signal(id, { t: "pvp-hit", dmg, k: this.elem?.name ?? "élément" }), n++);
      }
    if (n) this.gainXp(4 * n);
    return n;
  }

  private ball(color: number, size: number) {
    return new THREE.Mesh(new THREE.IcosahedronGeometry(size, 1), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  }

  private flash(p: THREE.Vector3, color: number, r: number, life = 0.6) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(p);
    G.scene.add(m);
    this.fx.push({ o: m, t: 0, life, grow: r });
  }

  // ---------------------------------------------------------------- pouvoirs
  shot() {
    const e = this.elem;
    if (!e || this.cd.shot > 0 || G.mode !== "foot") return;
    this.cd.shot = e.id === "foudre" ? 0.35 : 0.5;
    const dir = V3();
    G.camera.getWorldDirection(dir);
    const from = G.player.position.clone().add(V3(0, 1.45, 0)).addScaledVector(dir, 1);
    G.player.pose("palm");
    const lvl = this.level();
    if (e.id === "foudre") {
      // éclair instantané (rayon)
      let end = from.clone();
      for (let d = 0; d < 90; d += 1.5) {
        end = from.clone().addScaledVector(dir, d);
        if (G.physics.pointInSolid(end) || end.y < G.physics.terrain(end.x, end.z)) break;
      }
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 12; k++) pts.push(from.clone().lerp(end, k / 12).add(V3((Math.random() - 0.5) * (k % 12 ? 1.2 : 0), (Math.random() - 0.5) * (k % 12 ? 1.2 : 0), 0)));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: e.color }));
      G.scene.add(line);
      this.fx.push({ o: line, t: 0, life: 0.25, grow: 0 });
      this.flash(end, e.color, 3, 0.3);
      this.hitArea(end, 2.5, 10 + lvl * 2);
      G.audio.tone(1800, 0.15, "sawtooth", 0.07, 300);
      return;
    }
    const sz = e.id === "terre" ? 0.6 : e.id === "glace" ? 0.35 : 0.45;
    const m = e.id === "terre" ? new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), new THREE.MeshStandardMaterial({ color: e.color, roughness: 0.9, flatShading: true })) : this.ball(e.color, sz);
    if (e.id === "glace") m.scale.set(0.6, 0.6, 2.4);
    m.position.copy(from);
    m.lookAt(from.clone().add(dir));
    G.scene.add(m);
    this.shots.push({ m, v: dir.multiplyScalar(e.id === "terre" ? 45 : e.id === "vent" ? 80 : 65), life: 2, dmg: 8 + lvl * 2, grav: e.id === "terre" ? 14 : e.id === "eau" ? 6 : 0 });
    G.audio.whoosh(0.3, e.id === "feu" ? 300 : 900, 1600, 0.06);
  }

  move() {
    const e = this.elem;
    if (!e || G.mode !== "foot") return;
    if (this.level() < 2) return bus.emit("toast", { text: `🔒 ${e.move} se débloque au niveau 2 (entraîne-toi : G sur les cibles).` });
    if (this.cd.move > 0) return;
    this.cd.move = 2.5;
    const pl = G.player;
    const f = pl.forward();
    if (e.id === "feu") {
      pl.velocity.y = 22;
      pl.onGround = false;
      this.flash(pl.position.clone(), e.color, 3);
    } else if (e.id === "eau") {
      this.surf = 3;
    } else if (e.id === "glace") {
      this.surf = 2.5;
    } else if (e.id === "foudre") {
      const to = pl.position.clone().addScaledVector(f, 28);
      to.y = G.physics.ground(to.x, pl.position.y + 3, to.z, 3).y;
      if (!G.physics.pointInSolid(to.clone().add(V3(0, 1, 0)))) {
        this.flash(pl.position.clone().add(V3(0, 1, 0)), e.color, 2, 0.3);
        pl.position.copy(to);
        this.flash(to.clone().add(V3(0, 1, 0)), e.color, 2, 0.3);
      }
    } else if (e.id === "vent") {
      pl.velocity.y = 12;
      pl.onGround = false;
      this.glide = 5;
    } else if (e.id === "terre") {
      // pilier qui sort du sol et te soulève
      const p = pl.position.clone();
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 1, 8), new THREE.MeshStandardMaterial({ color: e.color, roughness: 0.95, flatShading: true }));
      pillar.position.set(p.x, p.y, p.z);
      G.scene.add(pillar);
      const body = G.physics.addBox({ x: p.x - 1.2, y: p.y - 1, z: p.z - 1.2 }, { x: p.x + 1.2, y: p.y, z: p.z + 1.2 }, "pillar");
      let h = 0;
      const grow = (dt: number) => {
        h = Math.min(9, h + dt * 14);
        pillar.scale.y = h;
        pillar.position.y = p.y + h / 2;
        body.box.max.y = p.y + h;
        return h >= 9;
      };
      this.pillars.push({ grow, m: pillar, body, t: 0 });
    }
    G.audio.whoosh(0.5, 400, 1800, 0.1);
    this.gainXp(1);
  }
  private pillars: { grow: (dt: number) => boolean; m: THREE.Mesh; body: any; t: number }[] = [];

  burst() {
    const e = this.elem;
    if (!e || G.mode !== "foot") return;
    if (this.level() < 4) return bus.emit("toast", { text: `🔒 ${e.burst} se débloque au niveau 4.` });
    if (this.cd.burst > 0) return bus.emit("toast", { text: `⏳ ${e.burst} se recharge…` });
    this.cd.burst = 10;
    const p = G.player.position.clone().add(V3(0, 1, 0));
    this.flash(p, e.color, 14, 1);
    if (e.id === "foudre") for (let k = 0; k < 6; k++) setTimeout(() => this.flash(p.clone().add(V3((Math.random() - 0.5) * 20, 6, (Math.random() - 0.5) * 20)), e.color, 2, 0.3), k * 120);
    if (e.id === "terre" || e.id === "eau") bus.emit("shake", 0.8);
    const n = this.hitArea(p, 12, 22);
    G.player.pose(e.id === "vent" ? "spin" : "victory");
    G.audio.tone(70, 1, "sawtooth", 0.12, 30);
    bus.emit("toast", { text: `${e.icon} ${e.burst.toUpperCase()} !${n ? ` (${n} touché${n > 1 ? "s" : ""})` : ""}` });
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.t += dt;
    for (const k of ["shot", "move", "burst"] as const) this.cd[k] = Math.max(0, this.cd[k] - dt);
    const e = this.elem;
    const pl = G.player;
    const inp = G.input;
    if (e && G.mode === "foot" && !G.armor?.worn && !G.mecha?.active) {
      if (inp.hit("KeyG")) this.shot();
      if (inp.hit("KeyH")) this.move();
      if (inp.hit("KeyN")) this.burst();
    }
    // aura
    if (this.aura) {
      this.aura.visible = G.mode === "foot";
      const a = this.aura.geometry.attributes.position as THREE.BufferAttribute;
      const n = a.count;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const ang = k * Math.PI * 6 + this.t * 2;
        a.setXYZ(i, pl.position.x + Math.cos(ang) * 0.55, pl.position.y + ((k * 2 + this.t * 0.6) % 2), pl.position.z + Math.sin(ang) * 0.55);
      }
      a.needsUpdate = true;
    }
    // glisse (eau / glace) et planer (vent)
    if (this.surf > 0) {
      this.surf -= dt;
      const f = pl.forward();
      pl.velocity.x = f.x * 26;
      pl.velocity.z = f.z * 26;
      if (Math.random() < dt * 20) this.flash(pl.position.clone(), e?.color ?? 0xffffff, 0.8, 0.4);
    }
    if (this.glide > 0) {
      this.glide -= dt;
      if (!pl.onGround && pl.velocity.y < -1.5) pl.velocity.y = -1.5;
    }
    // piliers de terre
    for (const pi of this.pillars) {
      pi.t += dt;
      pi.grow(dt);
      if (pi.t > 12) {
        G.scene.remove(pi.m);
        pi.body.enabled = false;
      }
    }
    this.pillars = this.pillars.filter((p) => p.t <= 12);
    // projectiles
    for (const s of this.shots) {
      s.life -= dt;
      s.v.y -= s.grav * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += dt * 4;
      const p = s.m.position;
      const hitWorld = G.physics.pointInSolid(p) || p.y < G.physics.terrain(p.x, p.z) + 0.1;
      let hitT = false;
      for (const d of G.eye?.dummies ?? []) if (d.g.position.clone().add(V3(0, 1.4, 0)).distanceTo(p) < 1.4) hitT = true;
      for (const b of (G.pvp as any)?.bots ?? []) if (!b.dead && b.body.position.clone().add(V3(0, 1.1, 0)).distanceTo(p) < 1.4) hitT = true;
      for (const t of (G.combat as any)?.targets ?? []) if (t.alive && t.g.position.distanceTo(p) < 2.4) hitT = true;
      if (G.pvp?.on) for (const [, r] of G.net?.peers ?? []) if ((r as any).state?.pv && (r as any).target.clone().add(V3(0, 1, 0)).distanceTo(p) < 1.2) hitT = true;
      if (hitWorld || hitT || s.life <= 0) {
        this.flash(p.clone(), e?.color ?? 0xffffff, 3);
        this.hitArea(p, 3, s.dmg);
        s.life = 0;
      }
    }
    this.shots = this.shots.filter((s) => (s.life > 0 ? true : (G.scene.remove(s.m), false)));
    for (const f of this.fx) {
      f.t += dt;
      if (f.grow) f.o.scale.setScalar(0.3 + (f.t / f.life) * f.grow);
      const m = (f.o as THREE.Mesh).material as THREE.Material & { opacity?: number };
      if (m && "opacity" in m) ((m.transparent = true), (m.opacity = Math.max(0, 0.6 * (1 - f.t / f.life))));
    }
    this.fx = this.fx.filter((f) => (f.t < f.life ? true : (G.scene.remove(f.o), false)));
  }
}
