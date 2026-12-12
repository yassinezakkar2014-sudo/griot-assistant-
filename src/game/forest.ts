// FORÊT DES LUCIOLES (Sylvanie) : arbres géants de 220 à 320 m dont l'écorce, les lianes, les champignons
// et les feuilles s'illuminent la nuit (bleu, turquoise, violet). Cabanes perchées reliées par un pont de
// cordes, ascenseur-liane pour y monter, nuées de lucioles autour du joueur. Aucun danger.
import * as THREE from "three";
import { G, bus } from "../core";
import { COUNTRIES } from "../world/countryData";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function barkTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#3a2a1e";
  x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 70; i++) {
    const px = Math.random() * 256;
    x.strokeStyle = `rgba(${20 + Math.random() * 30},${14 + Math.random() * 20},10,0.8)`;
    x.lineWidth = 2 + Math.random() * 6;
    x.beginPath();
    x.moveTo(px, 0);
    for (let y = 0; y <= 512; y += 32) x.lineTo(px + Math.sin(y * 0.03 + i) * 8, y);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** veines lumineuses de l'écorce (carte émissive) */
function veinTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 256, 512);
  x.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    let px = Math.random() * 256,
      py = 512;
    x.strokeStyle = i % 3 ? "#38e8ff" : "#b06cff";
    x.lineWidth = 1.5 + Math.random() * 2;
    x.beginPath();
    x.moveTo(px, py);
    while (py > 0) {
      px += (Math.random() - 0.5) * 30;
      py -= 20 + Math.random() * 30;
      x.lineTo(px, py);
    }
    x.stroke();
  }
  for (let i = 0; i < 120; i++) {
    x.fillStyle = Math.random() < 0.5 ? "#7affea" : "#d39bff";
    x.beginPath();
    x.arc(Math.random() * 256, Math.random() * 512, 1 + Math.random() * 2.5, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function dotTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(255,255,200,0.8)");
  g.addColorStop(1, "rgba(255,255,200,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class LuminousForest {
  center = V3();
  root = new THREE.Group();
  private glowMats: { m: THREE.MeshStandardMaterial; day: number; night: number }[] = [];
  private flies!: THREE.Points;
  private flyV: Float32Array = new Float32Array(0);
  private hut = V3();
  private t = 0;

  build() {
    const syl = COUNTRIES.find((c) => c.id === "sylvanie")!;
    const C = this.center.set(syl.x + 700, 0, syl.z + 400);
    const H = (x: number, z: number) => G.physics.terrain(x, z);
    C.y = H(C.x, C.z);
    G.scene.add(this.root);

    const bark = new THREE.MeshStandardMaterial({ map: barkTex(), emissiveMap: veinTex(), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.95 });
    (bark.map as THREE.Texture).repeat.set(3, 6);
    (bark.emissiveMap as THREE.Texture).repeat.set(3, 6);
    this.glowMats.push({ m: bark, day: 0.05, night: 1.6 });
    const leafCols = [0x1d5a3a, 0x24506a, 0x3a2f6a];
    const leafGlow = [0x2affc8, 0x3ab8ff, 0xb86cff];
    const leafMats = leafCols.map((c, i) => {
      const m = new THREE.MeshStandardMaterial({ color: c, emissive: leafGlow[i], emissiveIntensity: 0, roughness: 0.85, flatShading: true });
      this.glowMats.push({ m, day: 0.04, night: 0.55 });
      return m;
    });
    const vineM = new THREE.MeshStandardMaterial({ color: 0x0a2a2a, emissive: 0x3affe0, emissiveIntensity: 0 });
    this.glowMats.push({ m: vineM, day: 0.2, night: 2.4 });

    // ---- arbres géants
    const trees: { x: number; z: number; r: number; h: number }[] = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + rnd() * 0.3;
      const d = i === 0 ? 0 : 110 + rnd() * 260;
      trees.push({ x: C.x + Math.cos(a) * d, z: C.z + Math.sin(a) * d, r: 9 + rnd() * 6, h: 220 + rnd() * 100 });
    }
    const vineGeo = new THREE.CylinderGeometry(0.25, 0.25, 1, 5).translate(0, -0.5, 0);
    const vines = new THREE.InstancedMesh(vineGeo, vineM, trees.length * 22);
    let vi = 0;
    const m4 = new THREE.Matrix4();
    for (const tr of trees) {
      const y = H(tr.x, tr.z) - 3;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(tr.r * 0.55, tr.r, tr.h, 18, 6), bark);
      trunk.position.set(tr.x, y + tr.h / 2, tr.z);
      trunk.castShadow = true;
      this.root.add(trunk);
      G.physics.addBox(V3(tr.x - tr.r * 0.8, y, tr.z - tr.r * 0.8), V3(tr.x + tr.r * 0.8, y + tr.h, tr.z + tr.r * 0.8), "forest");
      // racines-contreforts
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + tr.x;
        const root = new THREE.Mesh(new THREE.ConeGeometry(tr.r * 0.5, tr.r * 2.6, 6), bark);
        root.position.set(tr.x + Math.cos(a) * tr.r * 1.1, y + tr.r * 0.9, tr.z + Math.sin(a) * tr.r * 1.1);
        root.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7);
        this.root.add(root);
      }
      // branches et canopée
      for (let k = 0; k < 7; k++) {
        const a = rnd() * Math.PI * 2;
        const bh = y + tr.h * (0.62 + rnd() * 0.33);
        const len = 30 + rnd() * 40;
        const br = new THREE.Mesh(new THREE.CylinderGeometry(1.2, tr.r * 0.25, len, 7).translate(0, len / 2, 0), bark);
        br.position.set(tr.x, bh, tr.z);
        br.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
        this.root.add(br);
        const tip = V3(tr.x + Math.cos(a) * len * 0.9, bh + len * 0.42, tr.z + Math.sin(a) * len * 0.9);
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(16 + rnd() * 12, 1), leafMats[(k + Math.round(tr.x)) % 3]);
        leaf.scale.y = 0.55;
        leaf.position.copy(tip);
        this.root.add(leaf);
        // lianes lumineuses qui pendent
        for (let v = 0; v < 3 && vi < vines.count; v++) {
          const len2 = 25 + rnd() * 70;
          m4.compose(V3(tip.x + (rnd() - 0.5) * 20, tip.y - 4, tip.z + (rnd() - 0.5) * 20), new THREE.Quaternion(), V3(1, len2, 1));
          vines.setMatrixAt(vi++, m4);
        }
      }
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(tr.r * 3.2, 1), leafMats[Math.round(tr.z) % 3 === 0 ? 0 : 1]);
      crown.scale.y = 0.6;
      crown.position.set(tr.x, y + tr.h, tr.z);
      this.root.add(crown);
    }
    vines.count = vi;
    this.root.add(vines);

    // ---- champignons lumineux
    const capGeo = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const stemGeo = new THREE.CylinderGeometry(0.22, 0.3, 1, 8).translate(0, 0.5, 0);
    const capCols = [0x38e8ff, 0xb06cff, 0x5affb0, 0xff6ad8];
    const stemM = new THREE.MeshStandardMaterial({ color: 0xe8e0d0, emissive: 0x88ccff, emissiveIntensity: 0 });
    this.glowMats.push({ m: stemM, day: 0, night: 0.5 });
    const N = 90;
    const stems = new THREE.InstancedMesh(stemGeo, stemM, N * capCols.length);
    let si = 0;
    capCols.forEach((col) => {
      const capM = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0, roughness: 0.4 });
      this.glowMats.push({ m: capM, day: 0.15, night: 2.2 });
      const caps = new THREE.InstancedMesh(capGeo, capM, N);
      for (let i = 0; i < N; i++) {
        const tr = trees[Math.floor(rnd() * trees.length)];
        const a = rnd() * Math.PI * 2,
          d = tr.r * 1.3 + rnd() * 40;
        const x = tr.x + Math.cos(a) * d,
          z = tr.z + Math.sin(a) * d;
        const s = 0.6 + rnd() * (rnd() < 0.1 ? 4 : 1.4);
        const y = H(x, z);
        m4.compose(V3(x, y + s * 1.6, z), new THREE.Quaternion(), V3(s, s * 0.6, s));
        caps.setMatrixAt(i, m4);
        m4.compose(V3(x, y, z), new THREE.Quaternion(), V3(s, s * 1.6, s));
        stems.setMatrixAt(si++, m4);
      }
      this.root.add(caps);
    });
    this.root.add(stems);

    // ---- cabanes perchées + pont de cordes
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.85 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0x2f5a3a, roughness: 0.8 });
    const lampM = new THREE.MeshStandardMaterial({ color: 0xffe6a0, emissive: 0xffc860, emissiveIntensity: 0 });
    this.glowMats.push({ m: lampM, day: 0.6, night: 3 });
    const huts: THREE.Vector3[] = [];
    for (const k of [0, 1, 2]) {
      const tr = trees[k];
      const py = H(tr.x, tr.z) + 60 + k * 14;
      const R = tr.r + 9;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.8, 24), wood);
      deck.position.set(tr.x, py, tr.z);
      this.root.add(deck);
      // plancher en 4 dalles (autour du tronc)
      G.physics.addBox(V3(tr.x - R, py - 0.4, tr.z - R), V3(tr.x + R, py + 0.4, tr.z + R), "forest");
      // garde-corps
      const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 0.3, 0.12, 6, 40), wood);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(tr.x, py + 1.1, tr.z);
      this.root.add(rail);
      // la cabane
      const hx = tr.x + tr.r + 4.5,
        hz = tr.z;
      const hut = new THREE.Mesh(new THREE.BoxGeometry(6, 3.6, 6), wood);
      hut.position.set(hx, py + 2.2, hz);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3, 4).rotateY(Math.PI / 4), roofM);
      roof.position.set(hx, py + 5.5, hz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), lampM);
      lamp.position.set(hx - 3.3, py + 3.2, hz);
      this.root.add(hut, roof, lamp);
      for (let l = 0; l < 10; l++) {
        const a = (l / 10) * Math.PI * 2;
        const ln = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampM);
        ln.position.set(tr.x + Math.cos(a) * (R - 0.3), py + 1.4, tr.z + Math.sin(a) * (R - 0.3));
        this.root.add(ln);
      }
      huts.push(V3(tr.x, py, tr.z));
      // ascenseur-liane depuis le sol
      const gy = H(tr.x - tr.r - 3, tr.z);
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, py - gy, 6), vineM);
      vine.position.set(tr.x - tr.r - 3, (py + gy) / 2, tr.z);
      this.root.add(vine);
      const top = V3(tr.x - R + 2.5, py + 0.6, tr.z);
      const bottom = V3(tr.x - tr.r - 5, gy + 0.3, tr.z);
      G.interact.add({ id: "forest-up-" + k, pos: bottom.clone().add(V3(0, 1, 0)), radius: 4.5, enabled: () => G.mode === "foot", label: () => "🌿 Monter par la liane jusqu'à la cabane perchée", action: () => this.lift(top) });
      G.interact.add({ id: "forest-down-" + k, pos: top.clone().add(V3(0, 1, 0)), radius: 3.5, enabled: () => G.mode === "foot", label: () => "🌿 Redescendre par la liane", action: () => this.lift(bottom) });
    }
    // pont de cordes entre les cabanes 0 → 1 → 2
    for (let k = 0; k < 2; k++) {
      const a = huts[k],
        b = huts[k + 1];
      const ra = trees[k].r + 9,
        rb = trees[k + 1].r + 9;
      const dir = b.clone().sub(a).setY(0).normalize();
      const p0 = a.clone().addScaledVector(dir, ra - 0.5),
        p1 = b.clone().addScaledVector(dir, -(rb - 0.5));
      const n = Math.ceil(p0.distanceTo(p1) / 1.2);
      const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.18, 0.9), wood, n + 1);
      const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.atan2(dir.x, dir.z) + Math.PI / 2);
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const p = p0.clone().lerp(p1, u);
        p.y -= Math.sin(u * Math.PI) * 4; // affaissement
        m4.compose(p, q, V3(1, 1, 1));
        planks.setMatrixAt(i, m4);
        if (i % 2 === 0) {
          const half = V3(1.4, 0.15, 1.4);
          G.physics.addBox(p.clone().sub(half), p.clone().add(half), "forest");
        }
      }
      this.root.add(planks);
      const ropeM = new THREE.LineBasicMaterial({ color: 0x3affe0 });
      for (const side of [-1.3, 1.3]) {
        const pts: THREE.Vector3[] = [];
        const off = V3(-dir.z, 0, dir.x).multiplyScalar(side);
        for (let i = 0; i <= 24; i++) {
          const u = i / 24;
          const p = p0.clone().lerp(p1, u).add(off);
          p.y += 1.1 - Math.sin(u * Math.PI) * 4;
          pts.push(p);
        }
        this.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ropeM));
      }
    }
    this.hut.copy(huts[0]);

    // ---- lucioles autour du joueur
    const FN = G.mobile ? 260 : 600;
    const fg = new THREE.BufferGeometry();
    const fp = new Float32Array(FN * 3);
    for (let i = 0; i < FN; i++) fp.set([C.x + (rnd() - 0.5) * 120, C.y + 2 + rnd() * 30, C.z + (rnd() - 0.5) * 120], i * 3);
    fg.setAttribute("position", new THREE.BufferAttribute(fp, 3));
    this.flyV = new Float32Array(FN);
    for (let i = 0; i < FN; i++) this.flyV[i] = rnd() * 100;
    this.flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xfff6a0, size: 0.9, map: dotTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.flies.frustumCulled = false;
    this.root.add(this.flies);

    G.world.markers.push({ id: "forest", name: "Forêt des Lucioles", pos: C.clone(), icon: "🌳", visible: () => true });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  /** point d'arrivée pour la téléportation */
  get spawn() {
    const p = this.center.clone().add(V3(-40, 0, 60));
    p.y = G.physics.terrain(p.x, p.z) + 0.3;
    return p;
  }

  private lift(to: THREE.Vector3) {
    bus.emit("fade");
    G.audio.whoosh(0.9, 200, 1200, 0.12);
    setTimeout(() => G.player.teleport(to.clone()), 250);
  }

  private update(dt: number) {
    this.t += dt;
    const p = G.player.position;
    const d = Math.hypot(p.x - this.center.x, p.z - this.center.z);
    this.root.visible = d < (G.mobile ? 2600 : 4200) || G.mode === "ship";
    if (!this.root.visible) return;
    const night = G.env.nightFactor;
    // un léger « souffle » lumineux, comme une respiration de la forêt
    const pulse = 0.85 + Math.sin(this.t * 0.8) * 0.15;
    for (const g of this.glowMats) g.m.emissiveIntensity = (g.day + (g.night - g.day) * night) * pulse;
    // lucioles : elles suivent le joueur quand il est dans la forêt
    const near = d < 520;
    this.flies.visible = near && night > 0.25;
    if (!this.flies.visible) return;
    const a = this.flies.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const ph = this.flyV[i];
      let x = a.getX(i) + Math.sin(this.t * 0.7 + ph) * dt * 1.5,
        y = a.getY(i) + Math.cos(this.t * 1.1 + ph * 1.3) * dt * 0.8,
        z = a.getZ(i) + Math.cos(this.t * 0.6 + ph * 0.7) * dt * 1.5;
      if (Math.abs(x - p.x) > 60 || Math.abs(z - p.z) > 60 || y < p.y - 6 || y > p.y + 30) {
        x = p.x + (Math.random() - 0.5) * 110;
        z = p.z + (Math.random() - 0.5) * 110;
        y = G.physics.terrain(x, z) + 0.6 + Math.random() * 14;
      }
      a.setXYZ(i, x, y, z);
    }
    a.needsUpdate = true;
    (this.flies.material as THREE.PointsMaterial).opacity = 0.6 + Math.sin(this.t * 3) * 0.3;
  }
}
