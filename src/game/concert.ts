// CONCERTS & DJ : la Grande Scène royale — écran géant, projecteurs mobiles, lasers, enceintes,
// une foule qui danse au rythme. Au pupitre, tu deviens DJ : 6 styles de musique générés en direct
// (Afro, Électro, Pop, Oriental, Hip-hop, Valse royale), tempo réglable, effets « drop » et sirène.
// « Danser avec la foule » : toute la fosse danse avec toi.
import * as THREE from "three";
import { G, bus } from "../core";
import { findFree, imperialCands } from "./spots";
import { DOMAIN_SLOTS } from "../world/imperialdomain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type StyleId = "afro" | "electro" | "pop" | "oriental" | "hiphop" | "valse";
interface Style {
  name: string;
  icon: string;
  bpm: number;
  kick: string;
  snare: string;
  hat: string;
  bass: number[]; // demi-tons par pas (-1 = silence)
  lead: number[];
  root: number;
  chords: number[][];
  wave: OscillatorType;
  color: number;
}
const STYLES: Record<StyleId, Style> = {
  afro: { name: "Afro", icon: "🌍", bpm: 104, kick: "x..x..x...x..x..", snare: "....x.......x...", hat: "x.xxx.xxx.xxx.xx", bass: [0, -1, -1, 0, -1, 7, -1, 5, 0, -1, -1, 3, -1, 5, -1, -1], lead: [12, -1, 15, -1, 17, 15, -1, 12, -1, 10, 12, -1, -1, -1, 7, -1], root: 45, chords: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [-2, 2, 5]], wave: "triangle", color: 0xffa030 },
  electro: { name: "Électro", icon: "⚡", bpm: 126, kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x.", bass: [0, 0, 12, 0, 0, 12, 0, 12, 0, 0, 12, 0, 3, 3, 15, 3], lead: [24, -1, 22, -1, 19, -1, 22, -1, 24, -1, 27, -1, 26, -1, 22, -1], root: 41, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 2]], wave: "sawtooth", color: 0x4fd2ff },
  pop: { name: "Pop", icon: "🎤", bpm: 116, kick: "x.......x.x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", bass: [0, -1, 0, -1, 0, -1, 0, 7, 5, -1, 5, -1, 5, -1, 4, -1], lead: [16, -1, 16, 19, -1, 21, 19, -1, 16, -1, 14, -1, 12, -1, -1, -1], root: 48, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], wave: "square", color: 0xff8ac8 },
  oriental: { name: "Oriental", icon: "🌙", bpm: 98, kick: "x..x..x.x..x....", snare: "...x..x....x..x.", hat: "x.x.x.x.x.x.x.x.", bass: [0, -1, 0, 1, -1, 0, -1, -1, 0, -1, 4, -1, 5, 4, 1, -1], lead: [12, 13, 16, 17, 19, -1, 17, 16, 13, 12, -1, 13, 16, -1, 12, -1], root: 50, chords: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [-2, 1, 5]], wave: "triangle", color: 0xd8b25a },
  hiphop: { name: "Hip-hop", icon: "🎧", bpm: 90, kick: "x.....x...x.....", snare: "....x.......x...", hat: "x.x.x.xxx.x.x.x.", bass: [0, -1, -1, -1, -1, -1, 0, -1, 3, -1, -1, -1, 5, -1, 3, -1], lead: [-1, -1, 15, -1, -1, 12, -1, -1, -1, -1, 10, -1, 12, -1, -1, -1], root: 43, chords: [[0, 3, 7, 10], [-4, 0, 3, 7], [5, 8, 12], [3, 7, 10]], wave: "sine", color: 0xc87aff },
  valse: { name: "Valse royale", icon: "🎻", bpm: 150, kick: "x..x..x..x..", snare: "............", hat: ".x.x..x.x..x", bass: [0, -1, -1, 7, -1, -1, 5, -1, -1, 7, -1, -1], lead: [12, 16, 19, 24, 19, 16, 17, 21, 24, 23, 19, 14], root: 48, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], wave: "triangle", color: 0xffe2b8 }
};
const IDS = Object.keys(STYLES) as StyleId[];
const hz = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

export class Concert {
  pos = new THREE.Vector3();
  playing: StyleId | null = null;
  bpm = 110;
  private out: GainNode | null = null;
  private step = 0;
  private nextTime = 0;
  private timer = 0;
  private beat = 0; // 1 au temps, décroît
  private panel!: HTMLDivElement;
  private screen!: { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D; t: THREE.CanvasTexture; last: number };
  private beams: THREE.Mesh[] = [];
  private lasers: THREE.Mesh[] = [];
  private crowd!: THREE.InstancedMesh;
  private crowdBase: THREE.Vector3[] = [];
  private groupDance = 0;
  private t = 0;
  private noise: AudioBuffer | null = null;
  private auto = true;

