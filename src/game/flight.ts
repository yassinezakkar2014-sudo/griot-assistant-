// POUVOIRS DE VOL : ailes d'ange (plumes qui battent), cape royale (tissu qui flotte au vent) ou
// jet-pack turbo (flammes). Y : décoller / atterrir · Espace : monter · C : descendre · Maj : vitesse
// · X : tonneau (acrobatie) · menu : looping. Pose « super-héros » à l'horizontale en vol rapide.
import * as THREE from "three";
import { G, bus, damp } from "../core";
import { SEA } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clampN = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export type FlyKind = "ailes" | "cape" | "jetpack" | "wingsuit";
const NAMES: Record<FlyKind, string> = { ailes: "🪽 Ailes d'ange", cape: "🦸 Cape royale", jetpack: "🚀 Jet-pack turbo", wingsuit: "🪂 Wingsuit royale" };

export class FlightPowers {
  kind: FlyKind = "ailes";
  active = false;
  private gear = new THREE.Group();
  private wings: THREE.Group[] = [];
  private cape: THREE.Mesh | null = null;
  private flames: THREE.Mesh[] = [];
  private trail!: THREE.Points;
  private trailI = 0;
  private roll = 0;
  glideSpeed = 26;
  /** parachute ouvert : descente lente jusqu'au sol */
  private chute: THREE.Mesh | null = null;
  private loop = 0;
  private t = 0;

