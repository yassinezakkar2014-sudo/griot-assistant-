// LES BIJOUX ROYAUX — héros magiques originaux (inspirés des héros à bijou) : on choisit un bijou,
// tourbillon de lumière, costume, petit compagnon magique qui flotte à côté de soi.
//  • Coccinelle Royale (rouge à pois) : yoyo-grappin + « Coup de chance » (objet magique tombé du ciel)
//  • Chat de Minuit (noir, yeux verts) : bâton-perche + « Cataclysme doux » (réduit en poussière brillante)
//  • Renarde Illusion (orange) : flûte + « Mirage » (double illusoire, on devient presque invisible)
//  • Abeille d'Or (jaune et noir) : toupie + « Piqûre figée » (immobilise robots et amis en PvP)
// R : grappin / perche · C : pouvoir spécial · identité secrète (pseudo du héros en multijoueur).
import * as THREE from "three";
import { G, bus } from "../core";
import { Humanoid } from "./humanoid";
import { COUNTRIES } from "../world/countryData";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export type HeroId = "coccinelle" | "chat" | "renarde" | "abeille";
interface HeroDef {
  id: HeroId;
  name: string;
  jewel: string;
  icon: string;
  suit: number;
  pants: number;
  accent: number;
  eyes: number;
  power: string;
  tool: string;
}
export const HEROES: HeroDef[] = [
  { id: "coccinelle", name: "Coccinelle Royale", jewel: "Boucles d'oreilles", icon: "🐞", suit: 0xd0141e, pants: 0xd0141e, accent: 0x0b0b0f, eyes: 0x2a6ad0, power: "Coup de chance", tool: "Yoyo-grappin" },
  { id: "chat", name: "Chat de Minuit", jewel: "Bague", icon: "🐈‍⬛", suit: 0x0b0b10, pants: 0x0b0b10, accent: 0x7cff4a, eyes: 0x7cff4a, power: "Cataclysme doux", tool: "Bâton-perche" },
  { id: "renarde", name: "Renarde Illusion", jewel: "Collier", icon: "🦊", suit: 0xe8661a, pants: 0xf4f0ea, accent: 0x1a1a1a, eyes: 0xc87a2a, power: "Mirage", tool: "Flûte" },
  { id: "abeille", name: "Abeille d'Or", jewel: "Peigne", icon: "🐝", suit: 0xf2c21a, pants: 0x111111, accent: 0x111111, eyes: 0x2a6ad0, power: "Piqûre figée", tool: "Toupie" }
];

