// LA PAONNE ROYALE — transformation de héros originale au thème du paon (inspirée des héroïnes
// magiques à bijou) : tourbillon de plumes puis costume bleu paon, traîne de plumes ocellées, crête,
// masque et éventail. Pouvoirs : lancer d'éventail-lames (Q), roue de plumes qui protège (C),
// créature-plume alliée qui vole autour de soi (V… via le menu), vol plané (Espace en l'air).
// Les dégâts ne touchent que les robots / mannequins d'entraînement et, en PvP, les amis qui l'ont activé.
import * as THREE from "three";
import { G, bus } from "../core";
import type { Humanoid } from "./humanoid";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

let featherTex: THREE.CanvasTexture | null = null;
function feather() {
  if (featherTex) return featherTex;
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 256;
  const c = cv.getContext("2d")!;
  // tige + barbes vert-bleu, ocelle (œil) au bout
  const g = c.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, "rgba(40,90,60,0)");
  g.addColorStop(0.3, "rgba(40,120,80,0.9)");
  g.addColorStop(1, "rgba(30,90,140,1)");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(32, 256);
  c.quadraticCurveTo(0, 120, 32, 0);
  c.quadraticCurveTo(64, 120, 32, 256);
  c.fill();
  const eye = (r: number, col: string) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(32, 52, r * 0.8, r, 0, 0, Math.PI * 2);
    c.fill();
  };
  eye(26, "#d8b25a");
  eye(20, "#1f9a7a");
  eye(14, "#1a4fd0");
  eye(7, "#0b0b2a");
  c.strokeStyle = "rgba(20,40,30,0.8)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(32, 256);
  c.lineTo(32, 70);
  c.stroke();
  featherTex = new THREE.CanvasTexture(cv);
  featherTex.colorSpace = THREE.SRGBColorSpace;
  return featherTex;
}

/** Costume de la Paonne (posé sur un avatar : le sien ou celui d'un ami). */
export class PeacockSuit {
  root = new THREE.Group();
  tail = new THREE.Group();
  private feathers: THREE.Mesh[] = [];
  private saved: number | null = null;
  fan: THREE.Group;
  spread = 0; // 0 = traîne repliée, 1 = roue ouverte
  constructor(public body: Humanoid) {
    const fm = new THREE.MeshStandardMaterial({ map: feather(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.2, emissive: 0x0a2a4a, emissiveIntensity: 0.25 });
    const N = 22;
    for (let k = 0; k < N; k++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.25).translate(0, 0.62, 0), fm);
      m.userData.k = (k / (N - 1)) * 2 - 1; // −1 … 1
      this.feathers.push(m);
      this.tail.add(m);
    }
    this.tail.position.set(0, 0.02, 0.14);
    body.torso.add(this.tail);
    // crête sur la tête
    const crest = new THREE.Group();
    for (let k = -2; k <= 2; k++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 4), new THREE.MeshStandardMaterial({ color: 0x1a4fd0, metalness: 0.4 }));
      s.position.set(k * 0.018, 0.33, -0.02);
      s.rotation.z = k * 0.15;
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1f9a7a, emissive: 0x0a4a3a, metalness: 0.5 }));
      ball.position.set(k * 0.03, 0.4, -0.02);
      crest.add(s, ball);
    }
    body.head.add(crest);
    // éventail dans la main droite
    this.fan = new THREE.Group();
    const fanM = new THREE.MeshStandardMaterial({ color: 0x1a4fd0, metalness: 0.6, roughness: 0.25, side: THREE.DoubleSide });
    for (let k = 0; k < 7; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.004), fanM);
      blade.position.y = 0.13;
      const piv = new THREE.Group();
      piv.rotation.z = (k - 3) * 0.22;
      piv.add(blade);
      this.fan.add(piv);
    }
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.008, 6, 24, Math.PI * 0.75), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.2 }));
    tip.rotation.z = Math.PI / 2 - Math.PI * 0.375;
    tip.position.y = 0.04;
    this.fan.add(tip);
    this.fan.position.set(0, -0.3, -0.04);
    this.fan.rotation.x = -0.4;
    body.armR.lower.add(this.fan);
    this.crest = crest;
    this.setVisible(false);
  }
  private crest: THREE.Group;

  setVisible(on: boolean) {
    this.tail.visible = this.fan.visible = on;
    if (this.crest) this.crest.visible = on;
    // tenue bleu paon brillante
    if (on && this.saved === null) {
      this.saved = this.body.outfit.color.getHex();
      this.body.outfit.color.setHex(0x163a8a);
      this.body.outfit.emissive.setHex(0x061a3a);
      this.body.setMask(true);
    } else if (!on && this.saved !== null) {
      this.body.outfit.color.setHex(this.saved);
      this.body.outfit.emissive.setHex(0);
      this.saved = null;
      this.body.setMask(false);
    }
  }

  /** Repli (traîne qui pend) ↔ roue (éventail de plumes déployé derrière). */
  update(dt: number, t: number, want: number) {
    this.spread += (want - this.spread) * Math.min(1, dt * 6);
    const s = this.spread;
    for (const f of this.feathers) {
      const k = f.userData.k as number;
      // replié : plumes vers le bas et l'arrière ; déployé : grand demi-cercle vertical
      const down = Math.PI - k * 0.18;
      const up = k * 1.45;
      f.rotation.set(0.15 + (1 - s) * 0.9 + Math.sin(t * 2 + k * 3) * 0.03, 0, down * (1 - s) + up * s);
      f.scale.setScalar(0.75 + s * 0.55);
    }
  }
}

