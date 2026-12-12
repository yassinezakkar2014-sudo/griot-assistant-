// EFFETS DE L'INTERFACE GRIOT
// · Démarrage : l'écran se fissure comme du verre, explose, et les éclats se rassemblent en « GRIOT ».
// · GRIOT en hologramme 3D : une tête holographique qui tourne et parle au centre de l'accueil.
// · Thème selon l'heure : or royal le matin, cyan le jour, rouge et noir la nuit.
// · Alerte royale : tout passe au rouge, sirène douce, messages qui défilent.
import * as THREE from "three";
import { bus } from "../core";
import { themeRGB } from "./holo";

// ====================================================================== thème selon l'heure
export function hourTheme(h = new Date().getHours()) {
  return h >= 6 && h < 11 ? "matin" : h >= 11 && h < 19 ? "jour" : "nuit";
}
function applyTheme() {
  const th = hourTheme();
  if (document.documentElement.dataset.theme !== th) document.documentElement.dataset.theme = th;
}

// ====================================================================== alerte royale
let alertEnd = 0;
let alertTimer = 0;
function siren(ctx: AudioContext, secs: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = "sine";
  const t0 = ctx.currentTime;
  for (let i = 0; i < secs * 1.2; i++) {
    o.frequency.setValueAtTime(620, t0 + i / 1.2);
    o.frequency.linearRampToValueAtTime(880, t0 + i / 1.2 + 0.42);
  }
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.05, t0 + 0.3);
  g.gain.setValueAtTime(0.05, t0 + secs - 0.6);
  g.gain.linearRampToValueAtTime(0, t0 + secs);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(t0 + secs);
}
let actx: AudioContext | null = null;
function setAlert(on: boolean) {
  const el = document.getElementById("alertFx")!;
  document.documentElement.classList.toggle("alert", on);
  el.hidden = !on;
  clearTimeout(alertTimer);
  if (!on) return;
  alertEnd = Date.now() + 20000;
  alertTimer = window.setTimeout(() => setAlert(false), 20000);
  try {
    actx ??= new AudioContext();
    actx.resume();
    siren(actx, 4.5);
  } catch {
    /* pas de son */
  }
  const msgs = [
    "⚠ ALERTE ROYALE",
    "TOUS LES SYSTÈMES DU ROYAUME EN ÉVEIL",
    "GARDE IMPÉRIALE EN POSITION",
    "BOUCLIERS DU PALAIS : ACTIFS",
    "SATELLITES ROYAUX : BALAYAGE EN COURS",
    "RÉSEAU GRIOT : PRIORITÉ ABSOLUE",
    "CODE OR — SA MAJESTÉ EST EN SÉCURITÉ"
  ];
  el.querySelector(".al-ticker span")!.textContent = (msgs.join("   ◆   ") + "   ◆   ").repeat(3);
}

