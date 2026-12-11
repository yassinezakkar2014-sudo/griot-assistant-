// MONDE SOUS-MARIN : la cité d'Atlantis Royale au fond de l'océan (sud-ouest du royaume) — dômes de
// verre lumineux, coraux, algues qui ondulent, bancs de poissons, épave de galion avec coffres au trésor,
// méduses. On y descend en sous-marin depuis la marina (ou en nageant) ; sous l'eau : nage libre
// (Espace = monter, C = descendre), lumière bleue, rayons de soleil, bulles.
import * as THREE from "three";
import { G, bus } from "../core";
import { SEA } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** centre de la cité (fond à −40 m) */
export const ATLANTIS = { x: -2350, z: -1850, r: 720, floor: -40 };

export class Underwater {
  inside = false;
  private fish: { im: THREE.InstancedMesh; data: { a: number; r: number; y: number; s: number; cx: number; cz: number }[] }[] = [];
  private kelp!: THREE.InstancedMesh;
  private kelpData: { x: number; z: number; h: number; p: number }[] = [];
  private jelly: THREE.Group[] = [];
  private bubbles!: THREE.Points;
  private overlay!: HTMLElement;
  private chests: { m: THREE.Group; open: boolean }[] = [];
  private t = 0;
  private sub!: THREE.Group;
  private subRide: { t: number; from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  private savedFog = 0;
  private idol: THREE.Mesh | null = null;

  build() {
    const { x: X, z: Z, floor: F } = ATLANTIS;
    // le sol de la zone est plat (terrain) et la physique laisse descendre sous la surface ici
    (G.physics as any).deepZone = (x: number, z: number) => Math.hypot(x - X, z - Z) < ATLANTIS.r + 80;
    const root = new THREE.Group();
    G.scene.add(root);
    const sand = new THREE.Mesh(new THREE.CircleGeometry(ATLANTIS.r + 60, 64), new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 1 }));
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(X, F + 0.05, Z);
    sand.receiveShadow = true;
    root.add(sand);
    // ---- dômes de verre
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 });
    const marble = new THREE.MeshStandardMaterial({ color: 0xeaf4f8, roughness: 0.4 });
    const domes: [number, number, number][] = [[0, 0, 70], [140, 60, 40], [-130, 80, 38], [60, -150, 34], [-90, -140, 30]];
    // Grande Atlantis : un deuxième anneau de quartiers sous dôme
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3;
      domes.push([Math.cos(a) * 420, Math.sin(a) * 420, 34 + (k % 3) * 12]);
    }
    for (const [dx, dz, r] of domes) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), glass);
      d.position.set(X + dx, F, Z + dz);
      root.add(d);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.8, 8, 64), gold);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(X + dx, F + 0.4, Z + dz);
      root.add(ring);
      // bâtiments sous le dôme
      for (let k = 0; k < Math.round(r / 6); k++) {
        const a = (k / Math.round(r / 6)) * Math.PI * 2;
        const rr = r * (0.3 + (k % 3) * 0.17);
        const h = 6 + ((k * 7) % 5) * 4 + (dx === 0 && dz === 0 ? 10 : 0);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.6, h, 12), marble);
        b.position.set(X + dx + Math.cos(a) * rr, F + h / 2, Z + dz + Math.sin(a) * rr);
        root.add(b);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0, emissive: [0x3fd8ff, 0xff6ac8, 0x7cff6b][k % 3], emissiveIntensity: 1.4 }));
        cap.position.set(b.position.x, F + h, b.position.z);
        root.add(cap);
        G.physics.addBox({ x: b.position.x - 2.6, y: F, z: b.position.z - 2.6 }, { x: b.position.x + 2.6, y: F + h, z: b.position.z + 2.6 }, "atlantis");
      }
    }
    // tour-palais centrale
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 45, 24), marble);
    tower.position.set(X, F + 22.5, Z);
    root.add(tower);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(8, 12, 24), gold);
    crown.position.set(X, F + 51, Z);
    root.add(crown);
    G.physics.addBox({ x: X - 6, y: F, z: Z - 6 }, { x: X + 6, y: F + 45, z: Z + 6 }, "atlantis");
    // ---- tunnels de verre entre la cité centrale et les quartiers
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3;
      const len = 420 - 70 - 34;
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, len, 20, 1, true), glass);
      tube.rotation.z = Math.PI / 2;
      tube.rotation.y = -a;
      tube.position.set(X + Math.cos(a) * (70 + len / 2), F + 5, Z + Math.sin(a) * (70 + len / 2));
      root.add(tube);
      const lane = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 3), new THREE.MeshStandardMaterial({ color: 0, emissive: 0x3fd8ff, emissiveIntensity: 1.2 }));
      lane.rotation.y = -a;
      lane.position.set(tube.position.x, F + 0.25, tube.position.z);
      root.add(lane);
    }
    // ---- temple englouti (colonnes brisées) et fosse lumineuse
    const TX = X - 520,
      TZ = Z + 380;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const h = 6 + ((k * 5) % 7) * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, h, 14), marble);
      col.position.set(TX + Math.cos(a) * 22, F + h / 2, TZ + Math.sin(a) * 22);
      col.rotation.z = (k % 4 === 0 ? 0.3 : 0);
      root.add(col);
      G.physics.addBox({ x: col.position.x - 1.3, y: F, z: col.position.z - 1.3 }, { x: col.position.x + 1.3, y: F + h, z: col.position.z + 1.3 }, "atlantis");
    }
    const idol = new THREE.Mesh(new THREE.OctahedronGeometry(4), new THREE.MeshStandardMaterial({ color: 0x0a2a3a, emissive: 0x3fffd8, emissiveIntensity: 1.8, metalness: 0.8 }));
    idol.position.set(TX, F + 8, TZ);
    idol.userData.spin = true;
    root.add(idol);
    this.idol = idol;
    G.world.markers.push({ id: "atl-temple", name: "Temple englouti (Atlantis)", pos: V3(TX, 0, TZ), icon: "🔱", visible: () => true });
    // ---- coraux
    const coralCols = [0xff6a6a, 0xff9a3a, 0xc86aff, 0xff6ac8, 0xffd23b, 0x3fd8c8];
    const coralGeo = new THREE.IcosahedronGeometry(1, 0);
    const coral = new THREE.InstancedMesh(coralGeo, new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), 1100);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    let n = 0;
    for (let k = 0; k < 2600 && n < 1100; k++) {
      const a = Math.random() * Math.PI * 2,
        r = 80 + Math.random() * (ATLANTIS.r - 60);
      const x = X + Math.cos(a) * r,
        z = Z + Math.sin(a) * r;
      if (domes.some(([dx, dz, dr]) => Math.hypot(x - X - dx, z - Z - dz) < dr + 4)) continue;
      const s = 0.6 + Math.random() * 2.2;
      q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * 6, Math.random()));
      m4.compose(V3(x, F + s * 0.5, z), q, V3(s, s * (0.6 + Math.random() * 1.6), s));
      coral.setMatrixAt(n, m4);
      coral.setColorAt(n, c.setHex(coralCols[n % coralCols.length]));
      n++;
    }
    coral.count = n;
    root.add(coral);
    // ---- algues (ondulent)
    this.kelp = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.15, 1, 5).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x2f7a3a, roughness: 0.8 }), 600);
    for (let k = 0; k < 600; k++) {
      const a = Math.random() * Math.PI * 2,
        r = 60 + Math.random() * ATLANTIS.r;
      this.kelpData.push({ x: X + Math.cos(a) * r, z: Z + Math.sin(a) * r, h: 5 + Math.random() * 12, p: Math.random() * 6 });
    }
    root.add(this.kelp);
    // ---- poissons (bancs)
    for (const [col, count, s] of [[0xffb03a, 60, 0.35], [0x3fa8ff, 80, 0.28], [0xff5a8a, 40, 0.45], [0xffffff, 30, 0.6], [0x7cff6b, 50, 0.3], [0xffd23b, 60, 0.32], [0x8a5aff, 30, 0.5]] as [number, number, number][]) {
      const geo = new THREE.ConeGeometry(0.4, 1.2, 6).rotateX(Math.PI / 2);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: col, metalness: 0.4, roughness: 0.3, emissive: col, emissiveIntensity: 0.15 }), count);
      im.frustumCulled = false;
      const cx = X + (Math.random() - 0.5) * 900,
        cz = Z + (Math.random() - 0.5) * 900;
      const data = Array.from({ length: count }, () => ({ a: Math.random() * Math.PI * 2, r: 20 + Math.random() * 40, y: F + 5 + Math.random() * 25, s: s * (0.7 + Math.random() * 0.6), cx, cz }));
      root.add(im);
      this.fish.push({ im, data });
    }
    // ---- méduses lumineuses
    for (let k = 0; k < 30; k++) {
      const g = new THREE.Group();
      const bell = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc8a0ff, emissive: 0x8a5aff, emissiveIntensity: 1, transparent: true, opacity: 0.6 }));
      g.add(bell);
      for (let i = 0; i < 6; i++) {
        const tn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.5, 4), new THREE.MeshBasicMaterial({ color: 0xd8c0ff, transparent: true, opacity: 0.5 }));
        tn.position.set(Math.cos(i) * 0.7, -1.2, Math.sin(i) * 0.7);
        g.add(tn);
      }
      g.position.set(X + (Math.random() - 0.5) * 1300, F + 10 + Math.random() * 20, Z + (Math.random() - 0.5) * 1300);
      g.userData.base = g.position.y;
      root.add(g);
      this.jelly.push(g);
    }
    // ---- épave de galion + coffres
    const wreck = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3420, roughness: 0.95 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 32), wood);
    hull.position.y = 2;
    hull.rotation.z = 0.35;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 20, 8), wood);
    mast.position.set(2, 9, 2);
    mast.rotation.z = 0.7;
    wreck.add(hull, mast);
    wreck.position.set(X + 260, F, Z - 200);
    wreck.rotation.y = 0.6;
    root.add(wreck);
    G.physics.addBox({ x: X + 250, y: F, z: Z - 215 }, { x: X + 270, y: F + 5, z: Z - 185 }, "wreck");
    for (const [dx, dz] of [[248, -178], [272, -222], [-60, 210], [180, 190], [-250, -60]]) {
      const ch = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 1), new THREE.MeshStandardMaterial({ color: 0x6a3a1a }));
      body.position.y = 0.5;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 1.1), gold);
      lid.position.set(0, 1.15, 0);
      ch.add(body, lid);
      ch.position.set(X + dx, F, Z + dz);
      root.add(ch);
      const chest = { m: ch, open: false };
      this.chests.push(chest);
      G.interact.add({
        id: `atl-chest-${dx}`,
        pos: ch.position.clone().add(V3(0, 1, 0)),
        radius: 2.6,
        enabled: () => G.mode === "foot" && !chest.open,
        label: () => "🪙 Ouvrir le coffre au trésor",
        action: () => {
          chest.open = true;
          lid.rotation.x = -1.2;
          lid.position.z = -0.4;
          const gain = 150 + Math.floor(Math.random() * 200);
          bus.emit("coins", gain);
          bus.emit("toast", { text: `🪙 Trésor englouti : +${gain} pièces !` });
          G.audio.tone(988, 0.3, "triangle", 0.08, 1480);
        }
      });
    }
    // ---- bulles et voile bleu
    const BN = 400;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(BN * 3), 3));
    this.bubbles = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xdff8ff, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false }));
    this.bubbles.frustumCulled = false;
    this.bubbles.visible = false;
    G.scene.add(this.bubbles);
    this.overlay = document.createElement("div");
    this.overlay.className = "underwater-fx";
    document.body.appendChild(this.overlay);
    // ---- sous-marin de la marina
    this.sub = new THREE.Group();
    const subBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.6, 7, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf2c21a, metalness: 0.5, roughness: 0.35 }));
    subBody.rotation.x = Math.PI / 2;
    const tower2 = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 1.6, 16), subBody.material);
    tower2.position.set(0, 1.8, -0.8);
    const port = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshStandardMaterial({ color: 0x0a2a4a, emissive: 0x3fa8ff, emissiveIntensity: 0.8 }));
    port.position.set(1.62, 0.2, -2);
    port.rotation.y = Math.PI / 2;
    this.sub.add(subBody, tower2, port);
    this.sub.position.set(-2000, SEA + 0.3, 455);
    G.scene.add(this.sub);
    G.interact.add({ id: "submarine", pos: V3(-2000, 5.6, 466), radius: 6, enabled: () => G.mode === "foot", label: () => "🐠 Plonger vers Atlantis Royale (sous-marin)", action: () => this.dive() });
    G.world.markers.push({ id: "atlantis", name: "Atlantis Royale (sous-marin)", pos: V3(X, 0, Z), icon: "🐠", visible: () => true });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  /** Sonar du Mode Aqua : révèle le coffre au trésor le plus proche (lueur) et sa direction. */
  sonar(from: THREE.Vector3) {
    const left = this.chests.filter((c) => !c.open);
    if (!left.length) return "Sonar : tous les coffres d'Atlantis ont été ouverts !";
    const c = left.sort((a, b) => a.m.position.distanceTo(from) - b.m.position.distanceTo(from))[0];
    c.m.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && "emissive" in m) (m.emissive.setHex(0xffd23b), (m.emissiveIntensity = 1.5));
    });
    const d = c.m.position.distanceTo(from);
    return `📡 Sonar : coffre au trésor à ${Math.round(d)} m — il brille maintenant en doré.`;
  }

  /** Descente en sous-marin depuis la marina jusqu'au cœur de la cité. */
  dive() {
    if (G.mode !== "foot") return "Descends d'abord du véhicule.";
    bus.emit("fade");
    this.subRide = { t: 0, from: this.sub.position.clone(), to: V3(ATLANTIS.x + 30, ATLANTIS.floor + 8, ATLANTIS.z + 80) };
    this.sub.position.copy(this.subRide.to);
    G.player.teleport(V3(ATLANTIS.x + 26, ATLANTIS.floor + 0.2, ATLANTIS.z + 86), 0);
    G.audio.whoosh(2, 400, 80, 0.15);
    bus.emit("toast", { text: "🐠 Bienvenue à Atlantis Royale ! Espace : monter · C : descendre · coffres au trésor dans l'épave. Remonte en nageant vers la surface." });
    return "Plongée vers Atlantis Royale !";
  }

  surface() {
    bus.emit("fade");
    this.sub.position.copy(V3(-2000, SEA + 0.3, 455));
    G.player.teleport(V3(-2040, 5.0, 470), -Math.PI / 2);
  }

  private update(dt: number) {
    this.t += dt;
    const cam = G.camera.position;
    const under = cam.y < SEA - 0.3 && !(G.env as any).space && !(G as any).inVault?.();
    const env = G.env as any;
    // ambiance sous l'eau (partout où la caméra passe sous la surface)
    this.overlay.classList.toggle("on", under);
    if (under) {
      if (!this.inside) this.savedFog = env.fog.density;
      env.fog.color.setRGB(0.04, 0.22, 0.34);
      env.fog.density = (G as any).dryZone?.(cam.x, cam.z) ? 0.0035 : 0.012;
      G.scene.background = env.fog.color;
      env.sky.visible = false;
    }
    this.inside = under;
    const pl = G.player;
    const near = Math.hypot(pl.position.x - ATLANTIS.x, pl.position.z - ATLANTIS.z) < ATLANTIS.r + 80;
    // nage
    if (G.mode === "foot" && near && pl.position.y < SEA - 1 && !(G as any).dryZone?.(pl.position.x, pl.position.z)) {
      pl.gravityMul = 0.12;
      const inp = G.input;
      if (inp.down("Space", "TouchJump")) pl.velocity.y = Math.min(pl.velocity.y + 18 * dt, 5);
      else if (inp.down("KeyC", "TouchDown")) pl.velocity.y = Math.max(pl.velocity.y - 18 * dt, -5);
      else pl.velocity.y *= 1 - dt * 2;
      if (pl.position.y > SEA - 1.6 && pl.velocity.y > 0) {
        // retour à la surface : on remonte sur le ponton de la marina
        this.surface();
      }
    } else if (pl.gravityMul === 0.12) pl.gravityMul = 1;
    // bulles autour de la caméra
    this.bubbles.visible = under;
    if (under) {
      const a = this.bubbles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) + dt * (1 + (i % 4) * 0.5);
        if (y > SEA || Math.abs(a.getX(i) - cam.x) > 30 || Math.abs(a.getZ(i) - cam.z) > 30) {
          a.setXYZ(i, cam.x + (Math.random() - 0.5) * 50, cam.y - 15 + Math.random() * 10, cam.z + (Math.random() - 0.5) * 50);
          continue;
        }
        a.setY(i, y);
      }
      a.needsUpdate = true;
    }
    if (Math.hypot(cam.x - ATLANTIS.x, cam.z - ATLANTIS.z) > 2500) return;
    // algues
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.kelpData.forEach((k, i) => {
      q.setFromEuler(new THREE.Euler(Math.sin(this.t * 0.8 + k.p) * 0.15, 0, Math.cos(this.t * 0.6 + k.p) * 0.15));
      m4.compose(V3(k.x, ATLANTIS.floor, k.z), q, V3(1, k.h, 1));
      this.kelp.setMatrixAt(i, m4);
    });
    this.kelp.instanceMatrix.needsUpdate = true;
    // poissons
    for (const sch of this.fish) {
      sch.data.forEach((f, i) => {
        f.a += dt * (0.3 + f.s * 0.2);
        const x = f.cx + Math.cos(f.a) * f.r,
          z = f.cz + Math.sin(f.a) * f.r;
        q.setFromAxisAngle(V3(0, 1, 0), -f.a);
        m4.compose(V3(x, f.y + Math.sin(f.a * 3) * 0.6, z), q, V3(f.s, f.s, f.s));
        sch.im.setMatrixAt(i, m4);
      });
      sch.im.instanceMatrix.needsUpdate = true;
    }
    for (const j of this.jelly) {
      j.position.y = j.userData.base + Math.sin(this.t * 0.7 + j.position.x) * 2;
      j.scale.y = 1 + Math.sin(this.t * 2 + j.position.z) * 0.15;
    }
    this.sub.rotation.z = Math.sin(this.t) * 0.03;
    if (this.idol) (this.idol.rotation.y += dt * 0.6), (this.idol.position.y = ATLANTIS.floor + 8 + Math.sin(this.t) * 0.8);
    void this.savedFog;
  }
}
