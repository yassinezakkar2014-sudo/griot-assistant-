// MODE PHOTO : l'interface disparaît, caméra libre autour de toi (souris / doigt pour tourner, molette
// ou boutons pour zoomer), selfie, 7 filtres, poses (emotes), cadre royal, et une galerie qui garde
// tes 24 plus belles photos sur l'appareil (téléchargeables).
import * as THREE from "three";
import { G, bus } from "../core";

const FILTERS: [string, string, string][] = [
  ["none", "Naturel", "none"],
  ["bw", "Noir & blanc", "grayscale(1) contrast(1.1)"],
  ["sepia", "Sépia", "sepia(0.85) contrast(1.05)"],
  ["vintage", "Vintage", "sepia(0.35) saturate(1.3) contrast(0.9) brightness(1.05) hue-rotate(-10deg)"],
  ["neon", "Néon", "saturate(2) contrast(1.25) hue-rotate(15deg)"],
  ["dream", "Rêve", "brightness(1.12) saturate(1.25) blur(0.6px)"],
  ["gold", "Or royal", "sepia(0.4) saturate(1.6) hue-rotate(-15deg) brightness(1.05)"]
];
const POSES: [string, string][] = [
  ["wave", "👋"],
  ["dance", "💃"],
  ["victory", "🙌"],
  ["bow", "🙇"],
  ["flex", "💪"],
  ["salute", "🫡"],
  ["laugh", "😂"]
];

export class PhotoMode {
  on = false;
  private ui!: HTMLDivElement;
  private frameEl!: HTMLDivElement;
  private gallery!: HTMLDivElement;
  private filter = 0;
  private frame = false;
  private selfie = false;
  private yaw = 0;
  private pitch = 0.15;
  private dist = 4.5;
  private drag: { x: number; y: number } | null = null;
  private prevMode: string = "foot";
  private photos: string[] = [];

