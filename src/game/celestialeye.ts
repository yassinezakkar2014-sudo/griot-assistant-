// L'ŒIL CÉLESTE (pouvoir original inspiré des « yeux qui voient tout ») :
//  • activation réaliste : veines qui poussent depuis les tempes, iris qui blanchit, onde d'énergie,
//    vision monochrome bleutée ;
//  • vision à travers les murs (joueurs, véhicules, joyaux et sceaux cachés en contours lumineux, avec leur
//    énergie qui circule) ; vision 360° (vue arrière en médaillon) ; zoom lointain (×4, ×12) ;
//  • énergie qui s'épuise et se recharge en méditant ; dojo d'entraînement en Suisse (mannequins, rafale de
//    paumes, rotation céleste) ;
//  • multijoueur : mission d'équipe des 8 Sceaux célestes, cache-cache, identité secrète.
import * as THREE from "three";
import { G, bus } from "../core";
import { COUNTRIES } from "../world/countryData";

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

/** Les 8 Sceaux célestes : invisibles à l'œil nu, cachés dans le monde. */
const SEALS: { id: string; hint: string; x: number; z: number; y?: number }[] = [
  { id: "palais", hint: "sous l'escalier du jardin royal", x: -40, z: -360 },
  { id: "pont", hint: "sous le grand pont de Zuria", x: -1800, z: -110, y: 2 },
  { id: "imperial", hint: "derrière le Grand Palais impérial", x: 0, z: 5600 + 330 },
  { id: "ile", hint: "sous la grande roue de l'Île des Attractions", x: -1640, z: 1360 },
  { id: "paris", hint: "entre les piliers de la tour de fer", x: -6320, z: -19740 },
  { id: "seoul", hint: "au pied de la tour sur la colline", x: 18380, z: 6250 },
  { id: "suisse", hint: "au centre du dojo céleste", x: -17000 + 520, z: 9000 - 420 },
  { id: "santorin", hint: "près des moulins", x: -3000 - 240, z: 19000 + 340 }
];

const ghostMat = (color: number) =>
  new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mv = viewMatrix * w;
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor;
      varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        // énergie qui circule (réseau lumineux)
        float flow = 0.5 + 0.5 * sin(vW.y * 9.0 - uTime * 5.0 + sin(vW.x * 3.0 + vW.z * 3.0) * 2.0);
        float a = f * 0.9 + 0.12 + flow * 0.18;
        gl_FragColor = vec4(uColor * (0.6 + f * 1.6 + flow * 0.5), a);
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

export class CelestialEye {
  active = false;
  energy = 100;
  zoom = 1;
  found: string[] = store.get<string[]>("griot-seals", []);
  private team = new Set<string>();
  private ghosts: { mesh: THREE.Mesh; owner: THREE.Object3D }[] = [];
  private ghostRoots = new Set<THREE.Object3D>();
  private mats = { player: ghostMat(0x9fe8ff), car: ghostMat(0xffb060), secret: ghostMat(0xffe08a), dummy: ghostMat(0xb8a0ff) };
  private seals: { id: string; m: THREE.Mesh }[] = [];
  private overlay!: HTMLElement;
  private veins!: HTMLCanvasElement;
  private bar!: HTMLElement;
  private rearCam = new THREE.PerspectiveCamera(80, 2, 0.5, 4000);
  private wave!: THREE.Mesh;
  private t = 0;
  private act = 0; // 0..1 progression de l'activation
  private refresh = 0;
  meditating = false;
  // cache-cache
  hide: { t0: number; seeker: string; found: Set<string> } | null = null;
  private seenHide = 0;
  dummies: { g: THREE.Group; hit: number; shake: number }[] = [];