export class Peacock {
  active = false;
  suit!: PeacockSuit;
  private shield = 0;
  private cd = 0;
  private spirit: { g: THREE.Group; t: number } | null = null;
  private swirl: THREE.Points | null = null;
  private swirlT = 0;
  private blades: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  private remote = new Map<string, PeacockSuit>();
  private t = 0;

  build() {
    this.suit = new PeacockSuit(G.player.body);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  toggle(on = !this.active) {
    if (on === this.active) return;
    if (on && G.mode !== "foot") return bus.emit("toast", { text: "La transformation se fait à pied.", kind: "warn" });
    this.active = on;
    if (on && G.miraculous?.active) G.miraculous.detransform();
    if (on) {
      this.startSwirl();
      G.audio.whoosh(1.4, 300, 2200, 0.16);
      [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => G.audio.tone(f, 0.25, "sine", 0.06), i * 160));
      setTimeout(() => {
        this.suit.setVisible(true);
        bus.emit("toast", { text: "🦚 PAONNE ROYALE ! Q : éventail-lames · C : roue de plumes · Espace en l'air : vol plané · menu ⋯ : créature-plume" });
      }, 1100);
    } else {
      this.suit.setVisible(false);
      this.dismissSpirit();
      G.audio.whoosh(0.6, 1600, 300, 0.08);
      bus.emit("toast", { text: "🦚 Détransformation." });
    }
  }

  /** Tourbillon de plumes bleues autour du joueur pendant la transformation. */
  private startSwirl() {
    const N = 160;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.swirl = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x5fd0ff, size: 0.18, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.swirl.frustumCulled = false;
    G.scene.add(this.swirl);
    this.swirlT = 0;
    G.player.pose("victory");
  }

