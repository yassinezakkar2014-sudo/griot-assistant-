// LE PALAIS VOLANT : sur ordre, le Palais Impérial s'arrache du sol avec un bloc de roche et ses remparts,
// monte à 260 m et devient une forteresse volante pilotable. Atterrissage automatique à son emplacement.
// Commandes : W/S avancer/reculer · A/D tourner · Espace monter · C descendre · F atterrir (tactile : joystick + ▲▼).
import * as THREE from "three";
import { G, bus } from "../core";
import { GRAND } from "../world/grandpalace";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type State = "ground" | "rising" | "flying" | "landing";

export class Fortress {
  state: State = "ground";
  private extra = new THREE.Group();
  private pos = V3(); // décalage du centre du palais par rapport à sa place au sol
  private yaw = 0;
  private speed = 0;
  private t = 0;
  private camYaw = 0;
  private flames: THREE.Mesh[] = [];
  private debris!: THREE.Points;
  private debrisV: number[] = [];
  private disabled: { enabled: boolean }[] = [];
  private returnMode: "foot" = "foot";
  private landFrom = { p: V3(), yaw: 0 };

  build() {
    const root = G.grand.root;
    root.add(this.extra);
    this.extra.visible = false;
    const X = GRAND.x,
      Y = GRAND.y,
      Z = GRAND.z;
    // bloc de roche arraché au sol (cône renversé), couronné d'herbe
    const rockM = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 1, flatShading: true });
    const rockG = new THREE.ConeGeometry(300, 230, 14, 5);
    const pa = rockG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i);
      if (y < -114) continue; // la base (le dessus, une fois retourné) reste plate sous l'herbe
      const k = 1 + Math.sin(i * 12.9898) * 0.12;
      pa.setXYZ(i, pa.getX(i) * k, y + Math.sin(i * 78.233) * 8, pa.getZ(i) * k);
    }
    rockG.computeVertexNormals();
    const rock = new THREE.Mesh(rockG, rockM);
    rock.rotation.x = Math.PI;
    rock.position.set(X, Y - 116, Z + 60);
    this.extra.add(rock);
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(300, 300, 1.2, 14), new THREE.MeshStandardMaterial({ color: 0x4f8a3c, roughness: 1, flatShading: true }));
    grass.position.set(X, Y - 0.9, Z + 60);
    this.extra.add(grass);
    // remparts circulaires crénelés et tours
    const stone = new THREE.MeshStandardMaterial({ color: 0xeee4cf, roughness: 0.6 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(292, 292, 14, 64, 1, true), stone);
    (wall.material as THREE.Material).side = THREE.DoubleSide;
    wall.position.set(X, Y + 6, Z + 60);
    this.extra.add(wall);
    const merl = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 3, 2), stone, 160);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      q.setFromAxisAngle(V3(0, 1, 0), -a);
      m4.compose(V3(X + Math.cos(a) * 292, Y + 14.5, Z + 60 + Math.sin(a) * 292), q, V3(1, 1, 1));
      merl.setMatrixAt(i, m4);
    }
    this.extra.add(merl);
    const roofBlue = new THREE.MeshStandardMaterial({ color: 0x1f3f8f, roughness: 0.45 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const tx = X + Math.cos(a) * 292,
        tz = Z + 60 + Math.sin(a) * 292;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 30, 20), stone);
      tw.position.set(tx, Y + 14, tz);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(11, 14, 20), roofBlue);
      cone.position.set(tx, Y + 36, tz);
      this.extra.add(tw, cone);
    }
    // réacteurs sous la roche : flammes bleues
    const flameM = new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    const ringM = new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: 0.8, roughness: 0.3 });
    for (const [dx, dz, s] of [[0, 60, 1.6], [-130, 0, 1], [130, 0, 1], [0, 190, 1], [0, -70, 1]] as const) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(14 * s, 18 * s, 10, 24), ringM);
      const depth = dx === 0 && dz === 60 ? 228 : 120;
      ring.position.set(X + dx, Y - depth, Z + dz);
      const f = new THREE.Mesh(new THREE.ConeGeometry(12 * s, 60 * s, 20, 1, true), flameM);
      f.rotation.x = Math.PI;
      f.position.set(X + dx, Y - depth - 34 * s, Z + dz);
      this.flames.push(f);
      this.extra.add(ring, f);
    }
    const glow = new THREE.PointLight(0x7fd8ff, 4000, 600, 1.6);
    glow.position.set(X, Y - 260, Z + 60);
    this.extra.add(glow);
    // débris qui tombent au décollage
    const n = 600;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.debris = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x8a7458, size: 2.2 }));
    this.debris.frustumCulled = false;
    this.debris.visible = false;
    G.scene.add(this.debris);
    for (let i = 0; i < n; i++) this.debrisV.push(0);

    G.interact.add({
      id: "fortress-takeoff",
      pos: V3(X + 12, Y, Z + 70 + 22),
      radius: 6,
      enabled: () => G.mode === "foot" && this.state === "ground",
      label: () => "🚀 Faire décoller le Palais Impérial",
      action: () => this.takeoff()
    });
    G.palace.updaters.push((dt) => this.update(dt));
    (globalThis as any).__fortressFlying = () => this.state === "flying";
  }

  /** corps physiques du palais (désactivés en vol) */
  private bodies() {
    const root = G.grand.root;
    const inRoot = (o: THREE.Object3D | null | undefined) => {
      for (let p = o; p; p = p.parent) if (p === root) return true;
      return false;
    };
    return G.physics.bodies.filter((b: any) => b.tag === "grand" || (b.follow && inRoot(b.follow)));
  }

  takeoff() {
    if (this.state !== "ground") return this.state === "flying" ? "Le palais vole déjà, Majesté." : "Patience, la manœuvre est en cours.";
    if (G.grand.stealth) G.grand.setStealth(false);
    this.disabled = this.bodies().filter((b) => b.enabled);
    for (const b of this.disabled) b.enabled = false;
    this.state = "rising";
    this.t = 0;
    this.pos.set(0, 0, 0);
    this.yaw = 0;
    this.speed = 0;
    this.camYaw = 0;
    this.extra.visible = true;
    G.mode = "cinematic";
    bus.emit("shake", 1.2);
    G.audio.whoosh(6, 60, 400, 0.5);
    // débris autour du bloc
    const a = this.debris.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const r = 280 * Math.sqrt(Math.random()),
        th = Math.random() * Math.PI * 2;
      a.setXYZ(i, GRAND.x + Math.cos(th) * r, GRAND.y - Math.random() * 20, GRAND.z + 60 + Math.sin(th) * r);
      this.debrisV[i] = -Math.random() * 4;
    }
    a.needsUpdate = true;
    this.debris.visible = true;
    bus.emit("toast", { text: "🚀 Le Palais Impérial s'arrache du sol ! W/S avancer · A/D tourner · Espace/C monter/descendre · F atterrir", kind: "gold" });
    return "Allumage des réacteurs… Le Palais Impérial décolle avec ses remparts ! Vous en prenez les commandes.";
  }

  /** le joueur saute du palais volant en wingsuit ; le palais rentre seul se poser */
  private jumped = false;
  jump() {
    if (this.state !== "flying") return "Le palais doit d'abord voler (« fais décoller le palais »).";
    const c = V3(GRAND.x + this.pos.x, GRAND.y + this.pos.y, GRAND.z + this.pos.z);
    this.land();
    this.jumped = true;
    G.mode = "foot";
    const side = this.yaw + Math.PI / 2;
    G.player.teleport(V3(c.x + Math.sin(side) * 330, c.y - 30, c.z + Math.cos(side) * 330), side + Math.PI);
    G.flight.setKind("wingsuit");
    G.flight.toggle(true);
    bus.emit("mode");
    return "Saut depuis les remparts ! Wingsuit déployée — le palais rentre seul se poser.";
  }

  land() {
    if (this.state !== "flying") return this.state === "ground" ? "Le palais est déjà posé." : "La manœuvre est déjà en cours.";
    this.state = "landing";
    this.t = 0;
    this.landFrom = { p: this.pos.clone(), yaw: this.yaw };
    bus.emit("toast", { text: "🛬 Retour à la place du palais et atterrissage en douceur…" });
    return "Cap sur nos terres : le Palais Impérial revient se poser à sa place.";
  }

  private apply() {
    const root = G.grand.root;
    root.rotation.y = this.yaw;
    // le centre du palais tourne sur lui-même : T = C - R·GRAND
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    const rx = c * GRAND.x + s * GRAND.z,
      rz = -s * GRAND.x + c * GRAND.z;
    root.position.set(GRAND.x + this.pos.x - rx, this.pos.y, GRAND.z + this.pos.z - rz);
  }

  private update(dt: number) {
    if (this.state === "ground") return;
    this.t += dt;
    const inp = G.input;
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      const k = 0.85 + Math.sin(this.t * 30 + i) * 0.12 + (this.state === "rising" ? 0.4 : 0);
      f.scale.set(1, k, 1);
    }
    if (this.debris.visible) {
      const a = this.debris.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        this.debrisV[i] -= 9.8 * dt;
        a.setY(i, Math.max(GRAND.y - 4, a.getY(i) + this.debrisV[i] * dt));
      }
      a.needsUpdate = true;
      if (this.t > 9) this.debris.visible = false;
    }
    if (this.state === "rising") {
      const k = Math.min(1, this.t / 9);
      const e = k * k * (3 - 2 * k);
      this.pos.y = e * 260;
      if (this.t < 3) bus.emit("shake", 0.5);
      if (k >= 1) {
        this.state = "flying";
        (G as any).mode = "fortress";
      }
    } else if (this.state === "flying") {
      const thr = inp.axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]) - inp.touchMove.y;
      const turn = inp.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]) - inp.touchMove.x;
      const up = inp.axis(["KeyC", "ControlLeft", "TouchDown", "TouchThrottleDown"], ["Space", "TouchUp", "TouchThrottleUp"]);
      this.speed += (thr * 60 - this.speed) * Math.min(1, dt * 0.8);
      this.yaw += turn * dt * 0.25;
      this.pos.x += -Math.sin(this.yaw) * this.speed * dt;
      this.pos.z += -Math.cos(this.yaw) * this.speed * dt;
      this.pos.y = Math.max(120, Math.min(1500, this.pos.y + up * 40 * dt));
      const d = Math.hypot(this.pos.x, this.pos.z);
      if (d > 10000) {
        this.pos.x *= 10000 / d;
        this.pos.z *= 10000 / d;
      }
      const look = inp.consumeMouse();
      this.camYaw -= look.x;
      if (inp.hit("KeyF")) this.land();
    } else if (this.state === "landing") {
      const k = Math.min(1, this.t / 12);
      const e = k * k * (3 - 2 * k);
      this.pos.x = this.landFrom.p.x * (1 - e);
      this.pos.z = this.landFrom.p.z * (1 - e);
      const yk = Math.max(0, (k - 0.55) / 0.45);
      this.pos.y = this.landFrom.p.y * (1 - yk * yk * (3 - 2 * yk));
      // revient au cap d'origine par le plus court chemin
      let dy = -this.landFrom.yaw % (Math.PI * 2);
      if (dy > Math.PI) dy -= Math.PI * 2;
      if (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw = this.landFrom.yaw + dy * e;
      if (k >= 1) {
        this.pos.set(0, 0, 0);
        this.yaw = 0;
        this.apply();
        this.extra.visible = false;
        for (const b of this.disabled) b.enabled = true;
        this.disabled = [];
        this.state = "ground";
        bus.emit("shake", 0.8);
        if (!this.jumped) {
          G.mode = this.returnMode;
          G.player.teleport(G.grand.front.clone(), 0);
        }
        this.jumped = false;
        bus.emit("toast", { text: "🏰 Le Palais Impérial s'est reposé à sa place." });
        return;
      }
    }
    this.apply();
    if (this.jumped) return;
    // caméra : derrière et au-dessus du palais
    const cy = this.yaw + this.camYaw;
    const c = V3(GRAND.x + this.pos.x, GRAND.y + this.pos.y, GRAND.z + this.pos.z);
    const dist = this.state === "rising" ? 700 - this.t * 20 : 560;
    G.camera.position.set(c.x + Math.sin(cy) * dist, c.y + (this.state === "rising" ? 60 + this.t * 8 : 190), c.z + Math.cos(cy) * dist);
    G.camera.lookAt(c.x, c.y + 40, c.z);
  }
}
