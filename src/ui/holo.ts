// TABLEAU DE BORD HOLOGRAPHIQUE de l'écran d'accueil GRIOT : jauges circulaires, barres, courbes,
// camembert et spectre, dessinés en traits cyan fins sur fond noir. Animé seulement quand il est visible.

/** couleur du thème courant (« r, g, b »), lue dans la variable CSS --holo-rgb */
let CY = "150, 225, 255";
const col = (a: number) => `rgba(${CY}, ${a})`;
export function themeRGB() {
  return CY;
}
function readTheme() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--holo-rgb").trim();
  if (v) CY = v;
}

type Widget = { c: HTMLCanvasElement; kind: string; seed: number };

/** petites broches tout autour de la puce de l'emblème */
function chipPins() {
  const g = document.querySelector<SVGGElement>(".ai-chip .pins");
  if (!g) return;
  const NS = "http://www.w3.org/2000/svg";
  for (let i = 0; i < 7; i++) {
    const o = 40 + i * 6.7;
    for (const [x1, y1, x2, y2] of [
      [o, 36, o, 29],
      [o, 84, o, 91],
      [36, o, 29, o],
      [84, o, 91, o]
    ]) {
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", String(x1));
      l.setAttribute("y1", String(y1));
      l.setAttribute("x2", String(x2));
      l.setAttribute("y2", String(y2));
      g.appendChild(l);
    }
  }
}

const noise = (s: number, t: number) => 0.5 + 0.25 * Math.sin(s * 1.7 + t * 0.9) + 0.15 * Math.sin(s * 4.3 - t * 1.6) + 0.1 * Math.sin(s * 9.1 + t * 2.3);