function patternTex(h: HeroDef) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#" + h.suit.toString(16).padStart(6, "0");
  c.fillRect(0, 0, 128, 128);
  if (h.id === "coccinelle") {
    c.fillStyle = "#0b0b0f";
    for (const [x, y, r] of [[24, 30, 11], [80, 20, 9], [60, 70, 12], [104, 84, 10], [20, 100, 9], [100, 40, 7]]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  } else if (h.id === "abeille") {
    c.fillStyle = "#111";
    for (let y = 0; y < 128; y += 32) c.fillRect(0, y, 128, 13);
  } else if (h.id === "chat") {
    c.strokeStyle = "rgba(124,255,74,.35)";
    c.lineWidth = 2;
    for (let y = 8; y < 128; y += 24) c.strokeRect(10, y, 108, 14);
  } else if (h.id === "renarde") {
    c.fillStyle = "#f4f0ea";
    c.beginPath();
    c.moveTo(64, 20);
    c.lineTo(100, 128);
    c.lineTo(28, 128);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

/** Costume posé sur un avatar (le sien ou celui d'un ami). */
export class HeroSuit {
  hero: HeroId | null = null;
  private parts: THREE.Object3D[] = [];
  private saved: { o: number; p: number; i: number; map: THREE.Texture | null } | null = null;
  constructor(public body: Humanoid) {}

  set(id: HeroId | null) {
    if (id === this.hero) return;
    this.clear();
    this.hero = id;
    const h = HEROES.find((x) => x.id === id);
    if (!h) return;
    const b = this.body;
    this.saved = { o: b.outfit.color.getHex(), p: b.pants.color.getHex(), i: b.iris.color.getHex(), map: b.outfit.map };
    b.outfit.color.setHex(0xffffff);
    b.outfit.map = patternTex(h);
    b.outfit.roughness = 0.35;
    b.outfit.metalness = 0.15;
    b.outfit.needsUpdate = true;
    b.pants.color.setHex(h.pants);
    b.iris.color.setHex(h.eyes);
    b.setMask(true);
    const acc = new THREE.MeshStandardMaterial({ color: h.accent, roughness: 0.4, metalness: 0.2 });
    const suitM = new THREE.MeshStandardMaterial({ color: h.suit, roughness: 0.4 });
    const add = (parent: THREE.Object3D, m: THREE.Mesh) => (parent.add(m), this.parts.push(m), m);
    if (h.id === "chat" || h.id === "renarde") {
      // oreilles
      for (const s of [-1, 1]) {
        const ear = add(b.head, new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4), h.id === "chat" ? acc : suitM));
        ear.position.set(s * 0.065, 0.28, 0);
        ear.rotation.z = -s * 0.25;
      }
      // queue
      const tail = add(b.hips, new THREE.Mesh(h.id === "chat" ? new THREE.CylinderGeometry(0.015, 0.02, 0.9, 8) : new THREE.ConeGeometry(0.09, 0.6, 12), h.id === "chat" ? acc : suitM));
      tail.position.set(0, -0.2, 0.18);
      tail.rotation.x = h.id === "chat" ? 0.35 : -2.4;
      if (h.id === "renarde") {
        const tip = add(tail, new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4f0ea })));
        tip.position.y = -0.3;
      }
    }
    if (h.id === "abeille") {
      for (const s of [-1, 1]) {
        const ant = add(b.head, new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), acc));
        ant.position.set(s * 0.03, 0.31, -0.03);
        ant.rotation.z = -s * 0.3;
        const wing = add(b.torso, new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide })));
        wing.scale.set(0.6, 1, 1);
        wing.position.set(s * 0.12, 0.35, 0.14);
        wing.rotation.set(0, s * 0.6, s * 0.5);
      }
    }
    if (h.id === "coccinelle") {
      const ribbon = add(b.head, new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.012, 6, 12), new THREE.MeshStandardMaterial({ color: 0xd0141e })));
      ribbon.position.set(0, 0.24, 0.1);
    }
    // outil à la ceinture / main
    const toolGeo =
      h.id === "coccinelle" ? new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20) : h.id === "chat" ? new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8) : h.id === "renarde" ? new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8) : new THREE.CylinderGeometry(0.06, 0.02, 0.08, 12);
    const tool = add(b.hips, new THREE.Mesh(toolGeo, h.id === "coccinelle" ? new THREE.MeshStandardMaterial({ color: 0xd0141e, metalness: 0.3 }) : new THREE.MeshStandardMaterial({ color: h.id === "chat" ? 0x8a8a96 : h.id === "renarde" ? 0xf4f0ea : 0xf2c21a, metalness: 0.6, roughness: 0.3 })));
    tool.position.set(0.16, 0, 0);
    tool.rotation.z = h.id === "chat" || h.id === "renarde" ? 0.3 : Math.PI / 2;
  }

  clear() {
    for (const p of this.parts) p.parent?.remove(p);
    this.parts = [];
    const b = this.body;
    if (this.saved) {
      b.outfit.color.setHex(this.saved.o);
      b.outfit.map = this.saved.map;
      b.outfit.roughness = 0.75;
      b.outfit.metalness = 0;
      b.outfit.needsUpdate = true;
      b.pants.color.setHex(this.saved.p);
      b.iris.color.setHex(this.saved.i);
      b.setMask(false);
    }
    this.saved = null;
    this.hero = null;
  }
}

export class Miraculous {
  hero: HeroDef | null = null;
  suit!: HeroSuit;
  private kwami: THREE.Group | null = null;
  private swirl: THREE.Points | null = null;
  private swirlT = 0;
  private cd = 0;
  private powerCd = 0;
  private line!: THREE.Line;
  private grapple: { to: THREE.Vector3; t: number } | null = null;
  private decoy: { h: Humanoid; t: number; dir: THREE.Vector3 } | null = null;
  private stealthT = 0;
  private charm: { m: THREE.Mesh; t: number } | null = null;
  private frozenT = 0;
  private remote = new Map<string, HeroSuit>();
  private panel!: HTMLElement;
  private t = 0;
  dust: THREE.Points[] = [];

  get active() {
    return !!this.hero;
  }