  build() {
    const p = findFree([DOMAIN_SLOTS.concert.clone(), ...imperialCands([330, -380], [-330, -380], [330, 250])], 30, 40);
    this.pos.copy(p);
    const root = new THREE.Group();
    G.scene.add(root);
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.8, roughness: 0.35 });
    const black = new THREE.MeshStandardMaterial({ color: 0x0b0c12, roughness: 0.6 });
    // scène (fait face au sud : le public est au sud, +z)
    const stage = new THREE.Mesh(new THREE.BoxGeometry(36, 2, 16), black);
    stage.position.set(p.x, p.y + 1, p.z - 12);
    root.add(stage);
    G.physics.addBox({ x: p.x - 18, y: p.y - 1, z: p.z - 20 }, { x: p.x + 18, y: p.y + 2, z: p.z - 4 }, "stage");
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 1), black);
      st.position.set(p.x + 21, p.y + 0.25 + i * 0.5, p.z - 6 - i);
      root.add(st);
      G.physics.addBox({ x: p.x + 18, y: p.y, z: p.z - 6.5 - i }, { x: p.x + 24, y: p.y + 0.5 + i * 0.5, z: p.z - 5.5 - i }, "stage");
    }
    // portique (truss) et toit
    for (const s of [-1, 1]) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(1.2, 16, 1.2), metal);
      tw.position.set(p.x + s * 18, p.y + 8, p.z - 5);
      root.add(tw);
      const tw2 = tw.clone();
      tw2.position.z = p.z - 19;
      root.add(tw2);
      G.physics.addBox({ x: p.x + s * 18 - 0.6, y: p.y, z: p.z - 5.6 }, { x: p.x + s * 18 + 0.6, y: p.y + 16, z: p.z - 4.4 }, "stage");
      // enceintes
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 2.4), black);
        sp.position.set(p.x + s * 21.5, p.y + 1.2 + k * 2.45, p.z - 4);
        root.add(sp);
        for (const [r, y] of [
          [0.8, 0.3],
          [0.35, -0.75]
        ]) {
          const cone = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshStandardMaterial({ color: 0x1a1a22, metalness: 0.4, roughness: 0.5 }));
          cone.position.set(sp.position.x, sp.position.y + y, sp.position.z + 1.21);
          cone.userData.speaker = true;
          root.add(cone);
        }
      }
      G.physics.addBox({ x: p.x + s * 21.5 - 1.5, y: p.y, z: p.z - 5.2 }, { x: p.x + s * 21.5 + 1.5, y: p.y + 7.4, z: p.z - 2.8 }, "stage");
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(38, 0.8, 16), metal);
    roof.position.set(p.x, p.y + 16.4, p.z - 12);
    root.add(roof);
    // écran géant LED
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.screen = { c, ctx: c.getContext("2d")!, t: tex, last: 0 };
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.position.set(p.x, p.y + 9.5, p.z - 19.4);
    root.add(scr);
    // pupitre du DJ
    const booth = new THREE.Mesh(new THREE.BoxGeometry(6, 1.3, 2), new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.6, roughness: 0.25, emissive: 0x2a0a4a, emissiveIntensity: 0.6 }));
    booth.position.set(p.x, p.y + 2.65, p.z - 10);
    root.add(booth);
    G.physics.addBox({ x: p.x - 3, y: p.y + 2, z: p.z - 11 }, { x: p.x + 3, y: p.y + 3.3, z: p.z - 9 }, "stage");
    for (const s of [-1, 1]) {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 32), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, metalness: 0.5, roughness: 0.3 }));
      deck.position.set(p.x + s * 1.6, p.y + 3.35, p.z - 10);
      deck.userData.deck = true;
      root.add(deck);
    }
    // projecteurs mobiles (faisceaux)
    for (let i = 0; i < 8; i++) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(2.2, 34, 20, 1, true).translate(0, -17, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.set(p.x - 15.75 + i * 4.5, p.y + 15.8, p.z - 5.5);
      beam.userData.i = i;
      root.add(beam);
      this.beams.push(beam);
    }
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 80, 6).translate(0, 40, 0), new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      l.position.set(p.x - 10 + i * 4, p.y + 15.5, p.z - 18);
      root.add(l);
      this.lasers.push(l);
    }
    // la fosse et la foule
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 40), new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.4, metalness: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(p.x, p.y + 0.04, p.z + 14);
    root.add(floor);
    const N = 90;
    this.crowd = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), N);
    for (let i = 0; i < N; i++) {
      const b = V3(p.x + (Math.random() - 0.5) * 40, p.y + 0.75, p.z + 2 + Math.random() * 28);
      if (Math.abs(b.x - p.x) < 2.5 && b.z < p.z + 20) b.x += 5; // allée centrale libre
      this.crowdBase.push(b);
      this.crowd.setColorAt(i, new THREE.Color().setHSL(Math.random(), 0.65, 0.5));
    }
    root.add(this.crowd);
    root.traverse((o) => ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).userData.i ? ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true) : 0));
    this.beams.forEach((b) => (b.castShadow = false));
    G.world.markers.push({ id: "concert", name: "Grande Scène (concerts & DJ)", pos: p.clone(), icon: "🎤", visible: () => true });
    G.interact.add({ id: "dj-booth", pos: V3(p.x, p.y + 3, p.z - 8.2), radius: 3, enabled: () => G.mode === "foot", label: () => "🎧 Devenir DJ (choisir la musique)", action: () => this.openPanel() });
    G.interact.add({ id: "concert-dance", pos: V3(p.x, p.y + 1, p.z + 8), radius: 8, enabled: () => G.mode === "foot", label: () => (this.playing ? "💃 Danser avec la foule" : "🎵 Lancer le concert"), action: () => (this.playing ? this.danceTogether() : this.play("afro")) });
    // panneau DJ
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (!b) return;
      const d = b.dataset;
      if (d.style) this.play(d.style as StyleId);
      if (d.bpm) this.bpm = Math.max(70, Math.min(160, this.bpm + +d.bpm));
      if (d.fx === "drop") this.drop();
      if (d.fx === "siren") this.siren();
      if (d.fx === "stop") this.stop();
      if (d.fx === "close") return void (this.panel.hidden = true);
      this.openPanel();
    };
    G.palace.updaters.push((dt) => this.update(dt));
  }

  openPanel() {
    this.panel.innerHTML =
      `<div class="gp-title">🎧 Pupitre du DJ — Grande Scène</div><div class="gp-grid">` +
      IDS.map((id) => `<button data-style="${id}" class="${this.playing === id ? "on" : ""}"><span style="font-size:20px">${STYLES[id].icon}</span>${STYLES[id].name}${this.playing === id ? " ▶" : ""}</button>`).join("") +
      `</div><div class="gp-grid" style="margin-top:8px"><button data-bpm="-6">🐢 Tempo −</button><button data-bpm="6">🐇 Tempo + (${this.bpm} BPM)</button><button data-fx="drop">💥 DROP !</button><button data-fx="siren">🚨 Sirène</button><button data-fx="stop">⏹ Arrêter</button></div>` +
      `<p>La musique est créée en direct par le jeu. La foule danse au rythme et les lumières suivent le tempo.</p><button class="gp-close" data-fx="close">Fermer</button>`;
    this.panel.hidden = false;
  }

  play(id: StyleId) {
    G.audio.unlock();
    const ctx = G.audio.ctx;
    if (!ctx) return bus.emit("toast", { text: "🔇 Touche l'écran une fois pour activer le son, puis relance la musique." });
    if (!this.out) {
      this.out = ctx.createGain();
      this.out.gain.value = 0;
      this.out.connect(G.audio.master);
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.playing !== id) this.bpm = STYLES[id].bpm;
    this.playing = id;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.1;
    if (!this.timer) this.timer = window.setInterval(() => this.schedule(), 25);
    bus.emit("toast", { text: `${STYLES[id].icon} Musique ${STYLES[id].name} lancée — ${this.bpm} BPM. Toute la fosse danse !` });
  }

  stop() {
    this.playing = null;
    if (this.timer) clearInterval(this.timer), (this.timer = 0);
  }

  danceTogether() {
    this.groupDance = 12;
    G.emotes?.play("dance");
    bus.emit("toast", { text: "💃 Toute la foule danse avec toi !" });
  }

  drop() {
    if (!this.playing) return;
    const ctx = G.audio.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(800, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 1.2);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 1.3);
    this.groupDance = 8;
    G.fireworks?.show(4);
  }

  siren() {
    const ctx = G.audio.ctx;
    if (!ctx || !this.out) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    for (let i = 0; i < 8; i++) o.frequency.setValueAtTime(i % 2 ? 880 : 660, t + i * 0.18);
    g.gain.setValueAtTime(0.08, t);
    g.gain.linearRampToValueAtTime(0, t + 1.5);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 1.5);
  }

  // ------------------------------------------------------------------ séquenceur
  private schedule() {
    const ctx = G.audio.ctx;
    if (!ctx || !this.playing) return;
    const s = STYLES[this.playing];
    const len = s.kick.length;
    const stepDur = 60 / this.bpm / (len === 12 ? 3 : 4);
    while (this.nextTime < ctx.currentTime + 0.12) {
      const i = this.step % len;
      const bar = Math.floor(this.step / len) % s.chords.length;
      const t = this.nextTime;
      if (s.kick[i] === "x") this.kick(t);
      if (s.snare[i] === "x") this.noiseHit(t, 0.16, 1800, "bandpass", 0.22);
      if (s.hat[i] === "x") this.noiseHit(t, 0.04, 8000, "highpass", 0.07);
      const b = s.bass[i % s.bass.length];
      if (b >= 0) this.note(t, hz(s.root - 12 + b + s.chords[bar][0]), stepDur * 1.6, "sawtooth", 0.13, 600);
      const l = s.lead[i % s.lead.length];
      if (l >= 0) this.note(t, hz(s.root + l), stepDur * 1.8, s.wave, 0.05, 3000);
      if (i === 0) for (const n of s.chords[bar]) this.note(t, hz(s.root + 12 + n), stepDur * len * 0.95, "sine", 0.025, 2000);
      if (i % (len === 12 ? 3 : 4) === 0) setTimeout(() => (this.beat = 1), Math.max(0, (t - ctx.currentTime) * 1000));
      this.nextTime += stepDur;
      this.step++;
    }
  }
  private kick(t: number) {
    const ctx = G.audio.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + 0.32);
  }
  private noiseHit(t: number, dur: number, f: number, type: BiquadFilterType, vol: number) {
    const ctx = G.audio.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(fl).connect(g).connect(this.out!);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }
  private note(t: number, f: number, dur: number, type: OscillatorType, vol: number, cut: number) {
    const ctx = G.audio.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const fl = ctx.createBiquadFilter();
    fl.type = "lowpass";
    fl.frequency.value = cut;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(fl).connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------------ boucle
  private update(dt: number) {
    this.t += dt;
    const p = this.pos;
    const pl = G.player.position;
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    const near = d < 600 && Math.abs(pl.y - p.y) < 400;
    // concert automatique quand on s'approche (on peut l'arrêter au pupitre)
    if (near && d < 70 && !this.playing && this.auto && G.audio.ctx) (this.auto = false), this.play(IDS[Math.floor(Math.random() * 5)]);
    if (d > 700 && this.playing) this.stop(), (this.auto = true);
    if (this.out) this.out.gain.value = this.playing ? Math.max(0, 1 - d / 260) * 0.9 : 0;
    if (!near) return;
    this.beat = Math.max(0, this.beat - dt * 4);
    this.groupDance = Math.max(0, this.groupDance - dt);
    const col = new THREE.Color(this.playing ? STYLES[this.playing].color : 0x666677);
    const on = !!this.playing;
    this.beams.forEach((b, i) => {
      b.visible = on;
      b.rotation.z = Math.sin(this.t * 0.9 + i) * 0.6;
      b.rotation.x = 0.35 + Math.sin(this.t * 0.7 + i * 1.3) * 0.35;
      (b.material as THREE.MeshBasicMaterial).color.copy(col).offsetHSL((i % 3) * 0.12, 0, 0);
      (b.material as THREE.MeshBasicMaterial).opacity = 0.08 + this.beat * 0.12;
    });
    this.lasers.forEach((l, i) => {
      l.visible = on && this.beat > 0.3;
      l.rotation.x = 1.2 + Math.sin(this.t * 2 + i) * 0.25;
      l.rotation.z = Math.sin(this.t * 1.3 + i * 0.8) * 0.8;
    });
    // foule
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < this.crowdBase.length; i++) {
      const b = this.crowdBase[i];
      const jump = on ? (this.groupDance > 0 ? Math.abs(Math.sin(this.t * 5 + i * 0.1)) * 0.7 : this.beat * 0.35 * ((i % 3) / 2)) : 0;
      q.setFromEuler(new THREE.Euler(0, 0, on ? Math.sin(this.t * 4 + i) * 0.15 : 0));
      m4.compose(V3(b.x, b.y + jump, b.z), q, V3(1, 1, 1));
      this.crowd.setMatrixAt(i, m4);
    }
    this.crowd.instanceMatrix.needsUpdate = true;
    // écran géant : égaliseur + titre
    if (this.t - this.screen.last > 1 / 15) {
      this.screen.last = this.t;
      const { ctx, c } = this.screen;
      ctx.fillStyle = "#05030c";
      ctx.fillRect(0, 0, c.width, c.height);
      const hex = "#" + col.getHexString();
      for (let k = 0; k < 32; k++) {
        const h = on ? (0.2 + this.beat * 0.6) * (0.4 + 0.6 * Math.abs(Math.sin(this.t * 3 + k * 0.7))) * 170 : 6;
        ctx.fillStyle = hex;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(10 + k * 15.5, 240 - h, 11, h);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 40px Orbitron, Arial";
      ctx.textAlign = "center";
      ctx.fillText(on ? `${STYLES[this.playing!].icon} ${STYLES[this.playing!].name.toUpperCase()} · ${this.bpm} BPM` : "GRANDE SCÈNE ROYALE", 256, 56);
      this.screen.t.needsUpdate = true;
    }
  }
}