  build() {
    G.player.body.torso.add(this.gear);
    this.gear.visible = false;
    this.makeGear();
    const N = 240;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3).fill(-1e5), 3));
    this.trail = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfe8ff, size: 0.18, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trail.frustumCulled = false;
    G.scene.add(this.trail);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  private makeGear() {
    for (const c of [...this.gear.children]) this.gear.remove(c);
    this.wings = [];
    this.cape = null;
    this.flames = [];
    if (this.kind === "ailes") {
      const feather = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x334455, emissiveIntensity: 0.15 });
      for (const sx of [-1, 1]) {
        const w = new THREE.Group();
        w.position.set(sx * 0.08, 0.42, 0.1);
        for (let k = 0; k < 9; k++) {
          const len = 0.45 + k * 0.07;
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.11, len).translate(0, len / 2, 0), feather);
          f.rotation.z = sx * (-0.35 - k * 0.13);
          f.position.x = sx * k * 0.07;
          w.add(f);
        }
        w.userData.sx = sx;
        this.gear.add(w);
        this.wings.push(w);
      }
    } else if (this.kind === "cape") {
      const geo = new THREE.PlaneGeometry(0.5, 0.95, 6, 12).translate(0, -0.475, 0);
      const cape = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xa8101e, roughness: 0.7, sheen: 0.8, sheenColor: new THREE.Color(0xff6a6a), side: THREE.DoubleSide }));
      cape.position.set(0, 0.52, 0.13);
      cape.userData.base = Float32Array.from(geo.attributes.position.array as Float32Array);
      this.gear.add(cape);
      this.cape = cape;
      const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 12), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.2 }));
      clasp.position.set(0, 0.55, -0.12);
      this.gear.add(clasp);
    } else if (this.kind === "wingsuit") {
      // toile tendue entre les bras et les jambes (aile delta), rouge et or
      const cloth = new THREE.MeshStandardMaterial({ color: 0xb3121f, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x220000 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25, side: THREE.DoubleSide });
      for (const sx of [-1, 1]) {
        const sh = new THREE.Shape();
        sh.moveTo(0, 0.5);
        sh.lineTo(sx * 0.78, 0.42);
        sh.lineTo(sx * 0.2, -0.75);
        sh.lineTo(0, -0.7);
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), cloth);
        m.rotation.x = Math.PI / 2;
        m.position.set(0, 0.2, 0.02);
        m.rotation.x = 0;
        this.gear.add(m);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.025, 0.025), gold);
        edge.position.set(sx * 0.39, 0.66, 0.02);
        edge.rotation.z = sx * -0.1;
        this.gear.add(edge);
      }
      const tail = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.18, -0.3), new THREE.Vector2(0.18, -0.3), new THREE.Vector2(0, -1.25)])), cloth);
      this.gear.add(tail);
    } else {
      const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.25 });
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.1), new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.6, roughness: 0.3 }));
      pack.position.set(0, 0.32, 0.16);
      this.gear.add(pack);
      for (const sx of [-1, 1]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.36, 16), metal);
        tube.position.set(sx * 0.1, 0.28, 0.2);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x6ad8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
        fl.rotation.x = Math.PI;
        fl.position.set(sx * 0.1, 0.0, 0.2);
        this.gear.add(tube, fl);
        this.flames.push(fl);
      }
    }
  }

  setKind(k: FlyKind) {
    this.kind = k;
    this.makeGear();
    this.gear.visible = true;
    if (k !== "wingsuit") bus.emit("toast", { text: `${NAMES[k]} équipé — Y : décoller / atterrir · Espace / C : monter / descendre · Maj : vitesse · X : tonneau` });
  }

  toggle(on = !this.active) {
    if (on && G.mode !== "foot") return bus.emit("toast", { text: "Le vol se lance à pied.", kind: "warn" });
    this.active = on;
    G.player.flying = on;
    this.gear.visible = on || this.gear.visible;
    if (on && this.kind === "wingsuit") {
      this.glideSpeed = 26;
      const p = G.player.position;
      const ground = Math.max(G.physics.terrain(p.x, p.z), -2);
      if (p.y - ground < 120) {
        // largage en altitude : on part de 450 m au-dessus du sol
        G.player.teleport(new THREE.Vector3(p.x, ground + 450, p.z));
        bus.emit("fade");
      }
      G.player.onGround = false;
      G.player.velocity.set(-Math.sin(G.player.yaw) * 20, -2, -Math.cos(G.player.yaw) * 20);
      G.audio.whoosh(1.2, 200, 1600, 0.16);
      bus.emit("toast", { text: "🪂 Wingsuit ! Avancer : piquer (plus vite) · Reculer : se cabrer (ralentir) · Gauche / droite : virer · Y : ouvrir le parachute" });
      G.player.wingsuit = true;
      G.player.flying = true;
      this.gear.visible = true;
      return;
    }
    G.player.wingsuit = false;
    if (on) {
      G.player.velocity.y = 9;
      G.player.onGround = false;
      G.audio.whoosh(0.8, 300, 1800, 0.12);
      bus.emit("toast", { text: `${NAMES[this.kind]} — tu voles ! Espace : monter · C : descendre · Maj : vitesse · X : tonneau · Y : atterrir` });
    } else {
      this.closeChute();
      if (this.kind === "wingsuit") this.gear.visible = false;
      G.player.wingsuit = false;
      G.player.gravityMul = 1;
      G.player.body.hips.rotation.x = 0;
      G.player.body.root.rotation.z = 0;
    }
  }

  barrelRoll() {
    if (this.active && !this.roll) (this.roll = 0.001), G.audio.whoosh(0.5, 500, 1500, 0.08);
  }
  looping() {
    if (this.active && !this.loop) (this.loop = 0.001), G.audio.whoosh(0.9, 300, 1800, 0.1);
  }

  private update(dt: number) {
    this.t += dt;
    const pl = G.player;
    const inp = G.input;
    if (G.mode === "foot" && inp.hit("KeyY")) {
      if (this.active && this.kind === "wingsuit" && !this.chute) this.openChute();
      else this.toggle();
    }
    if (this.active && G.mode !== "foot") this.toggle(false);
    if (!this.active) {
      // ailes / cape repliées quand on marche
      if (this.cape) this.animCape(0.2);
      for (const w of this.wings) w.rotation.y = w.userData.sx * 1.2;
      for (const f of this.flames) f.visible = false;
      return;
    }
    if (inp.hit("KeyX")) this.barrelRoll();
    if (this.kind === "wingsuit") return this.glide(dt);
    pl.gravityMul = 0;
    const up = inp.down("Space", "TouchJump") ? 1 : inp.down("KeyC", "TouchDown") ? -1 : 0;
    const fast = inp.down("ShiftLeft", "ShiftRight", "TouchRun");
    pl.velocity.y = damp(pl.velocity.y, up * (fast ? 18 : 9) + Math.sin(this.t * 2) * 0.3, 4, dt);
    if (pl.onGround && up <= 0 && Math.hypot(pl.velocity.x, pl.velocity.z) < 1) {
      // posé : on atterrit tout seul
      this.toggle(false);
      return bus.emit("toast", { text: "Atterrissage en douceur." });
    }
    const sp = Math.hypot(pl.velocity.x, pl.velocity.z);
    // pose : à l'horizontale quand on file
    const lean = Math.min(1, sp / 30);
    pl.body.hips.rotation.x = damp(pl.body.hips.rotation.x, -1.25 * lean, 4, dt);
    // acrobaties
    if (this.roll) {
      this.roll += dt * 1.4;
      pl.body.root.rotation.z = this.roll * Math.PI * 2;
      if (this.roll >= 1) (this.roll = 0), (pl.body.root.rotation.z = 0);
    }
    if (this.loop) {
      this.loop += dt * 0.9;
      pl.body.hips.rotation.x = -this.loop * Math.PI * 2;
      pl.velocity.y = Math.sin(this.loop * Math.PI * 2) * 14;
      if (this.loop >= 1) this.loop = 0;
    }
    // ailes qui battent / cape au vent / flammes du jet-pack
    for (const w of this.wings) {
      const flap = Math.sin(this.t * (fast ? 10 : 6)) * (0.6 - lean * 0.35);
      w.rotation.y = w.userData.sx * (0.15 + flap);
      w.rotation.x = -0.2 - lean * 0.3;
    }
    if (this.cape) this.animCape(0.4 + lean);
    for (const f of this.flames) {
      f.visible = true;
      f.scale.set(1, (fast ? 2.2 : 1.2) + Math.random() * 0.4, 1);
    }
    // traînée lumineuse
    if (sp > 6) {
      const a = this.trail.geometry.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < 3; k++) {
        a.setXYZ(this.trailI, pl.position.x + (Math.random() - 0.5) * 0.4, pl.position.y + 1 + (Math.random() - 0.5) * 0.4, pl.position.z + (Math.random() - 0.5) * 0.4);
        this.trailI = (this.trailI + 1) % a.count;
      }
      a.needsUpdate = true;
      (this.trail.material as THREE.PointsMaterial).color.setHex(this.kind === "jetpack" ? 0x6ad8ff : this.kind === "cape" ? 0xff8a8a : 0xffffff);
    }
  }

  /** vol plané : la vitesse vient de la pente (piquer accélère, se cabrer ralentit) */
  private glide(dt: number) {
    const pl = G.player;
    const inp = G.input;
    pl.gravityMul = 0;
    if (pl.onGround || pl.position.y < SEA + 0.6) {
      this.closeChute();
      this.toggle(false);
      return bus.emit("toast", { text: this.glideSpeed > 30 ? "🪂 Atterrissage roulé-boulé… quelle descente !" : "🪂 Atterrissage parfait, Majesté." });
    }
    const pitch = clampN(inp.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]) - inp.touchMove.y, -1, 1); // +1 piquer
    const turn = clampN(inp.axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]) + inp.touchMove.x, -1, 1);
    pl.yaw -= turn * dt * 1.1;
    let sink: number;
    if (this.chute) {
      this.glideSpeed = damp(this.glideSpeed, 7, 2, dt);
      sink = 4.5;
      this.chute.scale.setScalar(Math.min(1, this.chute.scale.x + dt * 2));
    } else {
      // énergie : piquer accélère, se cabrer échange la vitesse contre de la portance
      this.glideSpeed = clampN(this.glideSpeed + (pitch * 14 - 2 + (this.glideSpeed < 22 ? 4 : 0)) * dt, 14, 62);
      sink = 7 + pitch * 9 - (pitch < 0 ? -pitch * Math.max(0, this.glideSpeed - 20) * 0.35 : 0);
    }
    const fx = -Math.sin(pl.yaw),
      fz = -Math.cos(pl.yaw);
    pl.velocity.x = damp(pl.velocity.x, fx * this.glideSpeed, 3, dt);
    pl.velocity.z = damp(pl.velocity.z, fz * this.glideSpeed, 3, dt);
    pl.velocity.y = damp(pl.velocity.y, -sink, 2, dt);
    // posture : à plat ventre, inclinée dans les virages
    pl.body.hips.rotation.x = damp(pl.body.hips.rotation.x, this.chute ? 0 : -1.35 - pitch * 0.25, 4, dt);
    pl.body.root.rotation.z = damp(pl.body.root.rotation.z, this.chute ? 0 : turn * 0.6, 4, dt);
    // vent : sifflement selon la vitesse
    if (Math.random() < dt * 2) G.audio.whoosh(0.5, 300 + this.glideSpeed * 15, 900 + this.glideSpeed * 30, 0.02 + this.glideSpeed / 2500);
  }

  private openChute() {
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.6),
      new THREE.MeshStandardMaterial({ color: 0xb3121f, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x200000 })
    );
    c.scale.setScalar(0.05);
    c.position.set(0, 5.5, 0);
    G.player.body.root.add(c);
    this.chute = c;
    G.audio.whoosh(0.6, 800, 200, 0.2);
    bus.emit("toast", { text: "🪂 Parachute ouvert : descente en douceur." });
  }
  private closeChute() {
    if (!this.chute) return;
    this.chute.removeFromParent();
    this.chute.geometry.dispose();
    this.chute = null;
  }

  private animCape(strength: number) {
    const c = this.cape!;
    const base = c.userData.base as Float32Array;
    const pos = c.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1];
      const d = -y; // 0 en haut, 0.95 en bas
      pos.setZ(i, base[i * 3 + 2] + d * d * strength * 0.9 + Math.sin(this.t * 7 + d * 6 + base[i * 3] * 4) * 0.04 * d * (0.5 + strength));
      pos.setY(i, y + d * d * strength * 0.25);
    }
    pos.needsUpdate = true;
    c.geometry.computeVertexNormals();
  }
}
export const FLY_NAMES = NAMES;
void V3;