// ====================================================================== démarrage : écran brisé
function shatter() {
  try {
    if (sessionStorage.getItem("griot-boot")) return;
    sessionStorage.setItem("griot-boot", "1");
  } catch {
    /* ignore */
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas");
  c.id = "shatter";
  document.body.appendChild(c);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = innerWidth,
    H = innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  const x = c.getContext("2d")!;
  x.scale(dpr, dpr);
  const cx = W / 2,
    cy = H / 2;
  // fissures : rayons depuis le point d'impact + anneaux
  const rays: { a: number; pts: [number, number][] }[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.random() * 0.2;
    const pts: [number, number][] = [[cx, cy]];
    let r = 0;
    while (r < Math.hypot(W, H)) {
      r += 30 + Math.random() * 70;
      const aa = a + (Math.random() - 0.5) * 0.18;
      pts.push([cx + Math.cos(aa) * r, cy + Math.sin(aa) * r]);
    }
    rays.push({ a, pts });
  }
  // éclats : triangles entre deux rayons voisins et deux anneaux
  type Shard = { p: [number, number][]; c: [number, number]; vx: number; vy: number; vr: number; r: number; tx: number; ty: number; home: boolean };
  const shards: Shard[] = [];
  for (let i = 0; i < rays.length; i++) {
    const A = rays[i].pts,
      B = rays[(i + 1) % rays.length].pts;
    const n = Math.min(A.length, B.length);
    for (let k = 0; k < n - 1; k++) {
      for (const tri of [[A[k], A[k + 1], B[k + 1]], [A[k], B[k + 1], B[k]]] as [number, number][][]) {
        const gx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3,
          gy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const d = Math.hypot(gx - cx, gy - cy) + 1;
        shards.push({ p: tri.map(([px, py]) => [px - gx, py - gy]), c: [gx, gy], vx: ((gx - cx) / d) * (300 + Math.random() * 500), vy: ((gy - cy) / d) * (300 + Math.random() * 500) - 120, vr: (Math.random() - 0.5) * 8, r: 0, tx: 0, ty: 0, home: false });
      }
    }
  }
  const fw = Math.min(W * 0.7, 700);
  const sample = () => {
    const off = document.createElement("canvas");
    off.width = fw;
    off.height = fw * 0.3;
    const ox = off.getContext("2d")!;
    ox.fillStyle = "#fff";
    ox.font = `900 ${fw * 0.2}px Orbitron, sans-serif`;
    ox.textAlign = "center";
    ox.textBaseline = "middle";
    ox.fillText("GRIOT", fw / 2, off.height / 2);
    const data = ox.getImageData(0, 0, off.width, off.height).data;
    const targets: [number, number][] = [];
    const step = Math.max(5, Math.round(fw / 110));
    for (let yy = 0; yy < off.height; yy += step) for (let xx = 0; xx < off.width; xx += step) if (data[(yy * off.width + xx) * 4 + 3] > 128) targets.push([cx - fw / 2 + xx, cy - off.height / 2 + yy]);
    shards.sort(() => Math.random() - 0.5);
    const homeN = Math.min(targets.length, shards.length);
    for (let i = 0; i < homeN; i++) {
      shards[i].home = true;
      shards[i].tx = targets[i][0];
      shards[i].ty = targets[i][1];
    }
  };
  const rgb = () => themeRGB();
  let t0 = performance.now();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    c.style.opacity = "0";
    setTimeout(() => c.remove(), 600);
  };
  c.addEventListener("pointerdown", finish);
  const frame = (now: number) => {
    if (done) return;
    const t = (now - t0) / 1000;
    x.clearRect(0, 0, W, H);
    const C = rgb();
    if (t < 1.0) {
      // vitre sombre qui se fissure
      x.fillStyle = "#020407";
      x.fillRect(0, 0, W, H);
      const k = Math.min(1, t / 0.7);
      x.strokeStyle = `rgba(${C}, 0.9)`;
      x.lineWidth = 1.2;
      x.shadowColor = `rgba(${C}, 0.9)`;
      x.shadowBlur = 8;
      for (const r of rays) {
        x.beginPath();
        const m = Math.max(2, Math.floor(r.pts.length * k));
        r.pts.slice(0, m).forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
        x.stroke();
      }
      x.shadowBlur = 0;
      if (t > 0.05 && t < 0.15) {
        x.fillStyle = `rgba(${C}, 0.5)`;
        x.fillRect(0, 0, W, H);
      }
    } else {
      const te = t - 1.0;
      for (const s of shards) {
        let px: number, py: number, rot: number, alpha: number, sc: number;
        if (!s.home || te < 0.9) {
          px = s.c[0] + s.vx * te;
          py = s.c[1] + s.vy * te + 260 * te * te;
          rot = s.vr * te;
          alpha = s.home ? 1 : Math.max(0, 1 - te / 1.1);
          sc = 1;
        } else {
          // retour en tourbillon vers la lettre
          const k = Math.min(1, (te - 0.9) / 1.1);
          const e = 1 - Math.pow(1 - k, 3);
          const sx = s.c[0] + s.vx * 0.9,
            sy = s.c[1] + s.vy * 0.9 + 260 * 0.81;
          px = sx + (s.tx - sx) * e;
          py = sy + (s.ty - sy) * e;
          rot = s.vr * 0.9 * (1 - e);
          alpha = 1;
          sc = 1 - e * 0.94;
        }
        if (alpha <= 0) continue;
        x.save();
        x.translate(px, py);
        x.rotate(rot);
        x.scale(sc, sc);
        x.beginPath();
        s.p.forEach(([qx, qy], i) => (i ? x.lineTo(qx, qy) : x.moveTo(qx, qy)));
        x.closePath();
        x.globalAlpha = alpha;
        x.fillStyle = s.home && te > 1.4 ? `rgba(${C}, 0.95)` : "rgba(6, 14, 22, 0.96)";
        x.fill();
        x.strokeStyle = `rgba(${C}, 0.8)`;
        x.lineWidth = 1 / Math.max(sc, 0.1);
        x.stroke();
        x.restore();
      }
      x.globalAlpha = 1;
      if (te > 2.0) {
        const k = Math.min(1, (te - 2.0) / 0.5);
        x.shadowColor = `rgba(${C}, 1)`;
        x.shadowBlur = 30 * k;
        x.fillStyle = `rgba(${C}, ${k})`;
        x.font = `900 ${fw * 0.2}px Orbitron, sans-serif`;
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText("GRIOT", cx, cy);
        x.shadowBlur = 0;
      }
      if (te > 2.9) finish();
    }
    requestAnimationFrame(frame);
  };
  // attend la police avant de lancer (le texte « GRIOT » doit être en Orbitron)
  (document.fonts?.ready ?? Promise.resolve()).then(() => {
    sample();
    t0 = performance.now();
    requestAnimationFrame(frame);
  });
  setTimeout(finish, 8000);
}