  build() {
    try {
      this.photos = JSON.parse(localStorage.getItem("griot-photos") || "[]");
    } catch {}
    this.ui = document.createElement("div");
    this.ui.className = "photo-ui";
    this.ui.hidden = true;
    document.body.appendChild(this.ui);
    this.frameEl = document.createElement("div");
    this.frameEl.className = "photo-frame";
    this.frameEl.hidden = true;
    this.frameEl.innerHTML = `<span>♛ Royaume AISAM ♛</span>`;
    document.body.appendChild(this.frameEl);
    this.gallery = document.createElement("div");
    this.gallery.className = "garage-panel photo-gallery";
    this.gallery.hidden = true;
    document.body.appendChild(this.gallery);
    this.ui.onclick = (e) => this.click(e);
    this.gallery.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-g]");
      if (!b) return;
      const [act, i] = b.dataset.g!.split(":");
      if (act === "close") this.gallery.hidden = true;
      if (act === "del") this.photos.splice(+i, 1), this.savePhotos(), this.openGallery();
    };
    const canvas = G.renderer.domElement;
    canvas.addEventListener("pointerdown", (e) => this.on && (this.drag = { x: e.clientX, y: e.clientY }));
    addEventListener("pointerup", () => (this.drag = null));
    addEventListener("pointermove", (e) => {
      if (!this.on || !this.drag) return;
      this.yaw -= (e.clientX - this.drag.x) * 0.008;
      this.pitch = THREE.MathUtils.clamp(this.pitch + (e.clientY - this.drag.y) * 0.006, -0.6, 1.3);
      this.drag = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener("wheel", (e) => this.on && (this.dist = THREE.MathUtils.clamp(this.dist + Math.sign(e.deltaY) * 0.5, 1.2, 25)), { passive: true });
    addEventListener("keydown", (e) => {
      if (!this.on) return;
      if (e.code === "Escape") this.toggle(false);
      if (e.code === "Space" || e.code === "Enter") e.preventDefault(), this.snap();
    });
    G.palace.updaters.push(() => this.update());
  }

  toggle(on = !this.on) {
    if (on === this.on) return;
    if (on && G.mode !== "foot") return bus.emit("toast", { text: "📸 Le mode photo se lance à pied.", kind: "warn" });
    this.on = on;
    document.body.classList.toggle("photo-mode", on);
    this.ui.hidden = !on;
    this.frameEl.hidden = !(on && this.frame);
    if (on) {
      this.prevMode = G.mode;
      this.yaw = G.player.yaw + Math.PI;
      this.pitch = 0.15;
      this.dist = 4.5;
      G.input.unlock();
      G.mode = "cinematic" as any;
      this.render();
    } else {
      G.mode = this.prevMode as any;
      G.renderer.domElement.style.filter = "";
      bus.emit("mode");
    }
  }

  private render() {
    this.ui.innerHTML =
      `<div class="pu-row"><b>📸 Mode photo</b><button data-a="gallery">🖼 Galerie (${this.photos.length})</button><button data-a="exit">✖ Quitter</button></div>` +
      `<div class="pu-row">${FILTERS.map((f, i) => `<button data-f="${i}" class="${this.filter === i ? "on" : ""}">${f[1]}</button>`).join("")}</div>` +
      `<div class="pu-row">${POSES.map(([id, e]) => `<button data-p="${id}">${e}</button>`).join("")}<button data-a="selfie" class="${this.selfie ? "on" : ""}">🤳 Selfie</button><button data-a="frame" class="${this.frame ? "on" : ""}">🖼 Cadre royal</button><button data-a="in">➕</button><button data-a="out">➖</button></div>` +
      `<button class="pu-snap" data-a="snap">📷</button><small>Glisse pour tourner autour · molette / ➕➖ pour zoomer · Espace : photo</small>`;
  }

  private click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    const d = b.dataset;
    if (d.f) (this.filter = +d.f), (G.renderer.domElement.style.filter = FILTERS[this.filter][2] === "none" ? "" : FILTERS[this.filter][2]);
    if (d.p) G.emotes?.play(d.p);
    if (d.a === "exit") return this.toggle(false);
    if (d.a === "gallery") this.openGallery();
    if (d.a === "selfie") (this.selfie = !this.selfie), (this.dist = this.selfie ? 1.4 : 4.5), (this.yaw = G.player.yaw + Math.PI * (this.selfie ? 0 : 1)), (this.pitch = this.selfie ? 0.05 : 0.15);
    if (d.a === "frame") (this.frame = !this.frame), (this.frameEl.hidden = !this.frame);
    if (d.a === "in") this.dist = Math.max(1.2, this.dist - 0.8);
    if (d.a === "out") this.dist = Math.min(25, this.dist + 0.8);
    if (d.a === "snap") return this.snap();
    this.render();
  }

  snap() {
    // rendu immédiat puis copie du canevas (avant que le navigateur ne l'efface)
    G.env.render();
    const src = G.renderer.domElement;
    const w = 960,
      h = Math.round((960 * src.height) / src.width);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    const f = FILTERS[this.filter][2];
    if (f !== "none" && "filter" in ctx) ctx.filter = f;
    ctx.drawImage(src, 0, 0, w, h);
    ctx.filter = "none";
    if (this.frame) {
      ctx.strokeStyle = "#d8b25a";
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, w - 18, h - 18);
      ctx.strokeStyle = "#fff3c8";
      ctx.lineWidth = 3;
      ctx.strokeRect(26, 26, w - 52, h - 52);
      ctx.fillStyle = "rgba(10,14,30,.7)";
      ctx.fillRect(w / 2 - 170, h - 70, 340, 44);
      ctx.fillStyle = "#ffd27a";
      ctx.font = "bold 26px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("♛ Royaume AISAM ♛", w / 2, h - 39);
    }
    const url = c.toDataURL("image/jpeg", 0.78);
    this.photos.unshift(url);
    this.photos = this.photos.slice(0, 24);
    this.savePhotos();
    G.audio.tone(1800, 0.05, "square", 0.05, 900);
    const flash = document.querySelector<HTMLElement>(".camera-flash");
    if (flash) (flash.style.opacity = "0.8"), setTimeout(() => (flash.style.opacity = "0"), 120);
    bus.emit("toast", { text: "📸 Photo enregistrée dans ta galerie !" });
    this.render();
  }

  private savePhotos() {
    for (;;) {
      try {
        localStorage.setItem("griot-photos", JSON.stringify(this.photos));
        return;
      } catch {
        if (!this.photos.length) return;
        this.photos.pop(); // mémoire pleine : on retire la plus ancienne
      }
    }
  }

  openGallery() {
    this.gallery.innerHTML =
      `<div class="gp-title">🖼 Ma galerie (${this.photos.length}/24)</div>` +
      (this.photos.length
        ? `<div class="pg-grid">${this.photos.map((p, i) => `<figure><img src="${p}" alt="Photo ${i + 1}"><figcaption><a href="${p}" download="aisam-photo-${i + 1}.jpg">⬇️ Télécharger</a> <button data-g="del:${i}">🗑</button></figcaption></figure>`).join("")}</div>`
        : `<p>Aucune photo pour l'instant : ouvre le mode photo et appuie sur 📷.</p>`) +
      `<button class="gp-close" data-g="close">Fermer</button>`;
    this.gallery.hidden = false;
  }

  private update() {
    if (!this.on) return;
    const pl = G.player;
    const target = pl.position.clone().add(new THREE.Vector3(0, this.selfie ? 1.6 : 1.2, 0));
    const dir = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    G.camera.position.copy(target).addScaledVector(dir, this.dist);
    G.camera.lookAt(target);
    pl.body.root.visible = true;
    pl.body.root.position.copy(pl.position);
    pl.body.animate(1 / 60, 0, false, false);
  }
}