  build() {
    // ---- interface : veines, vignette, barre d'énergie, médaillon 360°
    this.overlay = document.createElement("div");
    this.overlay.className = "ceye";
    this.overlay.innerHTML = `<canvas class="ceye-veins"></canvas><div class="ceye-vignette"></div><div class="ceye-rear"><span>360°</span></div><div class="ceye-hud"><b>👁 ŒIL CÉLESTE</b><div class="ceye-bar"><i></i></div><button data-ce="zoom">🔭 Zoom ×1</button><button data-ce="off">✕</button></div>`;
    document.body.appendChild(this.overlay);
    this.veins = this.overlay.querySelector("canvas")!;
    this.bar = this.overlay.querySelector(".ceye-bar i")!;
    this.overlay.onclick = (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-ce]")?.dataset.ce;
      if (a === "zoom") this.cycleZoom();
      if (a === "off") this.toggle(false);
    };
    // onde d'énergie (sphère qui s'étend à l'activation)
    this.wave = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.wave.visible = false;
    G.scene.add(this.wave);
    // sceaux célestes
    const sealGeo = new THREE.TorusKnotGeometry(0.45, 0.12, 64, 8);
    for (const s of SEALS) {
      const m = new THREE.Mesh(sealGeo, new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc850, emissiveIntensity: 1.6, metalness: 0.8, roughness: 0.2 }));
      m.position.set(s.x, s.y ?? G.physics.ground(s.x, 3000, s.z, 4000).y + 1.2, s.z);
      m.visible = false;
      G.scene.add(m);
      this.seals.push({ id: s.id, m });
    }
    this.buildDojo();
    // réseau : sceaux trouvés par l'équipe, cache-cache, objets trouvés
    bus.on("mp:signal", (msg: { from: string; name: string; d: any }) => {
      if (msg.d?.t === "hs-found") bus.emit("toast", { text: `🙈 ${msg.name} t'a trouvé grâce à l'Œil Céleste !` });
    });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  // ---------------------------------------------------------------- activation
  toggle(on = !this.active) {
    if (on === this.active) return;
    if (on && G.mode !== "foot") return bus.emit("toast", { text: "L'Œil Céleste s'active à pied.", kind: "warn" });
    if (on && this.energy < 8) return bus.emit("toast", { text: "😮‍💨 Énergie trop faible — méditez pour la recharger (Dojo céleste ou emote « méditer »).", kind: "warn" });
    this.active = on;
    this.act = on ? 0 : this.act;
    G.player.body.celestial(on);
    this.overlay.classList.toggle("on", on);
    if (on) {
      this.drawVeins();
      G.audio.whoosh(1.2, 60, 900, 0.18);
      G.audio.tone(70, 1.4, "sine", 0.12, 110);
      setTimeout(() => G.audio.tone(140, 0.25, "triangle", 0.05), 250);
      this.wave.visible = true;
      this.wave.scale.setScalar(1);
      bus.emit("toast", { text: "👁 ŒIL CÉLESTE — tu vois à travers les murs, à 360° et très loin (🔭 zoom)." });
    } else {
      this.clearGhosts();
      this.zoom = 1;
      G.player.fovOverride = null;
      const zb = this.overlay.querySelector<HTMLElement>('[data-ce="zoom"]');
      if (zb) zb.textContent = "🔭 Zoom ×1";
      G.renderer.domElement.style.filter = "";
      G.audio.whoosh(0.6, 700, 120, 0.08);
    }
    for (const s of this.seals) s.m.visible = on && !this.found.includes(s.id);
  }

  cycleZoom() {
    this.zoom = this.zoom === 1 ? 4 : this.zoom === 4 ? 12 : 1;
    G.player.fovOverride = this.zoom === 1 ? null : 70 / this.zoom;
    const b = this.overlay.querySelector<HTMLElement>('[data-ce="zoom"]');
    if (b) b.textContent = `🔭 Zoom ×${this.zoom}`;
    G.audio.tone(900 + this.zoom * 40, 0.06, "sine", 0.04);
  }

  /** Veines qui poussent depuis les tempes vers le centre (dessin procédural). */
  private drawVeins() {
    const c = this.veins;
    c.width = innerWidth;
    c.height = innerHeight;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      if (depth <= 0 || len < 6) return;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      let cx = x,
        cy = y;
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        a += (Math.random() - 0.5) * 0.5;
        cx += Math.cos(a) * (len / steps);
        cy += Math.sin(a) * (len / steps);
        g.lineTo(cx, cy);
      }
      g.stroke();
      branch(cx, cy, a + 0.5 + Math.random() * 0.3, len * 0.68, w * 0.7, depth - 1);
      branch(cx, cy, a - 0.5 - Math.random() * 0.3, len * 0.62, w * 0.7, depth - 1);
    };
    g.strokeStyle = "rgba(70,20,60,0.75)";
    g.shadowColor = "rgba(170,120,255,0.6)";
    g.shadowBlur = 6;
    const H = c.height,
      Wd = c.width;
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? 0 : Wd;
      for (let k = 0; k < 5; k++) {
        const y = H * (0.3 + k * 0.1);
        branch(x0, y, side < 0 ? (Math.random() - 0.5) * 0.6 : Math.PI + (Math.random() - 0.5) * 0.6, Wd * 0.1, 5, 5);
      }
    }
  }

  // ---------------------------------------------------------------- vision à travers les murs
  private addGhost(root: THREE.Object3D, mat: THREE.ShaderMaterial) {
    if (this.ghostRoots.has(root)) return;
    this.ghostRoots.add(root);
    const list: THREE.Mesh[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !(m as any).isInstancedMesh && !(o as any).isSprite && m.geometry && !(m.userData as any).ghost) list.push(m);
    });
    for (const m of list.slice(0, 40)) {
      if (this.ghosts.length > 260) break;
      const gm = new THREE.Mesh(m.geometry, mat);
      gm.userData.ghost = true;
      gm.renderOrder = 999;
      gm.frustumCulled = false;
      m.add(gm);
      this.ghosts.push({ mesh: gm, owner: m });
    }
  }

  private clearGhosts() {
    for (const g of this.ghosts) g.owner.remove(g.mesh);
    this.ghosts = [];
    this.ghostRoots.clear();
  }

  private scanTargets() {
    const p = G.player.position;
    for (const [, r] of G.net?.peers ?? []) if ((r as any).body?.root && (r as any).target.distanceTo(p) < 600) this.addGhost((r as any).body.root, this.mats.player);
    for (const c of G.cars?.cars ?? []) if (c.pos.distanceTo(p) < 160) this.addGhost(c.root, this.mats.car);
    for (const s of this.seals) if (s.m.visible) this.addGhost(s.m, this.mats.secret);
    for (const d of this.dummies) if (d.g.position.distanceTo(p) < 200) this.addGhost(d.g, this.mats.dummy);
  }

  // ---------------------------------------------------------------- dojo céleste (Suisse)
  private buildDojo() {
    const c = COUNTRIES.find((k) => k.id === "suisse");
    if (!c) return;
    const X = c.x + 520,
      Z = c.z - 420;
    const Y = G.physics.terrain(X, Z);
    const root = new THREE.Group();
    G.scene.add(root);
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.5 });
    const stone = new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.85 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0x1f2a2e, roughness: 0.5, metalness: 0.2 });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, solid = false) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(X + x, Y + y + h / 2, Z + z);
      b.castShadow = b.receiveShadow = true;
      root.add(b);
      if (solid) G.physics.addBox({ x: X + x - w / 2, y: Y + y, z: Z + z - d / 2 }, { x: X + x + w / 2, y: Y + y + h, z: Z + z + d / 2 }, "dojo");
      return b;
    };
    box(46, 1.2, 34, stone, 0, -0.6, 0, true); // socle
    // tatamis
    const tcv = document.createElement("canvas");
    tcv.width = 256;
    tcv.height = 256;
    const tg = tcv.getContext("2d")!;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        tg.fillStyle = (i + j) % 2 ? "#c9c08a" : "#bfb57c";
        tg.fillRect(i * 64, j * 128, 64, 128);
        tg.strokeStyle = "#2a3a1a";
        tg.lineWidth = 4;
        tg.strokeRect(i * 64 + 2, j * 128 + 2, 60, 124);
      }
    const tt = new THREE.CanvasTexture(tcv);
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    tt.repeat.set(6, 4);
    tt.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ map: tt, roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(X, Y + 0.62, Z - 4);
    root.add(floor);
    box(31, 0.5, 23, wood, 0, 0, -4, true);
    // colonnes et toit à double avancée
    for (const x of [-15, -7.5, 0, 7.5, 15]) for (const z of [-15, 7]) box(0.8, 7, 0.8, wood, x, 0.5, z, true);
    box(33, 0.8, 25, dark, 0, 7.5, -4);
    for (const [y, w, d, h] of [[8.3, 40, 32, 4], [12, 26, 20, 4]]) {
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 1, 1, 4, 1).rotateY(Math.PI / 4), roofM);
      roof.scale.set(w, h, d);
      roof.position.set(X, Y + y + h / 2, Z - 4);
      roof.castShadow = true;
      root.add(roof);
    }
    // enseigne
    const scv = document.createElement("canvas");
    scv.width = 512;
    scv.height = 96;
    const sg = scv.getContext("2d")!;
    sg.fillStyle = "#1a0d08";
    sg.fillRect(0, 0, 512, 96);
    sg.fillStyle = "#e9d7a0";
    sg.font = "bold 52px Georgia, serif";
    sg.textAlign = "center";
    sg.fillText("DOJO CÉLESTE", 256, 66);
    const st = new THREE.CanvasTexture(scv);
    st.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.9), new THREE.MeshBasicMaterial({ map: st, side: THREE.DoubleSide }));
    sign.position.set(X, Y + 6.6, Z - 15.6);
    sign.rotation.y = Math.PI;
    root.add(sign);
    // mannequins d'entraînement (cour devant le dojo)
    for (let k = 0; k < 5; k++) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.2, 14), wood);
      post.position.y = 1.1;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), wood);
      head.position.y = 2.45;
      g.add(post, head);
      for (const [y, ry] of [[1.6, 0], [1.2, 1.2], [0.8, -0.8]]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), dark);
        arm.rotation.z = Math.PI / 2;
        arm.rotation.y = ry;
        arm.position.y = y;
        g.add(arm);
      }
      g.position.set(X - 12 + k * 6, Y + 0.6, Z - 22);
      g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
      root.add(g);
      G.physics.addBox({ x: g.position.x - 0.4, y: Y, z: g.position.z - 0.4 }, { x: g.position.x + 0.4, y: Y + 2.8, z: g.position.z + 0.4 }, "dummy");
      this.dummies.push({ g, hit: 0, shake: 0 });
    }
    // tapis de méditation
    for (let k = 0; k < 3; k++) {
      const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 24), new THREE.MeshStandardMaterial({ color: 0x5a2a8a, roughness: 0.9 }));
      mat.position.set(X - 6 + k * 6, Y + 0.9, Z + 2);
      root.add(mat);
      G.interact.add({
        id: "dojo-meditate-" + k,
        pos: mat.position.clone(),
        radius: 1.8,
        enabled: () => G.mode === "foot",
        label: () => "🧘 Méditer (recharge l'Œil Céleste)",
        action: () => this.meditate(mat.position.clone())
      });
    }
    G.interact.add({ id: "dojo-palms", pos: V3(X, Y + 1, Z - 19), radius: 6, enabled: () => G.mode === "foot", label: () => "👐 Rafale de paumes sur les mannequins", action: () => this.palms() });
    G.world.markers.push({ id: "dojo", name: "Dojo céleste (Suisse)", pos: V3(X, Y, Z), icon: "⛩", visible: () => true });
    this.dojoPos = V3(X, Y + 1, Z - 26);
  }
  dojoPos = V3();

  meditate(at?: THREE.Vector3) {
    if (G.mode !== "foot") return;
    if (at) G.player.teleport(at.clone().add(V3(0, 0.1, 0)), G.player.yaw);
    G.player.pose("meditate");
    this.meditating = true;
    bus.emit("toast", { text: "🧘 Méditation… l'énergie céleste remonte. Bouge pour arrêter." });
  }

  /** Rafale de paumes : touche les mannequins proches (et pousse un peu les amis en jeu). */
  palms() {
    if (!G.player.pose("palm")) return;
    G.audio.whoosh(0.4, 600, 1600, 0.08);
    const p = G.player.position;
    let n = 0;
    for (let i = 0; i < 16; i++) setTimeout(() => G.audio.tone(220 + Math.random() * 80, 0.05, "square", 0.03), i * 140);
    for (const d of this.dummies)
      if (d.g.position.distanceTo(p) < 6) {
        d.hit += 16;
        d.shake = 2.5;
        n++;
      }
    G.pvp?.melee(5, 26, "paumes");
    bus.emit("toast", { text: n ? `👐 Rafale de paumes : ${n * 16} coups portés !` : "👐 Rafale de paumes !" });
  }

  /** Rotation céleste : tourbillon d'énergie en dôme, repousse les mannequins autour. */
  spin() {
    if (!G.player.pose("spin")) return;
    G.audio.whoosh(1.2, 200, 1400, 0.14);
    this.wave.visible = true;
    this.wave.scale.setScalar(0.5);
    this.waveSpin = 1.2;
    const p = G.player.position;
    for (const d of this.dummies) if (d.g.position.distanceTo(p) < 7) (d.shake = 3), (d.hit += 1);
  }
  private waveSpin = 0;

  // ---------------------------------------------------------------- cache-cache (multijoueur)
  startHide() {
    if (!G.net?.list().length) return "Il faut au moins un ami connecté (📱 Multijoueur) pour jouer à cache-cache.";
    this.hide = { t0: Date.now(), seeker: G.net.id, found: new Set() };
    return "🙈 Cache-cache lancé ! Tes amis ont 30 secondes pour se cacher, puis active l'Œil Céleste pour les trouver (touche-les).";
  }

  private hideUpdate() {
    // annonce reçue d'un autre joueur (via son état réseau)
    for (const [id, r] of G.net?.peers ?? []) {
      const hs = (r as any).state?.hs as [number] | undefined;
      if (hs && hs[0] !== this.seenHide && Date.now() - hs[0] < 60000) {
        this.seenHide = hs[0];
        bus.emit("toast", { text: `🙈 ${(r as any).state?.n ?? "Un ami"} lance un cache-cache ! Cache-toi vite (30 s)…` });
        void id;
      }
    }
    const h = this.hide;
    if (!h) return;
    const el = (Date.now() - h.t0) / 1000;
    if (el > 240) {
      bus.emit("toast", { text: `🙈 Fin du cache-cache : ${h.found.size} ami(s) trouvé(s).` });
      this.hide = null;
      return;
    }
    if (el < 30) return;
    const p = G.player.position;
    for (const pl of G.net.list()) {
      if (h.found.has(pl.id)) continue;
      if (pl.pos.distanceTo(p) < 2.6) {
        h.found.add(pl.id);
        G.net.signal(pl.id, { t: "hs-found" });
        bus.emit("toast", { text: `🙈 Trouvé : ${pl.name} ! (${h.found.size}/${G.net.list().length})` });
        G.audio.tone(880, 0.15, "sine", 0.08, 1320);
        if (h.found.size >= G.net.list().length) {
          bus.emit("toast", { text: "🏆 Tout le monde est trouvé ! Bravo !" });
          G.fireworks?.show(12);
          this.hide = null;
        }
      }
    }
  }

  /** Informations réseau partagées (état du joueur). */
  netState() {
    return {
      ...(this.active ? { ey: 1 } : {}),
      ...(this.found.length ? { sc: this.found } : {}),
      ...(this.hide && this.hide.seeker === G.net?.id ? { hs: [this.hide.t0] } : {})
    };
  }

  teamProgress() {
    const all = new Set([...this.found, ...this.team]);
    return all.size;
  }

  sealHint() {
    const p = G.player.position;
    const all = new Set([...this.found, ...this.team]);
    const left = SEALS.filter((s) => !all.has(s.id));
    if (!left.length) return "Les 8 Sceaux célestes sont réunis !";
    const s = left.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    return `Mission d'équipe — Sceaux célestes : ${all.size}/8. Le plus proche est ${s.hint} (${d > 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d) + " m"}). Il n'apparaît qu'avec l'Œil Céleste.`;
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.t += dt;
    for (const m of Object.values(this.mats)) m.uniforms.uTime.value = this.t;
    // énergie
    if (this.active) {
      this.energy = Math.max(0, this.energy - dt * 1.6);
      if (this.energy <= 0) {
        this.toggle(false);
        bus.emit("toast", { text: "😮‍💨 Énergie céleste épuisée — méditez pour la recharger." });
      }
    } else this.energy = Math.min(100, this.energy + dt * (this.meditating ? 15 : 2.5));
    if (this.meditating && G.player.emoteState?.id !== "meditate") this.meditating = false;
    if (this.meditating && this.energy >= 100) bus.emit("toast", { text: "✨ Énergie céleste au maximum." }), (this.meditating = false);
    this.bar.style.width = `${this.energy}%`;
    // équipe : sceaux trouvés par les amis
    for (const [, r] of G.net?.peers ?? []) {
      const sc = (r as any).state?.sc as string[] | undefined;
      if (Array.isArray(sc))
        for (const id of sc)
          if (!this.team.has(id) && !this.found.includes(id) && SEALS.some((s) => s.id === id)) {
            this.team.add(id);
            bus.emit("toast", { text: `🔱 ${(r as any).state?.n ?? "Un ami"} a trouvé un Sceau céleste ! Équipe : ${this.teamProgress()}/8` });
          }
      // amis qui utilisent l'Œil Céleste / identité secrète : on l'affiche sur leur avatar
      (r as any).body?.celestial?.(!!(r as any).state?.ey);
      (r as any).body?.setMask?.(!!((r as any).state?.mk || (r as any).state?.pk));
    }
    this.hideUpdate();
    // mannequins qui tremblent
    for (const d of this.dummies)
      if (d.shake > 0) {
        d.shake = Math.max(0, d.shake - dt * 2);
        d.g.rotation.z = Math.sin(this.t * 40) * 0.12 * d.shake;
      } else d.g.rotation.z = 0;
    // onde (activation ou rotation céleste)
    if (this.wave.visible) {
      const s = this.wave.scale.x;
      if (this.waveSpin > 0) {
        this.waveSpin -= dt;
        this.wave.position.copy(G.player.position).add(V3(0, 1, 0));
        this.wave.scale.setScalar(Math.min(3.2, s + dt * 6));
        (this.wave.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.min(1, this.waveSpin);
        if (this.waveSpin <= 0) this.wave.visible = false;
      } else {
        this.wave.position.copy(G.player.position).add(V3(0, 1.6, 0));
        this.wave.scale.setScalar(s + dt * 260);
        (this.wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.25 * (1 - s / 260));
        if (s > 260) this.wave.visible = false;
      }
    }
    if (G.mode === "foot" && G.input.hit("KeyO")) this.toggle();
    if (!this.active) return;
    if (G.mode !== "foot") return this.toggle(false);
    // progression de l'activation : filtre monochrome bleuté qui monte
    this.act = Math.min(1, this.act + dt * 1.6);
    const a = this.act;
    // vision monochrome bleutée (appliquée d'un coup après le flash d'activation, sans couleurs parasites)
    G.renderer.domElement.style.filter = a < 0.2 ? `brightness(${1 + (0.2 - a) * 4})` : "grayscale(1) sepia(0.3) hue-rotate(185deg) saturate(1.4) contrast(1.22) brightness(1.06)";
    this.veins.style.opacity = String(Math.min(1, a * 1.4) * 0.85);
    // cibles visibles à travers les murs (rafraîchies chaque seconde)
    this.refresh -= dt;
    if (this.refresh <= 0) {
      this.refresh = 1;
      this.scanTargets();
    }
    // sceaux : ramassés quand on les touche
    const p = G.player.position;
    for (const s of this.seals) {
      if (!s.m.visible) continue;
      s.m.rotation.y += dt * 1.6;
      if (s.m.position.distanceTo(p) < 2.8) {
        s.m.visible = false;
        this.found.push(s.id);
        store.set("griot-seals", this.found);
        G.audio.tone(660, 0.3, "triangle", 0.1, 1320);
        const n = this.teamProgress();
        bus.emit("toast", { text: n >= 8 ? "🏆 MISSION D'ÉQUIPE ACCOMPLIE : les 8 Sceaux célestes sont réunis !" : `🔱 Sceau céleste trouvé ! Équipe : ${n}/8` });
        if (n >= 8) G.fireworks?.show(30);
      }
    }
    if (G.input.hit("KeyZ")) this.cycleZoom();
    if (G.input.hit("KeyR")) this.palms();
    if (G.input.hit("KeyC")) this.spin();
  }

  /** Après le rendu principal : médaillon de vision arrière (360°). */
  afterRender() {
    if (!this.active || this.act < 0.5) return;
    const r = G.renderer;
    const el = this.overlay.querySelector<HTMLElement>(".ceye-rear")!;
    const rect = el.getBoundingClientRect();
    const crect = r.domElement.getBoundingClientRect();
    if (!rect.width || !crect.width) return;
    const sx = (rect.left - crect.left) * (r.domElement.clientWidth / crect.width),
      sy = (crect.bottom - rect.bottom) * (r.domElement.clientHeight / crect.height);
    const w = rect.width,
      h = rect.height;
    const p = G.player.position;
    this.rearCam.aspect = w / h;
    this.rearCam.updateProjectionMatrix();
    this.rearCam.position.set(p.x, p.y + 1.65, p.z);
    const back = V3(Math.sin(G.player.yaw), 0, Math.cos(G.player.yaw));
    this.rearCam.lookAt(this.rearCam.position.clone().add(back));
    const vp = new THREE.Vector4();
    r.getViewport(vp);
    const au = r.autoClear;
    r.autoClear = true;
    r.setScissorTest(true);
    r.setScissor(sx, sy, w, h);
    r.setViewport(sx, sy, w, h);
    const sm = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    r.render(G.scene, this.rearCam);
    r.shadowMap.autoUpdate = sm;
    r.setScissorTest(false);
    r.setViewport(vp);
    r.autoClear = au;
  }
}