  // ---------------------------------------------------------------- pouvoirs
  /** Lancer d'éventail-lames : 3 plumes tranchantes en éventail. */
  throwFan() {
    if (!this.active || this.cd > 0 || G.mode !== "foot") return;
    this.cd = 0.6;
    G.player.pose("palm");
    const dir = V3();
    G.camera.getWorldDirection(dir);
    const from = G.player.position.clone().add(V3(0, 1.4, 0)).addScaledVector(dir, 0.8);
    for (const a of [-0.12, 0, 0.12]) {
      const d = dir.clone().applyAxisAngle(V3(0, 1, 0), a);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 1.1), new THREE.MeshBasicMaterial({ map: feather(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide }));
      m.position.copy(from);
      m.lookAt(from.clone().add(d));
      m.rotateX(Math.PI / 2);
      G.scene.add(m);
      this.blades.push({ m, v: d.multiplyScalar(60), life: 1.4 });
    }
    G.audio.whoosh(0.35, 1200, 400, 0.08);
  }

  /** Roue de plumes : la traîne s'ouvre et protège (dégâts réduits) pendant 4 s. */
  wheel() {
    if (!this.active) return;
    this.shield = 4;
    G.audio.tone(520, 0.5, "triangle", 0.08, 1040);
    bus.emit("toast", { text: "🦚 Roue de plumes : protection pendant 4 secondes." });
  }

  /** Créature-plume alliée : oiseau de plumes lumineux qui vole autour de soi (30 s). */
  summon() {
    if (!this.active) return bus.emit("toast", { text: "Transforme-toi d'abord en Paonne Royale.", kind: "warn" });
    this.dismissSpirit();
    const g = new THREE.Group();
    const glow = new THREE.MeshStandardMaterial({ color: 0x0b2a5a, emissive: 0x3fa8ff, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), glow);
    body.scale.set(1, 0.8, 1.6);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), glow);
    head.position.set(0, 0.3, -0.45);
    g.add(body, head);
    const fm = new THREE.MeshBasicMaterial({ map: feather(), transparent: true, alphaTest: 0.2, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 1.2).translate(0, 0.6, 0), fm);
      wing.rotation.z = s * 1.3;
      wing.userData.side = s;
      g.add(wing);
    }
    for (let k = -2; k <= 2; k++) {
      const tf = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 1).translate(0, 0.5, 0), fm);
      tf.rotation.set(Math.PI / 2 + 0.3, 0, k * 0.25);
      tf.position.z = 0.4;
      g.add(tf);
    }
    g.position.copy(G.player.position).add(V3(1.5, 2.2, 0));
    G.scene.add(g);
    this.spirit = { g, t: 30 };
    G.audio.tone(1320, 0.3, "sine", 0.07, 1760);
    bus.emit("toast", { text: "🦚 Une créature-plume alliée apparaît à tes côtés (30 s)." });
  }

  private dismissSpirit() {
    if (this.spirit) G.scene.remove(this.spirit.g);
    this.spirit = null;
  }

  netState() {
    return this.active ? { pk: 1 } : {};
  }

  /** Réduction des dégâts reçus (roue de plumes). */
  damageFactor() {
    return this.active && this.shield > 0 ? 0.3 : 1;
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.t += dt;
    this.cd = Math.max(0, this.cd - dt);
    this.shield = Math.max(0, this.shield - dt);
    const inp = G.input;
    // tourbillon de transformation
    if (this.swirl) {
      this.swirlT += dt;
      const a = this.swirl.geometry.attributes.position as THREE.BufferAttribute;
      const arr = a.array as Float32Array;
      const p = G.player.position;
      for (let i = 0; i < arr.length / 3; i++) {
        const k = i / (arr.length / 3);
        const ang = k * Math.PI * 12 + this.swirlT * 6;
        const r = 1.4 - this.swirlT * 0.5 + Math.sin(k * 20) * 0.2;
        arr[i * 3] = p.x + Math.cos(ang) * Math.max(0.2, r);
        arr[i * 3 + 1] = p.y + k * 2.4 + Math.sin(this.swirlT * 3 + k * 9) * 0.1;
        arr[i * 3 + 2] = p.z + Math.sin(ang) * Math.max(0.2, r);
      }
      a.needsUpdate = true;
      (this.swirl.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - Math.max(0, this.swirlT - 1.1) * 2);
      if (this.swirlT > 1.7) {
        G.scene.remove(this.swirl);
        this.swirl = null;
      }
    }
    // costume : roue ouverte (bouclier ou plané) sinon traîne repliée
    const gliding = this.active && G.mode === "foot" && !G.player.onGround && inp.down("Space", "TouchJump") && G.player.velocity.y < 0;
    if (gliding) G.player.velocity.y = Math.max(G.player.velocity.y, -3);
    this.suit.update(dt, this.t, this.active && (this.shield > 0 || gliding) ? 1 : 0);
    if (this.active && G.mode === "foot") {
      if (inp.hit("KeyQ") && !G.pvp?.on) this.throwFan();
      if (inp.hit("KeyC") && !G.eye?.active) this.wheel();
    }
    if (this.active && G.mode !== "foot" && G.mode !== "ride" && G.mode !== "inspect") {
      // dans un véhicule : on garde le costume mais pas d'attaque
    }
    // éventail-lames
    for (const b of this.blades) {
      b.life -= dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotateZ(dt * 20);
      const p = b.m.position;
      if (G.pvp) {
        for (const [id, r] of G.net?.peers ?? [])
          if ((r as any).state?.pv?.[0] > 0 && !(r as any).state.pv[3] && ((r as any).body.root.position as THREE.Vector3).clone().add(V3(0, 1, 0)).distanceTo(p) < 1.2 && G.pvp.on) {
            G.net.signal(id, { t: "pvp-hit", dmg: 9, k: "eventail" });
            b.life = 0;
          }
        for (const bot of (G.pvp as any).bots ?? []) if (!bot.dead && b.life > 0 && bot.body.position.clone().add(V3(0, 1.1, 0)).distanceTo(p) < 1.2) (G.pvp as any).hitBot(bot, 9), (b.life = 0);
      }
      for (const d of G.eye?.dummies ?? []) if (b.life > 0 && d.g.position.clone().add(V3(0, 1.4, 0)).distanceTo(p) < 1.3) (d.shake = 2), (d.hit += 1), (b.life = 0);
      if (b.life > 0 && (G.physics.pointInSolid(p) || p.y < G.physics.terrain(p.x, p.z))) b.life = 0;
    }
    this.blades = this.blades.filter((b) => (b.life > 0 ? true : (G.scene.remove(b.m), false)));
    // créature-plume : vole en cercle autour du joueur, picore les cibles proches (robots / PvP)
    if (this.spirit) {
      const s = this.spirit;
      s.t -= dt;
      const p = G.player.position;
      const ang = this.t * 1.4;
      const want = V3(p.x + Math.cos(ang) * 2.4, p.y + 2.3 + Math.sin(this.t * 2) * 0.3, p.z + Math.sin(ang) * 2.4);
      s.g.position.lerp(want, Math.min(1, dt * 4));
      s.g.lookAt(want.clone().add(V3(-Math.sin(ang), 0, Math.cos(ang))));
      s.g.children.forEach((c) => {
        if (c.userData.side) c.rotation.z = c.userData.side * (1.1 + Math.sin(this.t * 14) * 0.5);
      });
      if (Math.floor(this.t * 0.5) !== Math.floor((this.t - dt) * 0.5)) {
        // toutes les 2 s : une plume vers la cible la plus proche
        for (const bot of (G.pvp as any)?.bots ?? [])
          if (!bot.dead && bot.body.position.distanceTo(p) < 15) {
            (G.pvp as any).hitBot(bot, 5);
            break;
          }
        if (G.pvp?.on)
          for (const [id, r] of G.net?.peers ?? [])
            if ((r as any).state?.pv?.[0] > 0 && !(r as any).state.pv[3] && (r as any).target.distanceTo(p) < 15) {
              G.net.signal(id, { t: "pvp-hit", dmg: 4, k: "creature" });
              break;
            }
      }
      if (s.t <= 0 || !this.active) this.dismissSpirit();
    }
    // amis transformés en Paonne : costume sur leur avatar
    for (const [id, r] of G.net?.peers ?? []) {
      const on = !!(r as any).state?.pk;
      let suit = this.remote.get(id);
      if (on && !suit) {
        suit = new PeacockSuit((r as any).body);
        this.remote.set(id, suit);
      }
      if (suit) {
        suit.setVisible(on);
        suit.update(dt, this.t, 0);
      }
    }
  }
}
