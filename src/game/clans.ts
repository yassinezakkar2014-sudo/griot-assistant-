// CLANS ET TERRITOIRES : crée ton clan (nom, couleur, emblème), tes amis le rejoignent, et vous
// capturez les 6 territoires du royaume en restant près de leur drapeau. Chaque territoire tenu
// donne un bonus de pièces (+10 % chacun) à tout le clan. Classement des clans en direct.
import * as THREE from "three";
import { G, bus } from "../core";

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

export interface Clan {
  name: string;
  color: string;
  emblem: string;
}
const EMBLEMS = ["🦁", "🐉", "🦅", "🐺", "🦂", "🐘", "⚡", "👑", "🌙", "🔥"];
const COLORS = ["#d8b25a", "#c0392b", "#1f5fd0", "#1f8a4a", "#8a3ab8", "#e8661a", "#111111", "#2ab0b0"];

const TERRITORIES: { id: string; name: string; x: number; z: number }[] = [
  { id: "jardins", name: "Jardins royaux", x: 60, z: -560 },
  { id: "ville", name: "Place de la ville", x: 1500, z: -120 },
  { id: "marina", name: "Marina royale", x: -1980, z: 470 },
  { id: "col", name: "Col royal", x: 40, z: 2200 },
  { id: "aeroport", name: "Aéroport Royal", x: 2100, z: -2180 },
  { id: "arene", name: "Arène royale", x: -1600, z: -1000 }
];

interface Owner {
  clan: string;
  color: string;
  emblem: string;
  at: number;
}

export class Clans {
  clan: Clan | null = store.get<Clan | null>("griot-clan", null);
  owners: Record<string, Owner> = store.get<Record<string, Owner>>("griot-territories", {});
  private flags: { id: string; name: string; pos: THREE.Vector3; cloth: THREE.Mesh; mat: THREE.MeshStandardMaterial; ring: THREE.Mesh; prog: number }[] = [];
  private panel!: HTMLElement;
  private board!: HTMLElement;
  private t = 0;
  private payT = 60;