  build() {
    this.suit = new HeroSuit(G.player.body);
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.line.frustumCulled = false;
    this.line.visible = false;
    G.scene.add(this.line);
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-h]");
      if ((e.target as HTMLElement).closest("[data-close]")) this.panel.hidden = true;
      if (el) {
        this.panel.hidden = true;
        this.transform(el.dataset.h as HeroId);
      }
    };
    this.buildLair();
    bus.on("mp:signal", (msg: { from: string; name: string; d: any }) => {
      if (msg.d?.t === "freeze" && G.pvp?.on) {
        this.frozenT = 3;
        bus.emit("toast", { text: `🐝 ${msg.name} t'a figé avec la Piqûre figée (3 s) !` });
      }
    });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  /** Repaire secret sous la tour de fer de Paris : la boîte à bijoux. */
  private buildLair() {
    const c = COUNTRIES.find((k) => k.id === "paris");
    if (!c) return;
    const x = c.x - 320,
      z = c.z + 260 - 75;
    const y = G.physics.terrain(x, z);
    const box = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a1a10, roughness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.5, 8), wood);
    base.position.y = 1.05;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 }));
    lid.position.y = 1.36;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 0.8, 16), new THREE.MeshStandardMaterial({ color: 0xe8e0d0, roughness: 0.5 }));
    ped.position.y = 0.4;
    box.add(base, lid, ped);
    for (let k = 0; k < 4; k++) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: HEROES[k].suit, emissive: HEROES[k].suit, emissiveIntensity: 1.2 }));
      gem.position.set(Math.cos(k * 1.57) * 0.45, 1.45, Math.sin(k * 1.57) * 0.45);
      box.add(gem);
    }
    box.position.set(x, y, z);
    G.scene.add(box);
    G.interact.add({ id: "jewel-box", pos: V3(x, y + 1, z), radius: 2.5, enabled: () => G.mode === "foot", label: () => "💎 Boîte à bijoux : choisir son héros", action: () => this.choose() });
    G.world.markers.push({ id: "jewel-box", name: "Boîte à bijoux (Paris)", pos: V3(x, y, z), icon: "💎", visible: () => true });
    this.lairPos = V3(x, y + 0.2, z - 3);
  }
  lairPos = V3();

  /** Panneau de choix du bijou / héros. */
  choose() {
    this.panel.innerHTML = `<div class="gp-title">💎 Bijoux Royaux — choisis ton héros</div><div class="gp-grid">${HEROES.map(
      (h) => `<button data-h="${h.id}"><i style="background:#${h.suit.toString(16).padStart(6, "0")}"></i>${h.icon} ${h.name}<br><small>${h.jewel} · ${h.tool} · ${h.power}</small></button>`
    ).join("")}</div><p>R : ${"grappin / outil"} · C : pouvoir spécial. Ton pseudo est remplacé par le nom du héros en multijoueur.</p>${this.hero ? `<button class="gp-close" data-h="off">Détransformation</button> ` : ""}<button class="gp-close" data-close="1">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  transform(id: HeroId | "off") {
    if (id === "off") return this.detransform();
    if (G.mode !== "foot") return bus.emit("toast", { text: "La transformation se fait à pied.", kind: "warn" });
    const h = HEROES.find((x) => x.id === id);
    if (!h) return;
    if (G.peacock?.active) G.peacock.toggle(false);
    this.hero = h;
    this.startSwirl(h.suit);
    G.player.pose("victory");
    G.audio.whoosh(1.3, 300, 2400, 0.16);
    [659, 784, 988, 1319].forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.22, "sine", 0.06), i * 150));
    setTimeout(() => {
      if (this.hero !== h) return;
      this.suit.set(h.id);
      this.spawnKwami(h);
      bus.emit("toast", { text: `${h.icon} ${h.name.toUpperCase()} ! R : ${h.tool} · C : ${h.power}` });
    }, 1000);
  }

  detransform() {
    if (!this.hero) return;
    this.hero = null;
    this.suit.set(null);
    this.grapple = null;
    this.line.visible = false;
    if (this.kwami) G.scene.remove(this.kwami);
    this.kwami = null;
    G.player.body.root.visible = true;
    bus.emit("toast", { text: "✨ Détransformation : ton compagnon retourne dans le bijou." });
  }

  private startSwirl(color: number) {
    const N = 180;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    if (this.swirl) G.scene.remove(this.swirl);
    this.swirl = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.swirl.frustumCulled = false;
    G.scene.add(this.swirl);
    this.swirlT = 0;
  }

  /** Petit compagnon magique (créature originale) qui flotte à côté du héros. */
  private spawnKwami(h: HeroDef) {
    if (this.kwami) G.scene.remove(this.kwami);
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: h.suit, emissive: h.suit, emissiveIntensity: 0.35, roughness: 0.4 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), m);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), m);
    body.position.y = -0.15;
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x1a4fd0, emissive: 0x0a2060 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeM);
      e.position.set(s * 0.05, 0.01, -0.11);
      g.add(e);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 6), m);
      ear.position.set(s * 0.07, 0.13, 0);
      g.add(ear);
    }
    g.add(head, body);
    g.position.copy(G.player.position).add(V3(0.6, 1.9, 0));
    G.scene.add(g);
    this.kwami = g;
  }

  // ---------------------------------------------------------------- outil (R)
  useTool() {
    const h = this.hero;
    if (!h || G.mode !== "foot" || this.cd > 0) return;
    this.cd = 0.5;
    if (h.id === "chat") {
      // bâton-perche : grand saut vers l'avant
      G.player.velocity.y = 19;
      const f = G.player.forward();
      G.player.velocity.x += f.x * 14;
      G.player.velocity.z += f.z * 14;
      G.player.onGround = false;
      G.audio.whoosh(0.5, 400, 1600, 0.1);
      return;
    }
    if (h.id === "renarde") {
      // flûte : mélodie (et recharge plus vite le Mirage)
      [784, 880, 988, 1175, 988].forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.25, "triangle", 0.06), i * 180));
      this.powerCd = Math.max(0, this.powerCd - 3);
      return;
    }
    // yoyo (coccinelle) et toupie (abeille) : grappin vers le point visé
    const dir = V3();
    G.camera.getWorldDirection(dir);
    const from = G.player.position.clone().add(V3(0, 1.5, 0));
    let to: THREE.Vector3 | null = null;
    for (let d = 4; d < 140; d += 1.5) {
      const p = from.clone().addScaledVector(dir, d);
      if (G.physics.pointInSolid(p) || p.y < G.physics.terrain(p.x, p.z)) {
        to = from.clone().addScaledVector(dir, d - 1.5);
        break;
      }
    }
    if (!to) to = from.clone().addScaledVector(dir.setY(Math.max(dir.y, 0.35)).normalize(), 45);
    this.grapple = { to, t: 2.2 };
    G.audio.whoosh(0.3, 1600, 600, 0.08);
  }

  // ---------------------------------------------------------------- pouvoir spécial (C)
  power() {
    const h = this.hero;
    if (!h) return;
    if (this.powerCd > 0) return bus.emit("toast", { text: `⏳ ${h.power} se recharge (${Math.ceil(this.powerCd)} s).` });
    this.powerCd = 12;
    const p = G.player.position;
    if (h.id === "coccinelle") {
      // un objet magique à pois tombe du ciel : super saut + énergie pour tous les pouvoirs
      const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.4, 0.15, 64, 10), new THREE.MeshStandardMaterial({ map: patternTex(h), roughness: 0.3 }));
      m.position.copy(p).add(V3(0, 14, 0).add(G.player.forward().multiplyScalar(2)));
      G.scene.add(m);
      this.charm = { m, t: 0 };
      G.audio.tone(1047, 0.4, "sine", 0.08, 1568);
      bus.emit("toast", { text: "🐞 COUP DE CHANCE ! Un objet magique tombe du ciel — attrape-le !" });
    } else if (h.id === "chat") {
      // cataclysme doux : mannequins / robots / cibles proches → poussière brillante
      let n = 0;
      const near = (q: THREE.Vector3) => q.distanceTo(p) < 5;
      for (const d of G.eye?.dummies ?? []) if (near(d.g.position)) (this.puff(d.g.position), (d.shake = 3), n++);
      for (const b of (G.pvp as any)?.bots ?? []) if (!b.dead && near(b.body.position)) (this.puff(b.body.position), (G.pvp as any).hitBot(b, 100), n++);
      G.combat?.damageArea(p.clone().add(V3(0, 1, 0)), 6);
      if (G.pvp?.on) for (const [id, r] of G.net?.peers ?? []) if ((r as any).state?.pv?.[0] > 0 && !(r as any).state.pv[3] && near((r as any).target)) G.net.signal(id, { t: "pvp-hit", dmg: 30, k: "cataclysme" });
      this.puff(p.clone().add(G.player.forward().multiplyScalar(1.5)));
      G.player.pose("palm");
      G.audio.tone(90, 0.8, "sawtooth", 0.1, 40);
      bus.emit("toast", { text: n ? `🐈‍⬛ CATACLYSME DOUX ! ${n} cible(s) réduite(s) en poussière brillante.` : "🐈‍⬛ CATACLYSME DOUX ! (touche un mannequin ou un robot d'entraînement)" });
    } else if (h.id === "renarde") {
      // mirage : un double s'en va en courant, on devient presque invisible 8 s
      const d = new Humanoid(0xe8661a);
      d.applyLook(G.player.body.look);
      new HeroSuit(d).set("renarde");
      d.root.position.copy(p);
      d.root.rotation.y = G.player.body.root.rotation.y;
      G.scene.add(d.root);
      this.decoy = { h: d, t: 8, dir: G.player.forward().applyAxisAngle(V3(0, 1, 0), 0.6) };
      this.stealthT = 8;
      G.audio.whoosh(1, 2000, 300, 0.1);
      bus.emit("toast", { text: "🦊 MIRAGE ! Ton double s'enfuit pendant que tu deviens presque invisible (8 s)." });
    } else if (h.id === "abeille") {
      // piqûre figée : robots proches immobilisés ; en PvP, l'ami le plus proche est figé 3 s
      let n = 0;
      for (const b of (G.pvp as any)?.bots ?? []) if (!b.dead && b.body.position.distanceTo(p) < 12) ((b.phase -= 6), n++);
      if (G.pvp?.on)
        for (const [id, r] of G.net?.peers ?? [])
          if ((r as any).state?.pv && (r as any).target.distanceTo(p) < 12) {
            G.net.signal(id, { t: "freeze" });
            n++;
            break;
          }
      G.player.pose("spin");
      G.audio.tone(1400, 0.3, "square", 0.05, 700);
      bus.emit("toast", { text: n ? `🐝 PIQÛRE FIGÉE ! ${n} cible(s) immobilisée(s).` : "🐝 PIQÛRE FIGÉE ! (aucune cible proche)" });
    }
  }

  private puff(at: THREE.Vector3) {
    const N = 120;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([at.x + (Math.random() - 0.5), at.y + Math.random() * 2.2, at.z + (Math.random() - 0.5)], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xb8ff8a, size: 0.12, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.userData.t = 0;
    G.scene.add(pts);
    this.dust.push(pts);
  }

  netState() {
    return this.hero ? { mq: this.hero.id } : {};
  }

  /** Nom affiché en multijoueur pendant la transformation (identité secrète). */
  publicName() {
    return this.hero ? `${this.hero.icon} ${this.hero.name}` : null;
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.t += dt;
    this.cd = Math.max(0, this.cd - dt);
    this.powerCd = Math.max(0, this.powerCd - dt);
    const inp = G.input;
    const pl = G.player;
    // figé par une Piqûre (PvP)
    if (this.frozenT > 0) {
      this.frozenT -= dt;
      pl.velocity.x = pl.velocity.z = 0;
    }
    if (this.hero && G.mode === "foot" && !G.eye?.active) {
      if (inp.hit("KeyR")) this.useTool();
      if (inp.hit("KeyC") && !G.peacock?.active) this.power();
    }
    if (this.hero && G.mode !== "foot" && G.mode !== "ride") {
      // véhicule : le costume reste
    }
    // tourbillon de transformation
    if (this.swirl) {
      this.swirlT += dt;
      const a = this.swirl.geometry.attributes.position as THREE.BufferAttribute;
      const arr = a.array as Float32Array;
      const p = pl.position;
      const n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const k = i / n;
        const ang = k * Math.PI * 14 - this.swirlT * 7;
        const r = Math.max(0.15, 1.2 - this.swirlT * 0.6);
        arr[i * 3] = p.x + Math.cos(ang) * r;
        arr[i * 3 + 1] = p.y + ((k * 2.3 + this.swirlT * 1.5) % 2.3);
        arr[i * 3 + 2] = p.z + Math.sin(ang) * r;
      }
      a.needsUpdate = true;
      (this.swirl.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - Math.max(0, this.swirlT - 1) * 2);
      if (this.swirlT > 1.6) {
        G.scene.remove(this.swirl);
        this.swirl = null;
      }
    }
    // grappin
    if (this.grapple) {
      const g = this.grapple;
      g.t -= dt;
      const hand = pl.position.clone().add(V3(0, 1.5, 0));
      const to = g.to.clone().sub(hand);
      const d = to.length();
      if (d < 2 || g.t <= 0 || G.mode !== "foot") {
        this.grapple = null;
        this.line.visible = false;
        if (G.mode === "foot") pl.velocity.y = Math.max(pl.velocity.y, 6);
      } else {
        to.normalize();
        pl.velocity.set(to.x * 30, to.y * 30 + 3, to.z * 30);
        pl.onGround = false;
        const attr = this.line.geometry.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, hand.x, hand.y, hand.z);
        attr.setXYZ(1, g.to.x, g.to.y, g.to.z);
        attr.needsUpdate = true;
        (this.line.material as THREE.LineBasicMaterial).color.setHex(this.hero?.id === "abeille" ? 0xf2c21a : 0xff3a3a);
        this.line.visible = true;
      }
    }
    // compagnon
    if (this.kwami) {
      const p = pl.position;
      const right = V3(Math.cos(pl.yaw), 0, -Math.sin(pl.yaw));
      const want = p.clone().add(V3(0, 1.95 + Math.sin(this.t * 2.2) * 0.08, 0)).addScaledVector(right, -0.75);
      this.kwami.position.lerp(want, Math.min(1, dt * 5));
      this.kwami.rotation.y = pl.yaw + Math.sin(this.t) * 0.3;
      this.kwami.visible = G.mode === "foot";
    }
    // objet du Coup de chance
    if (this.charm) {
      const c = this.charm;
      c.t += dt;
      c.m.rotation.y += dt * 3;
      const gy = G.physics.ground(c.m.position.x, c.m.position.y, c.m.position.z, 0.5).y + 0.8;
      c.m.position.y = Math.max(gy, c.m.position.y - dt * 9);
      if (c.m.position.distanceTo(pl.position.clone().add(V3(0, 0.8, 0))) < 1.8 || c.t > 20) {
        G.scene.remove(c.m);
        this.charm = null;
        if (c.t <= 20) {
          pl.velocity.y = 24;
          pl.onGround = false;
          this.powerCd = 0;
          if (G.eye) G.eye.energy = 100;
          if (G.pvp?.on) G.pvp.hp = 100;
          G.fireworks?.show(6);
          bus.emit("toast", { text: "🐞 Chance ! Super saut, énergie et vie au maximum." });
        }
      }
    }
    // mirage
    if (this.decoy) {
      const d = this.decoy;
      d.t -= dt;
      d.h.root.position.addScaledVector(d.dir, dt * 6);
      d.h.root.position.y = G.physics.terrain(d.h.root.position.x, d.h.root.position.z);
      d.h.root.rotation.y = Math.atan2(-d.dir.x, -d.dir.z);
      d.h.animate(dt, 6, false);
      if (d.t <= 0) {
        G.scene.remove(d.h.root);
        this.decoy = null;
      }
    }
    if (this.stealthT > 0) {
      this.stealthT -= dt;
      pl.body.root.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (m && "opacity" in m) {
          m.transparent = this.stealthT > 0;
          m.opacity = this.stealthT > 0 ? 0.18 : 1;
        }
      });
    }
    // poussière brillante
    for (const p of this.dust) {
      p.userData.t += dt;
      const a = p.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + dt * (0.6 + (i % 5) * 0.2));
      a.needsUpdate = true;
      (p.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - p.userData.t / 2);
    }
    this.dust = this.dust.filter((p) => (p.userData.t < 2 ? true : (G.scene.remove(p), false)));
    // amis transformés
    for (const [id, r] of G.net?.peers ?? []) {
      const hid = (r as any).state?.mq as HeroId | undefined;
      let s = this.remote.get(id);
      if (hid && !s) this.remote.set(id, (s = new HeroSuit((r as any).body)));
      if (s) s.set(hid && HEROES.some((h) => h.id === hid) ? hid : null);
    }
  }
}
