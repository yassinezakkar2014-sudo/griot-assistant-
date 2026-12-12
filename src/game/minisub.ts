// MINI SOUS-MARIN ROYAL : un petit sous-marin personnel (2 places, coque or et ivoire, dôme de verre)
// amarré à la marina. On le pilote librement : en surface ou en plongée jusqu'au fond, phare, sonar
// de profondeur, bulles. W/S : avancer / reculer · A/D : tourner · Espace / C : monter / plonger · E : quitter.
import * as THREE from "three";
import { G, bus, damp } from "../core";
import { SEA } from "../world/terrain";
import { ATLANTIS } from "./underwater";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const DOCK = V3(-1985, SEA - 0.2, 488);

export class MiniSub {
  root = new THREE.Group();
  active = false;
  speed = 0;
  yaw = Math.PI;
  private prop!: THREE.Group;
  private lampOn = false;
  private beam!: THREE.Mesh;
  private hud!: HTMLElement;
  private camPos = V3();
  private vy = 0;
  /** replace la caméra d'un coup (montée à bord, téléportation) */
  snap = true;
  private t = 0;

  build() {
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0b44a, metalness: 0.9, roughness: 0.25 });
    const ivory = new THREE.MeshStandardMaterial({ color: 0xf4efe2, metalness: 0.3, roughness: 0.35 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fe0ff, transmission: 0.6, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0 });
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.25, 3.6, 8, 20), ivory);
    hull.rotation.x = Math.PI / 2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.28, 0.35, 24, 1, true), gold);
    band.rotation.x = Math.PI / 2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
    dome.position.set(0, 0.85, -0.9);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 1.2), gold);
    tower.position.set(0, 1.4, 0.7);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 5), gold);
    crown.position.set(0, 1.95, 0.7);
    crown.rotation.x = Math.PI / 2;
    this.root.add(hull, band, dome, tower, crown);
    // sièges visibles sous le dôme
    const seatM = new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.6 });
    for (const sx of [-0.4, 0.4]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), seatM);
      seat.position.set(sx, 0.3, -0.7);
      this.root.add(seat);
    }
    // ailerons
    for (const sx of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.7), gold);
      fin.position.set(sx * 1.4, 0, 1.6);
      this.root.add(fin);
    }
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, 0.7), gold);
    rudder.position.set(0, 0.2, 2.6);
    this.root.add(rudder);
    // hélice
    this.prop = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.05), gold);
      b.position.y = 0.35;
      const g = new THREE.Group();
      g.rotation.z = (k / 4) * Math.PI * 2;
      g.add(b);
      this.prop.add(g);
    }
    this.prop.position.set(0, 0, 3.0);
    this.root.add(this.prop);
    // phare : faisceau visible dans l'eau (pas de vraie lumière : on garde l'iPad fluide)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xeaf8ff }));
    bulb.position.set(0, 0.2, -2.5);
    this.root.add(bulb);
    this.beam = new THREE.Mesh(
      new THREE.ConeGeometry(4, 22, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -13.5),
      new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    this.beam.visible = false;
    this.root.add(this.beam);
    this.root.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    this.park();
    G.scene.add(this.root);

    this.hud = document.createElement("div");
    this.hud.className = "train-hud";
    this.hud.hidden = true;
    document.body.appendChild(this.hud);

    G.interact.add({
      id: "minisub",
      pos: DOCK.clone().add(V3(0, 4.6, -6)),
      radius: 6,
      enabled: () => G.mode === "foot" && !this.active,
      label: () => "🟡 Piloter le Mini sous-marin royal",
      action: () => bus.emit("toast", { text: this.board() })
    });
    // ponton d'accès
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 10), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 }));
    deck.position.set(DOCK.x + 4.5, 4.2, DOCK.z - 6);
    G.scene.add(deck);
    G.physics.addBox(V3(DOCK.x + 2, 3.8, DOCK.z - 11), V3(DOCK.x + 7, 4.4, DOCK.z - 1), "minisub");
    G.world.markers.push({ id: "minisub", name: "Mini sous-marin royal", pos: DOCK.clone(), icon: "🟡", visible: () => true });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  private park() {
    this.root.position.copy(DOCK);
    this.yaw = Math.PI;
    this.speed = 0;
    this.root.rotation.set(0, this.yaw, 0);
  }

  board(): string {
    if (this.active) return "Vous êtes déjà aux commandes.";
    if (G.mode !== "foot") return "Descendez d'abord du véhicule.";
    if (this.root.position.distanceTo(G.player.position) > 40) this.park();
    this.active = true;
    (G as any).mode = "sub";
    G.player.hideBody = true;
    this.snap = true;
    this.hud.hidden = false;
    bus.emit("mode");
    bus.emit("fade");
    G.audio.whoosh(1, 600, 200, 0.12);
    return "🟡 Mini sous-marin : W/S avancer · A/D tourner · Espace/C monter/plonger · L phare · E quitter.";
  }

  leave() {
    if (!this.active) return "Vous n'êtes pas dans le sous-marin.";
    this.active = false;
    if (G.races.run?.c.id === "abysses") G.races.stop();
    this.lampOn = false;
    this.beam.visible = false;
    this.hud.hidden = true;
    G.mode = "foot";
    G.player.hideBody = false;
    // retour automatique au ponton (on ne laisse pas le joueur au fond de l'eau)
    this.park();
    G.player.teleport(DOCK.clone().add(V3(4.5, 4.7, -6)), Math.PI);
    bus.emit("mode");
    bus.emit("fade");
    return "Retour à la marina. Le mini sous-marin est amarré.";
  }

  private floor(x: number, z: number) {
    const nearAtl = Math.hypot(x - ATLANTIS.x, z - ATLANTIS.z) < ATLANTIS.r + 60;
    return (nearAtl ? ATLANTIS.floor : G.physics.terrain(x, z)) + 1.6;
  }

  private update(dt: number) {
    this.t += dt;
    if (!this.active) {
      // flotte doucement à quai
      this.root.position.y = DOCK.y + Math.sin(this.t * 1.2) * 0.12;
      this.root.rotation.z = Math.sin(this.t) * 0.03;
      return;
    }
    if ((G.mode as string) !== "sub") return this.leave(), undefined;
    const inp = G.input;
    const thr = inp.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]) - inp.touchMove.y;
    const turn = inp.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]) - inp.touchMove.x;
    const up = inp.axis(["KeyC", "ControlLeft", "TouchDown", "TouchThrottleDown"], ["Space", "TouchUp", "TouchThrottleUp", "TouchJump"]);
    const fast = inp.down("ShiftLeft", "ShiftRight", "TouchRun");
    this.speed = damp(this.speed, thr * (fast ? 26 : 14), 1.2, dt);
    this.yaw += turn * dt * 0.9;
    this.vy = damp(this.vy, up * 6, 1.5, dt);
    const p = this.root.position;
    const nx = p.x - Math.sin(this.yaw) * this.speed * dt,
      nz = p.z - Math.cos(this.yaw) * this.speed * dt;
    // côte ou dôme du palais sous-marin : on ne passe pas
    const blocked = this.floor(nx, nz) > SEA - 0.4 || (G as any).dryZone?.(nx, nz);
    if (!blocked) (p.x = nx), (p.z = nz);
    else this.speed *= -0.3;
    p.y = Math.min(SEA - 0.2, Math.max(this.floor(p.x, p.z), p.y + this.vy * dt));
    this.root.rotation.set(-this.vy * 0.05 + (p.y > SEA - 0.5 ? Math.sin(this.t * 1.5) * 0.03 : 0), this.yaw, -turn * Math.min(1, Math.abs(this.speed) / 10) * 0.18);
    this.prop.rotation.z += dt * this.speed * 2;
    if (inp.hit("KeyL")) this.toggleLamp();
    const depth = SEA - p.y;
    if (depth > 6 && !this.lampOn && !this.beam.userData.off) this.toggleLamp(true);
    if (inp.hit("KeyE", "KeyF")) return this.leave(), undefined;
    // le joueur suit le sous-marin (chargement du monde, multijoueur)
    G.player.position.copy(p);
    // caméra derrière
    const look = inp.consumeMouse();
    this.beam.userData.cam = (this.beam.userData.cam ?? 0) - look.x;
    const cy = this.yaw + this.beam.userData.cam;
    const want = V3(p.x + Math.sin(cy) * 12, p.y + 4, p.z + Math.cos(cy) * 12);
    if (this.snap) (this.camPos.copy(want), (this.snap = false));
    else this.camPos.lerp(want, 1 - Math.exp(-dt * 4));
    G.camera.position.copy(this.camPos);
    G.camera.lookAt(p.x, p.y + 1, p.z);
    this.hud.innerHTML = `🟡 <b>Mini sous-marin</b> · ${Math.round(Math.abs(this.speed) * 3.6)} km/h · profondeur ${Math.max(0, Math.round(depth))} m <small>fond à ${Math.max(0, Math.round(p.y - this.floor(p.x, p.z) + 1.6))} m</small>`;
    if (depth > 2 && Math.random() < dt * Math.abs(this.speed) * 0.2) G.audio.tone(180 + Math.random() * 120, 0.08, "sine", 0.02);
  }

  toggleLamp(on = !this.lampOn) {
    this.lampOn = on;
    this.beam.visible = on;
    this.beam.userData.off = !on;
  }
}
