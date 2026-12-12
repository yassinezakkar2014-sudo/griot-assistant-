// DÉSERT & PYRAMIDES : la Vallée des Pyramides au cœur de Sahrane (mer de dunes) — trois pyramides,
// un gardien des sables, une oasis (palmiers, bassin, marché de tentes, chameaux) et des TEMPÊTES DE SABLE.
// La Grande Pyramide s'explore : couloir aux dalles piégées, salle des rondins, sables mouvants,
// salle des énigmes (3 leviers) et chambre secrète du trésor. Aucun ennemi : les pièges renvoient en arrière.
import * as THREE from "three";
import { G, bus } from "../core";
import { COUNTRIES } from "../world/countryData";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const IN = V3(-12000, 3400, 3000); // intérieur « de poche » de la pyramide

function stoneTex(glyphs: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c9a56a";
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 4; x++) {
      const ox = x * 128 + (y % 2) * 64;
      ctx.fillStyle = `hsl(36,${38 + ((x * 7 + y * 3) % 10)}%,${52 + ((x * 13 + y * 5) % 12)}%)`;
      ctx.fillRect(ox + 2, y * 64 + 2, 124, 60);
      ctx.fillRect(ox - 512 + 2, y * 64 + 2, 124, 60);
    }
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `rgba(${i % 2 ? 255 : 60},${i % 2 ? 230 : 40},${i % 2 ? 190 : 20},0.08)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  if (glyphs) {
    // symboles originaux gravés (soleil, œil, oiseau, vague, étoile…)
    ctx.strokeStyle = "rgba(70,40,15,.75)";
    ctx.fillStyle = "rgba(70,40,15,.75)";
    ctx.lineWidth = 4;
    const draw = (k: number, x: number, y: number) => {
      ctx.beginPath();
      if (k === 0) {
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        for (let i = 0; i < 8; i++) (ctx.moveTo(x + Math.cos(i) * 16, y + Math.sin(i) * 16), ctx.lineTo(x + Math.cos(i) * 22, y + Math.sin(i) * 22));
      } else if (k === 1) {
        ctx.ellipse(x, y, 18, 9, 0, 0, Math.PI * 2);
        ctx.moveTo(x + 5, y);
        ctx.arc(x, y, 5, 0, Math.PI * 2);
      } else if (k === 2) {
        ctx.moveTo(x - 16, y + 10);
        ctx.quadraticCurveTo(x, y - 20, x + 16, y + 10);
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 16);
      } else if (k === 3) {
        for (let i = 0; i < 3; i++) (ctx.moveTo(x - 18, y - 8 + i * 8), ctx.quadraticCurveTo(x - 9, y - 14 + i * 8, x, y - 8 + i * 8), ctx.quadraticCurveTo(x + 9, y - 2 + i * 8, x + 18, y - 8 + i * 8));
      } else {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2,
            b = a + Math.PI / 5;
          ctx.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
          ctx.lineTo(x + Math.cos(b) * 7, y + Math.sin(b) * 7);
        }
        ctx.closePath();
      }
      ctx.stroke();
    };
    for (let r = 0; r < 5; r++) for (let col = 0; col < 7; col++) draw((r * 3 + col * 2) % 5, 40 + col * 72, 60 + r * 96);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class Desert {
  center = new THREE.Vector3();
  entrance = new THREE.Vector3();
  inside = false;
  storm = 0;
  private stormTarget = 0;
  private stormTimer = 120;
  private sand!: THREE.Points;
  private overlay!: HTMLElement;
  private camels: { g: THREE.Group; a: number; r: number; c: THREE.Vector3 }[] = [];
  private torches: { m: THREE.Mesh; pos: THREE.Vector3 }[] = [];
  private traps: { x1: number; z1: number; x2: number; z2: number }[] = [];
  private logs: { g: THREE.Group; z: number; ph: number }[] = [];
  private levers: { m: THREE.Mesh; sym: string; on: boolean }[] = [];
  private seq: string[] = [];
  private secretDoor: { m: THREE.Mesh; body: { enabled: boolean }; open: number } | null = null;
  private treasureTaken = false;
  private stepT = 0;
  private sangOnce = false;
  private t = 0;

  build() {
    const sah = COUNTRIES.find((c) => c.id === "sahrane") ?? COUNTRIES.find((c) => c.style === "desert")!;
    this.center.set(sah.x + 900, 0, sah.z + 700);
    this.center.y = G.physics.terrain(this.center.x, this.center.z);
    this.buildValley();
    this.buildInterior();
    // tempête de sable
    const N = 2500;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3).fill(-1e5), 3));
    this.sand = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8a860, size: 0.22, map: dotTex(), alphaTest: 0.02, transparent: true, opacity: 0.6, depthWrite: false }));
    this.sand.frustumCulled = false;
    this.sand.visible = false;
    G.scene.add(this.sand);
    this.overlay = document.createElement("div");
    this.overlay.className = "sandstorm";
    document.body.appendChild(this.overlay);
    G.palace.zones.push({ contains: (p) => this.inInterior(p), lights: [] });
    const zone = G.palace.zones[G.palace.zones.length - 1];
    Object.defineProperty(zone, "lights", { get: () => this.nearTorches() });
    G.world.markers.push({ id: "pyramids", name: "Vallée des Pyramides", pos: this.center.clone(), icon: "🔺", visible: () => true });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  inDesert(p = G.player.position) {
    return COUNTRIES.some((c) => (c.style === "desert" || c.style === "pyramid") && Math.hypot(p.x - c.x, p.z - c.z) < c.r);
  }
  inInterior(p: THREE.Vector3) {
    return Math.abs(p.x - IN.x) < 40 && p.z < IN.z + 12 && p.z > IN.z - 200 && Math.abs(p.y - IN.y) < 15;
  }

  /** commande : lancer / arrêter une tempête de sable */
  sandstorm(on = this.stormTarget === 0) {
    this.stormTarget = on ? 1 : 0;
    this.stormTimer = on ? 60 : 200;
    bus.emit("toast", { text: on ? "🌪️ Tempête de sable ! La visibilité baisse… abrite-toi dans la Grande Pyramide." : "☀️ La tempête de sable se calme." });
  }

  // ============================================================== extérieur
  private buildValley() {
    const C = this.center;
    const root = new THREE.Group();
    G.scene.add(root);
    const sandstone = new THREE.MeshStandardMaterial({ map: stoneTex(false), color: 0xffffff, roughness: 0.85 });
    (sandstone.map as THREE.Texture).repeat.set(10, 6);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffd060, metalness: 1, roughness: 0.2, emissive: 0x402800, emissiveIntensity: 0.4 });
    const pyr = (dx: number, dz: number, base: number, h: number) => {
      const x = C.x + dx,
        z = C.z + dz;
      const y = G.physics.terrain(x, z) - 2;
      const m = new THREE.Mesh(new THREE.ConeGeometry(base / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4), sandstone);
      m.position.set(x, y + h / 2, z);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry((base / Math.SQRT2) * 0.06, h * 0.06, 4, 1).rotateY(Math.PI / 4), gold);
      cap.position.set(x, y + h * 0.97, z);
      root.add(cap);
      // collision : gradins (on ne grimpe pas, mais on ne traverse pas)
      const L = 14;
      for (let i = 0; i < L; i++) {
        const half = (base / 2) * (1 - (i + 0.5) / L);
        G.physics.addBox({ x: x - half, y: y + (i * h) / L, z: z - half }, { x: x + half, y: y + ((i + 1) * h) / L, z: z + half }, "pyramid");
      }
      return { x, y, z };
    };
    const big = pyr(0, 0, 170, 112);
    pyr(-230, 150, 100, 66);
    pyr(200, 210, 70, 46);
    // entrée de la Grande Pyramide (face nord, au pied)
    this.entrance.set(big.x, G.physics.terrain(big.x, big.z - 92) + 0.2, big.z - 92);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 8), new THREE.MeshBasicMaterial({ color: 0x0a0604 }));
    door.position.set(big.x, this.entrance.y + 4, big.z - 85.2);
    door.rotation.y = Math.PI;
    root.add(door);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 1.4), sandstone);
    frame.position.set(big.x, this.entrance.y + 5, big.z - 85.6);
    root.add(frame);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9, 1.2, 1.8), gold);
    lintel.position.set(big.x, this.entrance.y + 10.2, big.z - 85.8);
    root.add(lintel);
    for (const s of [-1, 1]) {
      const t = this.torch(root, V3(big.x + s * 5, this.entrance.y, big.z - 87));
      t.position.y += 0;
    }
    G.interact.add({ id: "pyr-enter", pos: this.entrance.clone().add(V3(0, 1, 0)), radius: 5, enabled: () => G.mode === "foot", label: () => "🔦 Entrer dans la Grande Pyramide (pièges et trésor)", action: () => this.enter() });
    // gardien des sables (lion couché à tête royale, original)
    const gx = C.x - 40,
      gz = C.z - 190;
    const gy = G.physics.terrain(gx, gz);
    const lion = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 40), sandstone);
    bodyM.position.set(0, 4.5, 6);
    lion.add(bodyM);
    for (const s of [-1, 1]) {
      const paw = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 16), sandstone);
      paw.position.set(s * 5, 1.5, -18);
      lion.add(paw);
    }
    const chest = new THREE.Mesh(new THREE.BoxGeometry(12, 14, 8), sandstone);
    chest.position.set(0, 7, -11);
    lion.add(chest);
    const head = new THREE.Mesh(new THREE.BoxGeometry(8, 9, 8), sandstone);
    head.position.set(0, 17, -13);
    lion.add(head);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(4, 7, 10, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: 0x2a6a9a, roughness: 0.5 }));
    hood.position.set(0, 16, -12);
    hood.scale.set(1, 1, 0.8);
    lion.add(hood);
    const face = new THREE.Mesh(new THREE.BoxGeometry(6, 7, 1), new THREE.MeshStandardMaterial({ color: 0xd8b070 }));
    face.position.set(0, 17, -17.2);
    lion.add(face);
    lion.position.set(gx, gy, gz);
    lion.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
    root.add(lion);
    G.physics.addBox({ x: gx - 7, y: gy, z: gz - 26 }, { x: gx + 7, y: gy + 21, z: gz + 26 }, "pyramid");
    // oasis : bassin, palmiers, tentes, chameaux
    const ox = C.x + 260,
      oz = C.z - 160;
    const oy = G.physics.terrain(ox, oz);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(38, 48), new THREE.MeshStandardMaterial({ color: 0x2a9ad0, roughness: 0.04, metalness: 0.4, emissive: 0x08304a, emissiveIntensity: 0.4 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(ox, oy + 0.35, oz);
    root.add(pond);
    const grass = new THREE.Mesh(new THREE.RingGeometry(37, 52, 48), new THREE.MeshStandardMaterial({ color: 0x5a9a3a, roughness: 1 }));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(ox, oy + 0.3, oz);
    root.add(grass);
    const trunkM = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.9 });
    const leafM = new THREE.MeshStandardMaterial({ color: 0x2f8a3a, roughness: 0.8, side: THREE.DoubleSide });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
      const r = 42 + Math.random() * 9;
      const px = ox + Math.cos(a) * r,
        pz = oz + Math.sin(a) * r;
      const palm = new THREE.Group();
      const h = 9 + Math.random() * 5;
      const lean = (Math.random() - 0.5) * 0.3;
      for (let k = 0; k < 6; k++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.32 - k * 0.025, 0.38 - k * 0.025, h / 6 + 0.1, 8), trunkM);
        seg.position.set(Math.sin(lean) * k * (h / 6) * k * 0.15, (k + 0.5) * (h / 6), 0);
        palm.add(seg);
      }
      const topX = Math.sin(lean) * 5 * (h / 6) * 5 * 0.15;
      for (let l = 0; l < 8; l++) {
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 6, 1, 4).translate(0, 3, 0), leafM);
        const pos = leaf.geometry.attributes.position as THREE.BufferAttribute;
        for (let v = 0; v < pos.count; v++) pos.setZ(v, -Math.pow(pos.getY(v) / 6, 2) * 2.2);
        leaf.geometry.computeVertexNormals();
        leaf.position.set(topX, h, 0);
        leaf.rotation.set(-1.1, (l / 8) * Math.PI * 2, 0, "YXZ");
        palm.add(leaf);
      }
      palm.position.set(px, G.physics.terrain(px, pz), pz);
      root.add(palm);
    }
    const tentCols = [0xd83a3a, 0x2a6ad8, 0xe8b83a, 0x3aa86a, 0x9a4ad8];
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.9 + i * 0.22;
      const tx = ox + Math.cos(a) * 72,
        tz = oz + Math.sin(a) * 72;
      const ty = G.physics.terrain(tx, tz);
      const tent = new THREE.Mesh(new THREE.ConeGeometry(5, 5, 6), new THREE.MeshStandardMaterial({ color: tentCols[i % 5], roughness: 0.8 }));
      tent.position.set(tx, ty + 2.5, tz);
      root.add(tent);
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshStandardMaterial({ color: tentCols[(i + 2) % 5] }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(tx + Math.cos(a) * -7, ty + 0.1, tz + Math.sin(a) * -7);
      root.add(rug);
      G.physics.addBox({ x: tx - 3, y: ty, z: tz - 3 }, { x: tx + 3, y: ty + 4, z: tz + 3 }, "tent");
    }
    G.interact.add({ id: "oasis-drink", pos: V3(ox, oy + 1, oz - 38), radius: 5, enabled: () => G.mode === "foot", label: () => "💧 Boire à l'oasis", action: () => bus.emit("toast", { text: "💧 Une eau fraîche et pure… quel bonheur en plein désert !" }) });
    G.interact.add({ id: "oasis-market", pos: V3(ox + Math.cos(Math.PI * 1.25) * 64, oy + 1, oz + Math.sin(Math.PI * 1.25) * 64), radius: 6, enabled: () => G.mode === "foot", label: () => "🛍 Marché de l'oasis : acheter des dattes (5 pièces)", action: () => (G.economy?.spend?.(5, "Dattes") ?? true) && bus.emit("toast", { text: "🌴 Des dattes sucrées : énergie au maximum !" }) });
    const camelM = new THREE.MeshStandardMaterial({ color: 0xc89a5a, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), camelM);
      body.scale.set(0.8, 0.75, 1.5);
      body.position.y = 2.2;
      c.add(body);
      for (const hz of [-0.4, 0.5]) {
        const hump = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), camelM);
        hump.position.set(0, 2.9, hz);
        c.add(hump);
      }
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 8), camelM);
      neck.position.set(0, 3, -1.5);
      neck.rotation.x = 0.6;
      c.add(neck);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.8), camelM);
      hd.position.set(0, 3.7, -2.1);
      c.add(hd);
      for (const [lx, lz] of [
        [-0.4, -0.9],
        [0.4, -0.9],
        [-0.4, 0.9],
        [0.4, 0.9]
      ]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.8, 6).translate(0, -0.9, 0), camelM);
        leg.position.set(lx, 1.8, lz);
        leg.userData.leg = lx * lz;
        c.add(leg);
      }
      c.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
      root.add(c);
      this.camels.push({ g: c, a: i * 1.6, r: 60 + i * 6, c: V3(ox, 0, oz) });
    }
    root.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).receiveShadow = true) : 0));
  }

  private torch(parent: THREE.Object3D, p: THREE.Vector3) {
    const g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 8), new THREE.MeshStandardMaterial({ color: 0x3a2414 }));
    stick.position.y = 0.8;
    g.add(stick);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.position.y = 1.9;
    g.add(flame);
    g.position.copy(p);
    parent.add(g);
    this.torches.push({ m: flame, pos: p.clone().add(V3(0, 2, 0)) });
    return g;
  }

  // ============================================================== intérieur de la Grande Pyramide
  private buildInterior() {
    const root = new THREE.Group();
    G.scene.add(root);
    const wallM = new THREE.MeshStandardMaterial({ map: stoneTex(true), roughness: 0.9 });
    (wallM.map as THREE.Texture).repeat.set(4, 1);
    const floorM = new THREE.MeshStandardMaterial({ map: stoneTex(false), roughness: 0.95 });
    (floorM.map as THREE.Texture).repeat.set(3, 3);
    const box = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, m: THREE.Material | null, solid = true) => {
      const ax = Math.min(x1, x2),
        bx = Math.max(x1, x2),
        az = Math.min(z1, z2),
        bz = Math.max(z1, z2);
      let body: { enabled: boolean } | null = null;
      if (solid) body = G.physics.addBox({ x: IN.x + ax, y: IN.y + y1, z: IN.z + az }, { x: IN.x + bx, y: IN.y + y2, z: IN.z + bz }, "pyr-in");
      let mesh: THREE.Mesh | null = null;
      if (m) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, y2 - y1, bz - az), m);
        mesh.position.set(IN.x + (ax + bx) / 2, IN.y + (y1 + y2) / 2, IN.z + (az + bz) / 2);
        mesh.receiveShadow = mesh.castShadow = true;
        root.add(mesh);
      }
      return { mesh, body };
    };
    // salles : [x demi-largeur, z début, z fin, hauteur]
    const rooms: [number, number, number, number][] = [
      [8, 8, -16, 7],
      [3, -16, -60, 5],
      [8, -60, -90, 8],
      [15, -90, -130, 8],
      [12, -130, -160, 8],
      [10, -160, -190, 9]
    ];
    for (let i = 0; i < rooms.length; i++) {
      const [hw, z1, z2, h] = rooms[i];
      box(-hw, -1, z2, hw, 0, z1, floorM);
      box(-hw, h, z2, hw, h + 1, z1, wallM);
      box(-hw - 1, 0, z2, -hw, h, z1, wallM);
      box(hw, 0, z2, hw + 1, h, z1, wallM);
      // murs de séparation (avec passage vers la salle suivante)
      if (i < rooms.length - 1) {
        const nhw = rooms[i + 1][0];
        const pw = Math.min(hw, nhw, 3);
        const ww = Math.max(hw, nhw) + 1;
        const hh = Math.max(h, rooms[i + 1][3]) + 1;
        box(-ww, 0, z2 - 0.5, -pw, hh, z2 + 0.5, wallM);
        box(pw, 0, z2 - 0.5, ww, hh, z2 + 0.5, wallM);
        box(-pw, 4.5, z2 - 0.5, pw, hh, z2 + 0.5, wallM);
      }
    }
    box(-8, 0, 7.5, 8, 7, 8.5, wallM); // fond sud (entrée)
    box(-10, 0, -190.5, 10, 9, -189.5, wallM); // fond nord
    // torches le long des murs
    for (const [hw, z1, z2] of rooms)
      for (let z = z1 - 4; z > z2 + 2; z -= 9)
        for (const s of [-1, 1]) {
          const t = this.torch(root, V3(IN.x + s * (hw - 0.5), IN.y + 1.6, IN.z + z));
          t.rotation.z = s * 0.4;
        }
    // 0. salle d'entrée : gardiens et porte de sortie
    const statueM = new THREE.MeshStandardMaterial({ color: 0xd8b070, roughness: 0.6, metalness: 0.2 });
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 5, 12), statueM);
      st.position.set(IN.x + s * 6, IN.y + 2.5, IN.z - 6);
      root.add(st);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), new THREE.MeshStandardMaterial({ color: 0x2a6a9a }));
      hd.position.set(IN.x + s * 6, IN.y + 5.8, IN.z - 6);
      root.add(hd);
    }
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(4, 5), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }));
    exit.position.set(IN.x, IN.y + 2.5, IN.z + 7.4);
    exit.rotation.y = Math.PI;
    root.add(exit);
    G.interact.add({ id: "pyr-exit", pos: V3(IN.x, IN.y + 1, IN.z + 6), radius: 3, enabled: () => this.inside, label: () => "☀️ Sortir de la pyramide", action: () => this.exit() });
    // 1. couloir aux dalles piégées
    const trapM = new THREE.MeshStandardMaterial({ map: floorM.map, color: 0xb89a70, roughness: 0.95 });
    for (let iz = 0; iz < 20; iz++)
      for (let ix = 0; ix < 3; ix++) {
        const x1 = -3 + ix * 2,
          z1 = -18 - iz * 2;
        const trap = (iz * 7 + ix * 3) % 4 === 0 && iz > 0 && iz < 19;
        if (trap) {
          this.traps.push({ x1, z1: z1 - 2, x2: x1 + 2, z2: z1 });
          const tile = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 1.9), trapM);
          tile.position.set(IN.x + x1 + 1, IN.y + 0.03, IN.z + z1 - 1);
          root.add(tile);
        }
      }
    // 2. salle des rondins : 3 rondins qui se balancent (repoussent le joueur)
    const logM = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 });
    for (const [i, z] of [-67, -75, -83].entries()) {
      const g = new THREE.Group();
      g.position.set(IN.x, IN.y + 7.6, IN.z + z);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 6), new THREE.MeshStandardMaterial({ color: 0x8a7a5a }));
      rope.position.y = -2.75;
      g.add(rope);
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 4, 14).rotateZ(Math.PI / 2), logM);
      log.position.y = -6;
      g.add(log);
      root.add(g);
      this.logs.push({ g, z, ph: i * 2.1 });
    }
    // 3. sables mouvants avec pierres de passage
    const quick = new THREE.Mesh(new THREE.PlaneGeometry(30, 38), new THREE.MeshStandardMaterial({ color: 0xc89858, roughness: 1, emissive: 0x2a1808, emissiveIntensity: 0.3 }));
    quick.rotation.x = -Math.PI / 2;
    quick.position.set(IN.x, IN.y + 0.05, IN.z - 110);
    root.add(quick);
    quick.userData.quick = true;
    const stones: [number, number][] = [
      [0, -93], [2, -97], [-1, -101], [3, -105], [0, -109], [-3, -113], [-1, -117], [2, -121], [0, -125], [1, -128]
    ];
    for (const [sx, sz] of stones) box(sx - 1.1, 0, sz - 1.1, sx + 1.1, 0.5, sz + 1.1, new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9 }));
    // 4. salle des énigmes : fresque + 3 leviers
    const fres = document.createElement("canvas");
    fres.width = 1024;
    fres.height = 256;
    const fx = fres.getContext("2d")!;
    fx.fillStyle = "#b8935a";
    fx.fillRect(0, 0, 1024, 256);
    fx.fillStyle = "#3a1e0a";
    fx.font = "bold 40px Georgia, serif";
    fx.textAlign = "center";
    fx.fillText("« Le SOLEIL se lève, la LUNE le suit,", 512, 90);
    fx.fillText("et l'ÉTOILE veille sur le trésor. »", 512, 150);
    fx.font = "64px serif";
    fx.fillText("☀   →   ☾   →   ★", 512, 225);
    const ft = new THREE.CanvasTexture(fres);
    ft.colorSpace = THREE.SRGBColorSpace;
    const fresco = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 3.4), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
    fresco.position.set(IN.x, IN.y + 6.2, IN.z - 159.4);
    root.add(fresco);
    const syms = [
      ["★", -10],
      ["☀", 0],
      ["☾", 10]
    ] as const;
    for (const [sym, x] of syms) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.5), statueM);
      base.position.set(IN.x + x, IN.y + 1.4, IN.z - 131);
      root.add(base);
      const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8).translate(0, 0.7, 0), new THREE.MeshStandardMaterial({ color: 0xffd060, metalness: 1, roughness: 0.3 }));
      lever.position.set(IN.x + x, IN.y + 1.4, IN.z - 131.4);
      lever.rotation.x = 0.6;
      root.add(lever);
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const cx = c.getContext("2d")!;
      cx.fillStyle = "#2a1608";
      cx.fillRect(0, 0, 128, 128);
      cx.fillStyle = "#ffd060";
      cx.font = "90px serif";
      cx.textAlign = "center";
      cx.fillText(sym, 64, 98);
      const st = new THREE.CanvasTexture(c);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st }));
      plate.position.set(IN.x + x, IN.y + 2.8, IN.z - 130.7);
      plate.rotation.y = Math.PI;
      root.add(plate);
      const lv = { m: lever, sym, on: false };
      this.levers.push(lv);
      G.interact.add({ id: "pyr-lever-" + sym, pos: V3(IN.x + x, IN.y + 1.5, IN.z - 132.5), radius: 2.4, enabled: () => this.inside && !lv.on && !this.secretDoor?.open, label: () => `🕹️ Abaisser le levier ${sym}`, action: () => this.pull(lv) });
    }
    // porte secrète (entre la salle des énigmes et la chambre du trésor)
    const sd = box(-3, 0, -160.5, 3, 4.5, -159.5, wallM);
    this.secretDoor = { m: sd.mesh!, body: sd.body!, open: 0 };
    // 5. chambre secrète du trésor
    const goldM = new THREE.MeshStandardMaterial({ color: 0xffd060, metalness: 1, roughness: 0.2, emissive: 0x3a2400, emissiveIntensity: 0.5 });
    const sarco = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 6), goldM);
    sarco.position.set(IN.x, IN.y + 0.8 + 0.6, IN.z - 180);
    root.add(sarco);
    box(-1.6, 0, -183.5, 1.6, 0.6, -176.5, statueM);
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.8, 20, 14), new THREE.MeshStandardMaterial({ color: 0x2a6a9a, metalness: 0.6, roughness: 0.3 }));
    mask.scale.set(1, 1.2, 0.5);
    mask.position.set(IN.x, IN.y + 2.4, IN.z - 177.8);
    root.add(mask);
    const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 12), goldM, 500);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2,
        r = Math.pow(Math.random(), 0.5) * 3.5;
      const side = i % 2 ? -6 : 6;
      m4.compose(V3(IN.x + side + Math.cos(a) * r, IN.y + Math.random() * Math.max(0, 1.8 - r * 0.5) + 0.05, IN.z - 180 + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0)), V3(1, 1, 1));
      coins.setMatrixAt(i, m4);
    }
    root.add(coins);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(2, 1.3, 1.3), new THREE.MeshStandardMaterial({ color: 0x5a3018, roughness: 0.6 }));
    chest.position.set(IN.x, IN.y + 0.65, IN.z - 186.5);
    root.add(chest);
    G.interact.add({
      id: "pyr-treasure",
      pos: V3(IN.x, IN.y + 1, IN.z - 185),
      radius: 2.6,
      enabled: () => this.inside,
      label: () => (this.treasureTaken ? "🏺 Coffre vide (déjà ouvert)" : "🏺 Ouvrir le coffre du pharaon"),
      action: () => {
        if (this.treasureTaken) return bus.emit("toast", { text: "Le coffre est vide… mais la gloire est éternelle !" });
        this.treasureTaken = true;
        G.economy?.add?.(150, "Trésor de la Grande Pyramide");
        G.audio.tone(523, 0.6, "triangle", 0.08, 1046);
        bus.emit("toast", { text: "🏆 TRÉSOR TROUVÉ ! +150 pièces et l'Amulette du Soleil ☀ — bravo, explorateur !" });
      }
    });
  }

  private pull(lv: { m: THREE.Mesh; sym: string; on: boolean }) {
    lv.on = true;
    lv.m.rotation.x = -0.6;
    this.seq.push(lv.sym);
    G.audio.tone(180, 0.2, "square", 0.05, 120);
    const good = ["☀", "☾", "★"];
    if (this.seq.some((s, i) => s !== good[i])) {
      bus.emit("toast", { text: "🪨 Grondement… mauvais ordre ! Les leviers remontent. Relis la fresque au fond." });
      this.seq = [];
      setTimeout(() => this.levers.forEach((l) => ((l.on = false), (l.m.rotation.x = 0.6))), 700);
      return;
    }
    if (this.seq.length === 3) {
      bus.emit("toast", { text: "✨ CLAC ! Un passage secret s'ouvre sous la fresque…" });
      this.secretDoor!.open = 0.001;
      G.audio.whoosh(2, 80, 300, 0.1);
    }
  }

  enter() {
    this.inside = true;
    this.treasureTaken = this.treasureTaken && true;
    G.player.teleport(V3(IN.x, IN.y + 0.2, IN.z + 4), 0);
    bus.emit("toast", { text: "🔦 Grande Pyramide : attention aux dalles fissurées, aux rondins et aux sables mouvants. Le trésor est caché au fond…" });
  }
  exit() {
    this.inside = false;
    G.player.speedMul = 1;
    G.player.teleport(this.entrance.clone().add(V3(0, 0, -6)), Math.PI);
  }

  private nearTorches() {
    const p = G.player.position;
    return this.torches
      .filter((t) => t.pos.y > IN.y - 20)
      .map((t) => ({ t, d: t.pos.distanceToSquared(p) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 6)
      .map(({ t }) => ({ pos: t.pos, color: 0xffa040, intensity: 38 + Math.sin(this.t * 13 + t.pos.z) * 6, distance: 16 }));
  }

  private update(dt: number) {
    this.t += dt;
    const pl = G.player;
    const p = pl.position;
    this.inside = this.inInterior(p);
    for (const t of this.torches) t.m.scale.set(1, 1 + Math.sin(this.t * 17 + t.pos.x + t.pos.z) * 0.15, 1);
    // chameaux autour de l'oasis
    if (Math.abs(p.x - this.center.x) < 1500 && Math.abs(p.z - this.center.z) < 1500)
      for (const c of this.camels) {
        c.a += dt * 0.05;
        const x = c.c.x + Math.cos(c.a) * c.r,
          z = c.c.z + Math.sin(c.a) * c.r;
        c.g.position.set(x, G.physics.terrain(x, z), z);
        c.g.rotation.y = -c.a;
        c.g.children.forEach((l) => l.userData.leg !== undefined && (l.rotation.x = Math.sin(this.t * 4 + l.userData.leg * 10) * 0.4));
      }
    if (this.inside && G.mode === "foot") {
      const lx = p.x - IN.x,
        lz = p.z - IN.z;
      // dalles piégées
      if (pl.onGround && this.traps.some((t) => lx > t.x1 && lx < t.x2 && lz > t.z1 && lz < t.z2)) {
        G.audio.whoosh(0.5, 400, 120, 0.08);
        bus.emit("toast", { text: "💥 Clac ! Une dalle piégée… une trappe te fait glisser au début du couloir. Évite les dalles fissurées !" });
        pl.teleport(V3(IN.x, IN.y + 0.2, IN.z - 15), 0);
      }
      // rondins
      for (const l of this.logs) {
        const a = Math.sin(this.t * 1.6 + l.ph) * 1.1;
        l.g.rotation.x = 0;
        l.g.rotation.z = a;
        const lx2 = Math.sin(a) * 6,
          ly = 7.6 - Math.cos(a) * 6;
        if (Math.abs(lz - l.z) < 1 && Math.abs(lx - lx2) < 2.2 && p.y - IN.y < ly + 0.6 && p.y - IN.y + 1.8 > ly - 0.7) {
          pl.velocity.z = 9;
          pl.velocity.y = 4;
          if (!(this as any)._bonk || this.t - (this as any)._bonk > 1.5) {
            (this as any)._bonk = this.t;
            bus.emit("toast", { text: "🪵 BONK ! Le rondin te repousse. Passe au bon moment !" });
          }
        }
      }
      // sables mouvants
      const inQuick = lz < -91 && lz > -129 && Math.abs(lx) < 15 && p.y - IN.y < 0.3;
      pl.speedMul = inQuick ? 0.3 : 1;
      // porte secrète qui s'enfonce dans le sol
      const sd = this.secretDoor!;
      if (sd.open > 0 && sd.open < 1) {
        sd.open = Math.min(1, sd.open + dt * 0.35);
        sd.m.position.y = IN.y + 2.25 - sd.open * 4.6;
        if (sd.open > 0.6) sd.body.enabled = false;
      }
    } else if (pl.speedMul === 0.3) pl.speedMul = 1;
    // tempête de sable (dans le désert, de temps en temps)
    const desert = this.inDesert(p) && !this.inside;
    // DUNES QUI CHANTENT : chaque pas sur le sable joue une note (gamme pentatonique), plus grave en descente
    if (desert && G.mode === "foot" && pl.onGround && !pl.flying) {
      const sp = Math.hypot(pl.velocity.x, pl.velocity.z);
      this.stepT -= dt * sp;
      if (sp > 1 && this.stepT <= 0) {
        this.stepT = 2.2;
        const scale = [220, 247.5, 277.2, 330, 370.6, 440, 495, 554.4];
        const k = Math.abs(Math.floor(p.x / 3) + Math.floor(p.z / 3) * 3) % scale.length;
        const f = scale[k] * (pl.velocity.y < -0.5 ? 0.5 : 1);
        G.audio.tone(f, 0.7, "sine", 0.045, f * 0.98);
        G.audio.tone(f * 1.5, 0.5, "triangle", 0.015);
        if (!this.sangOnce) {
          this.sangOnce = true;
          bus.emit("toast", { text: "🎶 Les dunes chantent sous vos pas… chaque chemin joue sa propre mélodie." });
        }
      }
    }
    this.stormTimer -= dt;
    if (desert && this.stormTimer <= 0) this.sandstorm(this.stormTarget === 0);
    const want = desert ? this.stormTarget : 0;
    this.storm += (want - this.storm) * Math.min(1, dt * (desert ? 0.5 : 4));
    if (!desert && this.storm < 0.05) this.storm = 0;
    this.overlay.style.opacity = String(this.storm * 0.55);
    this.sand.visible = this.storm > 0.02;
    if (this.sand.visible) {
      const fog = G.scene.fog as THREE.FogExp2 | null;
      if (fog) {
        fog.color.lerp(new THREE.Color(0xc89858), this.storm * 0.9);
        fog.density *= 1 + this.storm * 30;
      }
      const cam = G.camera.position;
      const a = this.sand.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i) + dt * (38 + (i % 7) * 4),
          y = a.getY(i) + Math.sin(this.t * 3 + i) * dt * 2,
          z = a.getZ(i) + dt * ((i % 5) - 2) * 3;
        if (Math.abs(x - cam.x) > 40 || Math.abs(z - cam.z) > 40 || Math.abs(y - cam.y) > 20) {
          x = cam.x - 40 + Math.random() * 10;
          y = cam.y - 10 + Math.random() * 20;
          z = cam.z + (Math.random() - 0.5) * 80;
          if (Math.random() < 0.5) x = cam.x + (Math.random() - 0.5) * 80;
        }
        a.setXYZ(i, x, y, z);
      }
      a.needsUpdate = true;
    }
  }
}

/** petit disque flou pour les particules (sinon WebGL dessine des carrés) */
let _dot: THREE.CanvasTexture | null = null;
export function dotTex() {
  if (_dot) return _dot;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return (_dot = new THREE.CanvasTexture(c));
}
