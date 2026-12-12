// CATACLYSMES ROYAUX (purement spectaculaires, sans dégâts ni danger) :
//  • MÉTÉORITE GÉANTE : un astéroïde de 250 m fonce vers le royaume, le ciel rougit, l'alerte royale sonne ;
//    au dernier moment le BOUCLIER ROYAL (dôme d'énergie) s'allume, l'impact explose en lumière et en éclats.
//  • TSUNAMI GELÉ : une vague de 110 m se lève au large et déferle vers vous… puis gèle d'un coup.
//    La mer gèle aussi : on marche sur la banquise jusqu'à la vague et on l'escalade jusqu'à la crête.
import * as THREE from "three";
import { G, bus, clamp } from "../core";
import { SEA } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rockGeo(r: number) {
  const g = new THREE.IcosahedronGeometry(r, 4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const k = 1 + 0.18 * Math.sin(n.x * 5 + n.y * 3) * Math.cos(n.z * 4) + 0.08 * Math.sin(n.y * 13 + n.x * 7) - 0.12 * Math.max(0, Math.sin(n.x * 9 - n.z * 6));
    v.copy(n).multiplyScalar(r * k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function lavaTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = "#ff7a1a";
  x.lineCap = "round";
  for (let i = 0; i < 40; i++) {
    x.lineWidth = 1 + Math.random() * 3;
    x.beginPath();
    let px = Math.random() * 256,
      py = Math.random() * 256;
    x.moveTo(px, py);
    for (let k = 0; k < 6; k++) x.lineTo((px += (Math.random() - 0.5) * 50), (py += (Math.random() - 0.5) * 50));
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function glowTex(inner: string, outer: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ====================================================================== MÉTÉORITE
export class Meteor {
  active = false;
  private t = 0;
  private T = 32; // impact au bout de 32 s
  private group = new THREE.Group();
  private rock!: THREE.Mesh;
  private trail!: THREE.Mesh;
  private halo!: THREE.Sprite;
  private shield!: THREE.Mesh;
  private wave!: THREE.Mesh;
  private sparks!: THREE.Points;
  private sparkV!: Float32Array;
  private frags: { m: THREE.Mesh; v: THREE.Vector3; r: THREE.Vector3 }[] = [];
  private flash!: HTMLElement;
  private target = V3();
  private from = V3();
  private boom = false;

  build() {
    const rockM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.95, emissive: 0xffffff, emissiveMap: lavaTex(), emissiveIntensity: 1.4 });
    this.rock = new THREE.Mesh(rockGeo(130), rockM);
    this.trail = new THREE.Mesh(
      new THREE.ConeGeometry(150, 1400, 24, 1, true).translate(0, 700, 0),
      new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex("rgba(255,240,200,1)", "rgba(255,110,30,0.6)"), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.halo.scale.setScalar(900);
    this.group.add(this.trail, this.halo, this.rock);
    this.group.visible = false;
    // bouclier royal : dôme hexagonal lumineux
    const hex = document.createElement("canvas");
    hex.width = hex.height = 256;
    const hx = hex.getContext("2d")!;
    hx.strokeStyle = "rgba(120,220,255,1)";
    hx.lineWidth = 3;
    const R = 32;
    for (let row = -1; row < 6; row++)
      for (let col = -1; col < 6; col++) {
        const cx = col * R * 1.5,
          cy = row * R * Math.sqrt(3) + (col % 2 ? (R * Math.sqrt(3)) / 2 : 0);
        hx.beginPath();
        for (let k = 0; k <= 6; k++) hx.lineTo(cx + Math.cos((k * Math.PI) / 3) * R, cy + Math.sin((k * Math.PI) / 3) * R);
        hx.stroke();
      }
    const ht = new THREE.CanvasTexture(hex);
    ht.wrapS = ht.wrapT = THREE.RepeatWrapping;
    ht.repeat.set(24, 10);
    this.shield = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x5ad8ff, map: ht, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.shield.visible = false;
    this.wave = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 96),
      new THREE.MeshBasicMaterial({ color: 0xfff0d0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    this.wave.visible = false;
    // étincelles de l'explosion
    const N = G.mobile ? 900 : 2000;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    this.sparkV = new Float32Array(N * 3);
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc070, size: 6, map: glowTex("rgba(255,255,255,1)", "rgba(255,160,60,0.7)"), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(rockGeo(14 + Math.random() * 26), rockM);
      m.visible = false;
      G.scene.add(m);
      this.frags.push({ m, v: V3(), r: V3() });
    }
    G.scene.add(this.group, this.shield, this.wave, this.sparks);
    this.flash = document.createElement("div");
    this.flash.className = "impact-flash";
    document.body.appendChild(this.flash);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  start(): string {
    if (this.active) return "La météorite est déjà en approche !";
    this.active = true;
    this.boom = false;
    this.t = 0;
    const p = G.mode === "ship" ? G.ship.root.position : G.player.position;
    this.target.set(p.x, Math.max(p.y, SEA) + 1250, p.z); // point d'impact : sur le bouclier, au-dessus de vous
    const a = Math.random() * Math.PI * 2;
    this.from.set(p.x + Math.cos(a) * 9000, 6500, p.z + Math.sin(a) * 9000);
    this.group.visible = true;
    this.shield.position.set(p.x, Math.max(G.physics.terrain(p.x, p.z), SEA) - 40, p.z);
    bus.emit("royal:alert", true);
    bus.emit("toast", { text: "☄️ ALERTE : une MÉTÉORITE GÉANTE fonce droit sur le royaume ! Regardez le ciel…", kind: "warn" });
    G.audio.tone(70, 4, "sawtooth", 0.05, 40);
    return "Une météorite géante arrive ! Levez les yeux, Majesté.";
  }

  private update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    const k = clamp(this.t / this.T, 0, 1);
    const env = G.env as any;
    if (!this.boom) {
      // trajectoire accélérée vers le point d'impact
      const e = k * k;
      const pos = this.from.clone().lerp(this.target, e);
      this.group.position.copy(pos);
      const dir = this.target.clone().sub(this.from).normalize();
      this.trail.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().negate());
      this.rock.rotation.x += dt * 0.3;
      this.rock.rotation.y += dt * 0.2;
      (this.trail.material as THREE.MeshBasicMaterial).opacity = 0.25 + k * 0.5;
      this.trail.scale.set(1, 0.4 + k * 1.2, 1);
      // ciel qui rougeoie, grondement, tremblements de plus en plus forts
      const glow = clamp((k - 0.35) * 1.6, 0, 1);
      env.fog.color.lerp(new THREE.Color(0xff5a20), glow * 0.5);
      env.hemi.color.lerp(new THREE.Color(0xff8040), glow * 0.6);
      if (Math.random() < dt * (0.5 + k * 3)) bus.emit("shake", 0.1 + k * 0.5);
      if (Math.random() < dt * 0.6) G.audio.tone(40 + k * 40, 1.6, "sawtooth", 0.03 + k * 0.05, 30);
      // le bouclier s'allume dans les 6 dernières secondes
      const sh = clamp((this.t - (this.T - 6)) / 2, 0, 1);
      this.shield.visible = sh > 0;
      if (sh > 0 && !(this.shield.userData.on)) {
        this.shield.userData.on = true;
        G.audio.whoosh(2.5, 200, 3000, 0.25);
        bus.emit("toast", { text: "🛡 BOUCLIER ROYAL ACTIVÉ !", kind: "gold" });
      }
      (this.shield.material as THREE.MeshBasicMaterial).opacity = sh * 0.35;
      ((this.shield.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.y -= dt * 0.05;
      if (k >= 1) this.explode();
      return;
    }
    // ---- après l'impact
    const t = this.t - this.T;
    this.flash.style.opacity = String(clamp(1 - t / 1.6, 0, 1));
    this.wave.visible = t < 6;
    this.wave.scale.setScalar(50 + t * 900);
    (this.wave.material as THREE.MeshBasicMaterial).opacity = clamp(1 - t / 6, 0, 1) * 0.8;
    const shm = this.shield.material as THREE.MeshBasicMaterial;
    shm.opacity = clamp(0.35 + Math.sin(t * 20) * 0.2 * Math.max(0, 1 - t / 3) - Math.max(0, t - 8) * 0.06, 0, 1);
    ((shm.map as THREE.Texture).offset.y -= dt * 0.2);
    const a = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      this.sparkV[i * 3 + 1] -= 60 * dt;
      a.setXYZ(i, a.getX(i) + this.sparkV[i * 3] * dt, a.getY(i) + this.sparkV[i * 3 + 1] * dt, a.getZ(i) + this.sparkV[i * 3 + 2] * dt);
    }
    a.needsUpdate = true;
    (this.sparks.material as THREE.PointsMaterial).opacity = clamp(1 - t / 9, 0, 1);
    for (const f of this.frags) {
      f.v.y -= 40 * dt;
      f.m.position.addScaledVector(f.v, dt);
      f.m.rotation.x += f.r.x * dt;
      f.m.rotation.y += f.r.y * dt;
      if (f.m.position.y < SEA - 50) f.m.visible = false;
    }
    if (t > 12) {
      this.active = false;
      this.sparks.visible = false;
      this.shield.visible = false;
      this.shield.userData.on = false;
      this.wave.visible = false;
      for (const f of this.frags) f.m.visible = false;
      this.flash.style.opacity = "0";
    }
  }

  private explode() {
    this.boom = true;
    this.group.visible = false;
    const c = this.target;
    this.wave.position.copy(c);
    this.wave.lookAt(G.camera.position);
    const a = this.sparks.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const d = V3().randomDirection();
      d.y = Math.abs(d.y) * 0.6 + 0.1;
      const s = 80 + Math.random() * 380;
      this.sparkV.set([d.x * s, d.y * s, d.z * s], i * 3);
      a.setXYZ(i, c.x, c.y, c.z);
    }
    a.needsUpdate = true;
    this.sparks.visible = true;
    for (const f of this.frags) {
      f.m.position.copy(c).add(V3().randomDirection().multiplyScalar(60));
      const d = V3().randomDirection();
      d.y = Math.abs(d.y) * 0.5;
      f.v.copy(d.multiplyScalar(90 + Math.random() * 160));
      f.r.set(Math.random() * 2, Math.random() * 2, 0);
      f.m.visible = true;
    }
    this.flash.style.opacity = "1";
    bus.emit("shake", 1.4);
    G.audio.whoosh(4, 2000, 60, 0.35);
    G.audio.tone(45, 3, "sawtooth", 0.18, 25);
    setTimeout(() => bus.emit("royal:alert", false), 3000);
    bus.emit("toast", { text: "💥 IMPACT ! Le Bouclier Royal a tenu : la météorite a volé en éclats. Le royaume est sauf !", kind: "gold" });
    G.fireworks?.show?.(8);
  }
}

// ====================================================================== TSUNAMI GELÉ
export class FrozenTsunami {
  active = false;
  private phase: "rise" | "run" | "frozen" | "melt" = "rise";
  private t = 0;
  private mesh!: THREE.Mesh;
  private foam!: THREE.Points;
  private mat!: THREE.MeshPhysicalMaterial;
  private iceMat!: THREE.MeshStandardMaterial;
  private bodies: { enabled: boolean }[] = [];
  private extras: THREE.Mesh[] = [];
  private rampMat = new THREE.MeshStandardMaterial({ color: 0xeaf8ff, roughness: 0.3, emissive: 0x5ac8ff, emissiveIntensity: 0.25, transparent: true, opacity: 0.95 });
  private base = V3();
  private shore = 0;
  /** axe de déplacement : 'x' ou 'z', sens +1/-1 (la vague va vers le joueur) */
  private axis: "x" | "z" = "x";
  private sgn = 1;
  private origin = V3(); // point au large (début)
  private stop = 0; // abscisse où la vague gèle (le long de l'axe, depuis l'origine)
  private pos = 0;
  private W = 1400;
  private H = 110;
  private L = 360; // longueur du dos de la vague

  /** profil de la vague : hauteur en fonction de u (0 = arrière, 1 = crête/face) */
  private profile(u: number) {
    if (u <= 1) return this.H * Math.pow(u, 1.6);
    return 0;
  }

  build() {
    // géométrie : une grille (u le long de l'axe, v en largeur) avec enroulement de la crête
    const NU = 60,
      NV = 40;
    const g = new THREE.BufferGeometry();
    const pos: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= NU; i++) {
      const u = i / NU; // 0..1 (dos), puis la face et le rouleau
      for (let j = 0; j <= NV; j++) {
        const v = j / NV;
        let x: number, y: number;
        if (u < 0.75) {
          const k = u / 0.75;
          x = k * this.L;
          y = this.profile(k);
        } else {
          // rouleau : la crête s'enroule vers l'avant puis redescend
          const k = (u - 0.75) / 0.25; // 0..1
          const ang = k * Math.PI * 1.15;
          const R = 34;
          x = this.L + Math.sin(ang) * R;
          y = this.H - R + Math.cos(ang) * R;
        }
        const edge = Math.min(1, Math.min(v, 1 - v) * 6); // la vague s'abaisse sur les bords
        pos.push(x, y * edge, (v - 0.5) * this.W);
      }
    }
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        const a = i * (NV + 1) + j,
          b = a + NV + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.mat = new THREE.MeshPhysicalMaterial({ color: 0x1a6a9a, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, side: THREE.DoubleSide, emissive: 0x08304a, emissiveIntensity: 0.4 });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.visible = false;
    this.mesh.castShadow = true;
    // banquise (la mer gèle autour)
    this.iceMat = new THREE.MeshStandardMaterial({ color: 0xdff4ff, roughness: 0.25, metalness: 0.1, transparent: false, opacity: 1, emissive: 0x4ab8ff, emissiveIntensity: 0.15 });
    // écume sur la crête
    const N = 700;
    const fg = new THREE.BufferGeometry();
    const fp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) fp.set([this.L + (Math.random() - 0.3) * 40, this.H - 10 + Math.random() * 20, (Math.random() - 0.5) * this.W * 0.8], i * 3);
    fg.setAttribute("position", new THREE.BufferAttribute(fp, 3));
    this.foam = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffffff, size: 3, transparent: true, opacity: 0.8, depthWrite: false }));
    this.mesh.add(this.foam);
    G.scene.add(this.mesh);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  start(): string {
    if (this.active) return this.phase === "frozen" ? "La vague est déjà gelée : escaladez-la !" : "Le tsunami arrive déjà !";
    const p = G.player.position;
    // on cherche la pleine mer dans une des 4 directions
    let best: { axis: "x" | "z"; sgn: number; d: number } | null = null;
    for (const axis of ["x", "z"] as const)
      for (const sgn of [1, -1]) {
        let sea = 0;
        for (let d = 300; d <= 2600; d += 100) {
          const x = p.x + (axis === "x" ? sgn * d : 0),
            z = p.z + (axis === "z" ? sgn * d : 0);
          if (G.physics.terrain(x, z) < SEA - 3) sea++;
        }
        if (sea > 14 && (!best || sea > best.d)) best = { axis, sgn, d: sea };
      }
    if (!best) return "Il faut être près de l'océan pour voir le tsunami. Allez au bord de la mer (marina, palais impérial…).";
    this.axis = best.axis;
    this.sgn = best.sgn; // la mer est dans cette direction ; la vague vient de là
    // première terre en partant du large vers le joueur → la vague gèle 220 m avant
    let shore = 0;
    for (let d = 2600; d >= 0; d -= 20) {
      const x = p.x + (this.axis === "x" ? this.sgn * d : 0),
        z = p.z + (this.axis === "z" ? this.sgn * d : 0);
      if (G.physics.terrain(x, z) >= SEA - 0.5) {
        shore = d;
        break;
      }
    }
    const start = 2800;
    this.base.copy(p);
    this.shore = shore;
    this.origin.set(p.x + (this.axis === "x" ? this.sgn * start : 0), SEA - 0.3, p.z + (this.axis === "z" ? this.sgn * start : 0));
    this.stop = Math.max(200, start - (shore + 230) - this.L); // le front (x = L) s'arrête à 230 m du rivage
    this.pos = 0;
    this.t = 0;
    this.phase = "rise";
    this.active = true;
    this.mesh.visible = true;
    this.mesh.scale.set(1, 0.01, 1);
    this.mat.color.setHex(0x1a6a9a);
    this.mat.emissive.setHex(0x08304a);
    this.mat.roughness = 0.15;
    this.foam.visible = true;
    this.place();
    bus.emit("toast", { text: "🌊 Le sol tremble… UNE VAGUE GÉANTE se lève au large !", kind: "warn" });
    G.audio.tone(50, 4, "sawtooth", 0.08, 35);
    bus.emit("shake", 0.6);
    return "Tsunami ! Regardez vers la mer, Majesté…";
  }

  private place() {
    // la vague avance vers le joueur : direction -sgn sur l'axe
    const o = this.origin;
    const d = -this.sgn * this.pos;
    if (this.axis === "x") {
      this.mesh.position.set(o.x + d, o.y, o.z);
      this.mesh.rotation.y = this.sgn > 0 ? Math.PI : 0;
    } else {
      this.mesh.position.set(o.x, o.y, o.z + d);
      this.mesh.rotation.y = this.sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  private update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === "rise") {
      const k = clamp(this.t / 6, 0, 1);
      this.mesh.scale.y = 0.05 + k * k * 0.95;
      if (Math.random() < dt * 2) bus.emit("shake", 0.2);
      if (k >= 1) (this.phase = "run"), (this.t = 0);
    } else if (this.phase === "run") {
      const speed = 95;
      this.pos = Math.min(this.stop, this.pos + speed * dt);
      this.mesh.scale.y = 1 + Math.sin(this.t * 2) * 0.03;
      if (Math.random() < dt * 3) bus.emit("shake", 0.25 + (this.pos / Math.max(1, this.stop)) * 0.5);
      if (Math.random() < dt * 1.2) G.audio.whoosh(1.5, 100, 500, 0.08);
      this.place();
      // écume qui bouillonne
      const a = this.foam.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) a.setY(i, this.H - 10 + Math.abs(Math.sin(this.t * 3 + i)) * 24);
      a.needsUpdate = true;
      if (this.pos >= this.stop) this.freeze();
    } else if (this.phase === "frozen") {
      if (this.t > 180) {
        this.phase = "melt";
        this.t = 0;
        for (const b of this.bodies) b.enabled = false;
        this.bodies = [];
        bus.emit("toast", { text: "💧 La vague de glace fond doucement et retourne à l'océan." });
      }
    } else if (this.phase === "melt") {
      const k = clamp(this.t / 10, 0, 1);
      this.mesh.scale.y = 1 - k;
      if (!this.iceMat.transparent) ((this.iceMat.transparent = true), (this.iceMat.needsUpdate = true));
      this.iceMat.opacity = 1 - k;
      this.rampMat.opacity = 0.95 * (1 - k);
      if (k >= 1) {
        this.active = false;
        this.mesh.visible = false;
        for (const m of this.extras) (m.removeFromParent(), m.geometry.dispose());
        this.extras = [];
        this.rampMat.opacity = 0.95;
      }
    }
  }

  /** point monde à « d » mètres du joueur (côté mer), hauteur y, décalage latéral « lat » */
  private at(d: number, y: number, lat: number) {
    const b = this.base;
    return this.axis === "x" ? V3(b.x + this.sgn * d, y, b.z + lat) : V3(b.x + lat, y, b.z + this.sgn * d);
  }
  private quad(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, m: THREE.Material) {
    const g = new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p0, p2, p3]);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, m);
    (m as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    G.scene.add(mesh);
    this.extras.push(mesh);
    return mesh;
  }
  private boxAlong(d0: number, d1: number, y0: number, y1: number, w: number) {
    const a = this.at(Math.min(d0, d1), y0, -w / 2),
      b = this.at(Math.max(d0, d1), y1, w / 2);
    this.bodies.push(G.physics.addBox(V3(Math.min(a.x, b.x), y0, Math.min(a.z, b.z)), V3(Math.max(a.x, b.x), y1, Math.max(a.z, b.z)), "ice"));
  }

  private freeze() {
    this.phase = "frozen";
    this.t = 0;
    this.mat.color.setHex(0xcfeeff);
    this.mat.emissive.setHex(0x3a9ad8);
    this.mat.emissiveIntensity = 0.35;
    this.mat.roughness = 0.35;
    this.mat.opacity = 0.96;
    this.foam.visible = false;
    this.mesh.scale.y = 1;
    bus.emit("shake", 0.9);
    G.audio.whoosh(1.2, 3000, 400, 0.3);
    G.audio.tone(1800, 0.6, "triangle", 0.08, 2400);
    setTimeout(() => G.audio.tone(1200, 0.8, "triangle", 0.06, 900), 200);
    bus.emit("toast", { text: "❄️ CRAC ! Le tsunami a GELÉ net — et la mer aussi. Marchez sur la banquise et grimpez la rampe de glace jusqu'à la crête !", kind: "gold" });
    const front = 2800 - this.pos - this.L; // distance joueur → crête
    const H = this.H;
    const rampLen = H * 1.7;
    const W = this.W;
    // banquise : du rivage jusque sous la vague
    const near = Math.max(0, this.shore - 40),
      far = front + this.L + 60;
    this.iceMat.opacity = 1;
    this.iceMat.transparent = false;
    this.iceMat.needsUpdate = true;
    this.quad(this.at(near, SEA + 0.06, -W / 2), this.at(far, SEA + 0.06, -W / 2), this.at(far, SEA + 0.06, W / 2), this.at(near, SEA + 0.06, W / 2), this.iceMat);
    this.boxAlong(near, far, SEA - 2, SEA + 0.06, W);
    // rampe de glace sur la face avant, jusqu'à la crête (marches invisibles de 0,3 m)
    const rw = 60;
    this.quad(this.at(front - rampLen, SEA + 0.1, -rw / 2), this.at(front, SEA + H, -rw / 2), this.at(front, SEA + H, rw / 2), this.at(front - rampLen, SEA + 0.1, rw / 2), this.rampMat);
    for (let y = 0.3; y <= H + 0.01; y += 0.3) {
      const d = front - rampLen * (1 - y / H);
      this.boxAlong(d, front + 4, SEA, SEA + y, rw);
    }
    // plate-forme au sommet de la crête
    this.boxAlong(front - 2, front + 26, SEA, SEA + H, rw);
    const top = this.quad(this.at(front - 2, SEA + H + 0.05, -rw / 2), this.at(front + 26, SEA + H + 0.05, -rw / 2), this.at(front + 26, SEA + H + 0.05, rw / 2), this.at(front - 2, SEA + H + 0.05, rw / 2), this.rampMat);
    void top;
  }
}