  build() {
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.board = document.createElement("div");
    this.board.className = "clan-board";
    document.body.appendChild(this.board);
    this.panel.onclick = (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-c]");
      if (!el) return;
      const a = el.dataset.c!;
      if (a === "close") this.panel.hidden = true;
      else if (a === "create") {
        const name = this.panel.querySelector<HTMLInputElement>("[data-cn]")!.value.trim().slice(0, 18);
        if (!name) return;
        const color = this.panel.querySelector<HTMLSelectElement>("[data-cc]")!.value;
        const emblem = this.panel.querySelector<HTMLSelectElement>("[data-ce]")!.value;
        this.set({ name, color, emblem });
        this.open();
      } else if (a === "leave") (this.set(null), this.open());
      else if (a.startsWith("join:")) {
        const r = G.net?.peers.get(a.slice(5)) as any;
        const c = r?.state?.cl;
        if (c) (this.set({ name: c[0], color: c[1], emblem: c[2] }), this.open());
      }
    };
    // drapeaux des territoires
    for (const tr of TERRITORIES) {
      const y = G.physics.ground(tr.x, 3000, tr.z, 4000).y;
      const pos = V3(tr.x, y, tr.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd8dce4, metalness: 0.8 }));
      pole.position.copy(pos).add(V3(0, 6, 0));
      const mat = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide, roughness: 0.7 });
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(5, 3, 10, 4), mat);
      cloth.position.copy(pos).add(V3(2.6, 10.3, 0));
      const ring = new THREE.Mesh(new THREE.RingGeometry(9.4, 10, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(pos).add(V3(0, 0.15, 0));
      G.scene.add(pole, cloth, ring);
      this.flags.push({ id: tr.id, name: tr.name, pos, cloth, mat, ring, prog: 0 });
      G.world.markers.push({ id: "terr-" + tr.id, name: `Territoire : ${tr.name}`, pos: pos.clone(), icon: "🚩", visible: () => true });
    }
    this.paint();
    G.palace.updaters.push((dt) => this.update(dt));
  }

  set(c: Clan | null) {
    this.clan = c;
    store.set("griot-clan", c);
    bus.emit("toast", { text: c ? `${c.emblem} Tu fais partie du clan « ${c.name} » !` : "Tu as quitté ton clan." });
  }

  /** Bonus de pièces du clan : +10 % par territoire tenu. */
  bonus() {
    if (!this.clan) return 1;
    return 1 + 0.1 * Object.values(this.owners).filter((o) => o.clan === this.clan!.name).length;
  }

  netState() {
    return {
      ...(this.clan ? { cl: [this.clan.name, this.clan.color, this.clan.emblem] } : {}),
      tr: Object.fromEntries(Object.entries(this.owners).map(([k, o]) => [k, [o.clan, o.color, o.emblem, o.at] as [string, string, string, number]]))
    };
  }

  open() {
    const peers = [...(G.net?.peers ?? [])].filter(([, r]) => (r as any).state?.cl && (r as any).state.cl[0] !== this.clan?.name);
    this.panel.innerHTML = `<div class="gp-title">🚩 Clans et territoires</div>
      ${
        this.clan
          ? `<p>Ton clan : <b style="color:${this.clan.color}">${this.clan.emblem} ${this.clan.name}</b> · bonus de pièces ×${this.bonus().toFixed(1)}</p>`
          : `<div class="form"><label>Nom du clan <input data-cn maxlength="18" placeholder="Les Lions du Royaume"></label>
             <label>Couleur <select data-cc>${COLORS.map((c) => `<option value="${c}" style="background:${c}">${c}</option>`).join("")}</select></label>
             <label>Emblème <select data-ce>${EMBLEMS.map((e) => `<option>${e}</option>`).join("")}</select></label></div>
             <button class="gp-close" data-c="create">Créer le clan</button>`
      }
      ${peers.length ? `<p>Clans de tes amis :</p><div class="gp-grid">${peers.map(([id, r]) => `<button data-c="join:${id}">${(r as any).state.cl[2]} ${(r as any).state.cl[0]}<br><small>Rejoindre (${(r as any).state.n})</small></button>`).join("")}</div>` : `<p class="hint">Connecte-toi en multijoueur pour que tes amis rejoignent ton clan.</p>`}
      <p>Territoires : ${TERRITORIES.map((t) => {
        const o = this.owners[t.id];
        return `${o ? o.emblem : "⚪"} ${t.name}`;
      }).join(" · ")}</p>
      <p class="hint">Pour capturer un territoire, reste 10 secondes dans le cercle de son drapeau.</p>
      ${this.clan ? `<button class="gp-close" data-c="leave">Quitter le clan</button> ` : ""}<button class="gp-close" data-c="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  private paint() {
    for (const f of this.flags) {
      const o = this.owners[f.id];
      f.mat.color.set(o ? o.color : "#f4f4f4");
      (f.ring.material as THREE.MeshBasicMaterial).color.set(o ? o.color : "#ffffff");
    }
  }

  private update(dt: number) {
    this.t += dt;
    // fusion des territoires vus chez les amis (le plus récent gagne)
    let changed = false;
    for (const [, r] of G.net?.peers ?? []) {
      const tr = (r as any).state?.tr as Record<string, [string, string, string, number]> | undefined;
      if (!tr) continue;
      for (const [id, v] of Object.entries(tr)) {
        const cur = this.owners[id];
        if (Array.isArray(v) && (!cur || v[3] > cur.at)) {
          this.owners[id] = { clan: String(v[0]).slice(0, 18), color: String(v[1]), emblem: String(v[2]).slice(0, 4), at: Number(v[3]) };
          changed = true;
        }
      }
    }
    // capture
    const p = G.player.position;
    for (const f of this.flags) {
      f.cloth.rotation.y = Math.sin(this.t * 2 + f.pos.x) * 0.2;
      const pos = f.cloth.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(this.t * 4 + pos.getX(i) * 1.4) * 0.25 * ((pos.getX(i) + 2.5) / 5));
      pos.needsUpdate = true;
      const inside = !!this.clan && G.mode === "foot" && Math.hypot(p.x - f.pos.x, p.z - f.pos.z) < 10;
      const mine = this.owners[f.id]?.clan === this.clan?.name;
      if (inside && !mine) {
        f.prog += dt;
        if (Math.floor(f.prog) !== Math.floor(f.prog - dt)) bus.emit("toast", { text: `🚩 Capture de ${f.name} : ${Math.floor(f.prog)}/10` });
        if (f.prog >= 10) {
          this.owners[f.id] = { clan: this.clan!.name, color: this.clan!.color, emblem: this.clan!.emblem, at: Date.now() };
          f.prog = 0;
          changed = true;
          bus.emit("coins", 100);
          G.fireworks?.show(8);
          bus.emit("toast", { text: `${this.clan!.emblem} ${f.name} appartient maintenant au clan « ${this.clan!.name} » ! +100 pièces` });
        }
      } else f.prog = Math.max(0, f.prog - dt * 2);
    }
    if (changed) {
      store.set("griot-territories", this.owners);
      this.paint();
    }
    // revenu du clan toutes les 60 s
    this.payT -= dt;
    if (this.payT <= 0) {
      this.payT = 60;
      const n = this.clan ? Object.values(this.owners).filter((o) => o.clan === this.clan!.name).length : 0;
      if (n) bus.emit("coins", n * 20), bus.emit("toast", { text: `🚩 Revenus des territoires du clan : +${n * 20} pièces` });
    }
    // classement
    if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) {
      const count: Record<string, { n: number; e: string; c: string }> = {};
      for (const o of Object.values(this.owners)) (count[o.clan] ??= { n: 0, e: o.emblem, c: o.color }).n++;
      const rows = Object.entries(count).sort((a, b) => b[1].n - a[1].n).slice(0, 4);
      this.board.innerHTML = rows.length ? `<b>🚩 Territoires</b>${rows.map(([k, v]) => `<div><span style="color:${v.c}">${v.e} ${k.replace(/[<>&]/g, "")}</span><b>${v.n}</b></div>`).join("")}` : "";
      this.board.hidden = !rows.length || G.mode !== "foot";
    }
  }
}