function draw(w: Widget, t: number) {
  const c = w.c;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = c.clientWidth,
    H = c.clientHeight;
  if (!W || !H) return;
  if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
  }
  const x = c.getContext("2d")!;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);
  x.lineWidth = 1;
  // grille légère
  x.strokeStyle = col(0.07);
  for (let gy = H; gy > 0; gy -= H / 4) {
    x.beginPath();
    x.moveTo(0, gy - 0.5);
    x.lineTo(W, gy - 0.5);
    x.stroke();
  }
  switch (w.kind) {
    case "bars":
    case "spectrum": {
      const n = w.kind === "bars" ? 26 : Math.max(30, Math.floor(W / 7));
      const bw = W / n;
      for (let i = 0; i < n; i++) {
        const v = Math.max(0.05, Math.min(1, noise(i * 0.7 + w.seed, t * (w.kind === "bars" ? 2.2 : 1.4))));
        const h = v * (H - 4);
        const g = x.createLinearGradient(0, H, 0, H - h);
        g.addColorStop(0, col(0.15));
        g.addColorStop(1, col(0.75));
        x.fillStyle = g;
        x.fillRect(i * bw + bw * 0.2, H - h, bw * 0.6, h);
      }
      if (w.kind === "bars") {
        // courbe superposée
        x.strokeStyle = col(0.9);
        x.beginPath();
        for (let i = 0; i <= 40; i++) {
          const px = (i / 40) * W,
            py = H * (0.35 + 0.2 * Math.sin(i * 0.5 + t * 1.3 + w.seed));
          i ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.stroke();
      }
      break;
    }
    case "area": {
      for (const [k, a] of [
        [0, 0.18],
        [1, 0.32]
      ]) {
        x.beginPath();
        x.moveTo(0, H);
        for (let i = 0; i <= 48; i++) {
          const px = (i / 48) * W;
          const v = noise(i * 0.35 + k * 3 + w.seed, t * 0.8 + k);
          x.lineTo(px, H - v * H * (0.85 - k * 0.15));
        }
        x.lineTo(W, H);
        x.closePath();
        x.fillStyle = col(a);
        x.fill();
        x.strokeStyle = col(0.85);
        x.stroke();
      }
      break;
    }
    case "rings": {
      const n = 4;
      const r = Math.max(6, Math.min(H / 2 - 10, W / (n * 2) - 6));
      const labels = ["IA", "VOIX", "RÉSEAU", "ÉNERGIE"];
      for (let i = 0; i < n; i++) {
        const cx = (W / n) * (i + 0.5),
          cy = H / 2 - 4;
        const v = 0.55 + 0.4 * Math.sin(t * 0.6 + i * 1.9 + w.seed);
        x.strokeStyle = col(0.15);
        x.lineWidth = 4;
        x.beginPath();
        x.arc(cx, cy, r, 0, Math.PI * 2);
        x.stroke();
        x.strokeStyle = col(0.95);
        x.beginPath();
        x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + v * Math.PI * 2);
        x.stroke();
        x.lineWidth = 1;
        x.strokeStyle = col(0.35);
        x.beginPath();
        x.arc(cx, cy, Math.max(2, r - 7), t + i, t + i + 1.2);
        x.stroke();
        x.fillStyle = col(0.95);
        x.font = `600 ${Math.max(9, r * 0.42)}px "JetBrains Mono", monospace`;
        x.textAlign = "center";
        x.textBaseline = "middle";
        x.fillText(String(Math.round(v * 100)), cx, cy);
        x.fillStyle = col(0.55);
        x.font = `500 8px "JetBrains Mono", monospace`;
        x.fillText(labels[i], cx, cy + r + 9);
      }
      break;
    }
    case "pie": {
      const cx = Math.min(W * 0.3, H / 2 + 6),
        cy = H / 2,
        r = Math.max(4, Math.min(H / 2 - 4, W * 0.28));
      const parts = [0.38 + 0.05 * Math.sin(t * 0.5), 0.27, 0.2, 0.15 - 0.05 * Math.sin(t * 0.5)];
      const names = ["Or", "Savoir", "Énergie", "Royaume"];
      let a0 = -Math.PI / 2 + t * 0.1;
      parts.forEach((p, i) => {
        x.beginPath();
        x.moveTo(cx, cy);
        x.arc(cx, cy, r, a0, a0 + p * Math.PI * 2);
        x.closePath();
        x.fillStyle = col(0.2 + i * 0.18);
        x.fill();
        x.strokeStyle = "rgba(2,6,10,0.9)";
        x.stroke();
        a0 += p * Math.PI * 2;
        const ly = 8 + i * Math.max(12, (H - 16) / 4);
        x.fillStyle = col(0.2 + i * 0.18);
        x.fillRect(cx + r + 14, ly - 3, 8, 6);
        x.fillStyle = col(0.75);
        x.font = `500 9px "JetBrains Mono", monospace`;
        x.textAlign = "left";
        x.textBaseline = "middle";
        x.fillText(`${names[i]} ${Math.round(p * 100)}%`, cx + r + 27, ly);
      });
      break;
    }
    case "list": {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const y = 6 + i * ((H - 8) / n);
        const v = 0.3 + 0.6 * Math.abs(Math.sin(t * 0.4 + i * 1.3 + w.seed));
        x.fillStyle = col(0.12);
        x.fillRect(0, y, W, 5);
        x.fillStyle = col(0.8);
        x.fillRect(0, y, W * v, 5);
      }
      break;
    }
  }
}

export function initHolo() {
  chipPins();
  const root = document.getElementById("holo");
  if (!root) return;
  const widgets: Widget[] = [...root.querySelectorAll<HTMLCanvasElement>("canvas[data-w]")].map((c, i) => ({ c, kind: c.dataset.w!, seed: i * 2.7 }));
  const loader = document.getElementById("loader")!;
  let last = 0;
  readTheme();
  setInterval(readTheme, 1000);
  const loop = (ms: number) => {
    requestAnimationFrame(loop);
    // ~30 i/s, et seulement si l'accueil est visible (pas pendant le jeu)
    if (ms - last < 33) return;
    last = ms;
    if (loader.classList.contains("gone") || document.body.classList.contains("aisam") || document.hidden || root.offsetParent === null) return;
    const t = ms / 1000;
    for (const w of widgets) draw(w, t);
  };
  requestAnimationFrame(loop);
}