// ====================================================================== hologramme 3D de GRIOT
function hologram() {
  const ring = document.querySelector<HTMLElement>("#loader .logo-ring");
  if (!ring) return;
  const canvas = document.createElement("canvas");
  canvas.className = "holo3d";
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return; // pas de WebGL : on garde la puce
  }
  ring.classList.add("has-holo");
  ring.appendChild(canvas);
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 0.15, 6.2);
  const color = new THREE.Color(0x96e1ff);
  const add = (o: THREE.Object3D) => (head.add(o), o);
  const head = new THREE.Group();
  scene.add(head);
  const mk = (opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const wire = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  // crâne et visage
  const skullG = new THREE.IcosahedronGeometry(1, 3);
  const pa = skullG.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pa.count; i++) {
    let px = pa.getX(i),
      py = pa.getY(i),
      pz = pa.getZ(i);
    px *= 0.8;
    pz *= 0.9;
    if (py < 0) {
      px *= 1 + py * 0.28; // mâchoire plus fine
      pz *= 1 + py * 0.1;
    }
    if (pz > 0.4 && Math.abs(py) < 0.2) pz += 0.06; // pommettes
    pa.setXYZ(i, px, py * 1.12, pz);
  }
  skullG.computeVertexNormals();
  add(new THREE.Mesh(skullG, wire));
  add(new THREE.Mesh(skullG, mk(0.06)));
  const pts = new THREE.Points(skullG, new THREE.PointsMaterial({ color, size: 0.035, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  add(pts);
  const eyes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    e.scale.set(1.6, 0.55, 0.6);
    e.position.set(s * 0.3, 0.15, 0.82);
    eyes.push(e);
    add(e);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 32), mk(0.95));
  mouth.position.set(0, -0.48, 0.78);
  mouth.scale.set(1.3, 0.2, 1);
  add(mouth);
  // anneaux en orbite, cou et socle
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.45 + i * 0.18, 0.008, 6, 96), mk(0.6 - i * 0.15));
    r.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
    rings.push(r);
    scene.add(r);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 0.6, 24, 4, true), wire);
  neck.position.y = -1.35;
  scene.add(neck);
  const base = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 64), mk(0.35));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -1.7;
  scene.add(base);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.1, 3.6, 48, 1, true), mk(0.05));
  scene.add(beam);
  // bande de balayage
  const scan = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.04, 48, 1, true), mk(0.5));
  scene.add(scan);

  let level = 0;
  bus.on("griot:level", (l: number) => (level = l));
  const loader = document.getElementById("loader")!;
  let last = 0;
  let lastRGB = "";
  const loop = (ms: number) => {
    requestAnimationFrame(loop);
    if (ms - last < 40) return;
    last = ms;
    if (loader.classList.contains("gone") || document.body.classList.contains("aisam") || document.hidden || canvas.offsetParent === null) return;
    const t = ms / 1000;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    }
    const rgb = themeRGB();
    if (rgb !== lastRGB) {
      lastRGB = rgb;
      const [r, g, b] = rgb.split(",").map((v) => +v / 255);
      color.setRGB(r, g, b, THREE.SRGBColorSpace);
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (m && "color" in m && !eyes.includes(o as THREE.Mesh)) m.color.copy(color);
      });
    }
    head.rotation.y = Math.sin(t * 0.5) * 0.7;
    head.rotation.x = Math.sin(t * 0.37) * 0.06;
    head.position.y = Math.sin(t * 1.1) * 0.04;
    const talk = Math.min(1, level * 3);
    mouth.scale.y = 0.2 + talk * 1.4 + (talk > 0.05 ? Math.abs(Math.sin(t * 18)) * 0.3 : 0);
    const blink = Math.sin(t * 0.9) > 0.985 ? 0.1 : 1;
    for (const e of eyes) e.scale.y = 0.55 * blink;
    rings.forEach((r, i) => (r.rotation.z = t * (0.4 + i * 0.25) * (i % 2 ? -1 : 1)));
    scan.position.y = -1.2 + ((t * 0.8) % 2.6);
    (pts.material as THREE.PointsMaterial).opacity = 0.6 + talk * 0.4;
    (wire as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(t * 7) * 0.05 + talk * 0.3;
    renderer.render(scene, cam);
  };
  requestAnimationFrame(loop);
}

export function initFx() {
  applyTheme();
  setInterval(applyTheme, 30000);
  const al = document.createElement("div");
  al.id = "alertFx";
  al.hidden = true;
  al.innerHTML = `<div class="al-vig"></div><div class="al-top">⚠ ALERTE ROYALE ⚠</div><div class="al-ticker"><span></span></div><button class="al-stop btn small" type="button">✕ Fin de l'alerte</button>`;
  document.body.appendChild(al);
  al.querySelector(".al-stop")!.addEventListener("click", () => setAlert(false));
  bus.on("royal:alert", (on: boolean) => setAlert(on));
  void alertEnd;
  shatter();
  hologram();
}
