// MÉTIERS ET ARGENT : pièces d'or (💰) gagnées en travaillant, porte-monnaie, boutique.
// Métiers : Livreur (colis à livrer dans la ville), Pilote de ligne (chaque vol réussi),
// Garde royal (rondes de surveillance), Médecin (soigner les habitants qui appellent),
// Chef cuisinier (plats à servir au palais). Boutique : tenues, villa de plage, jet-pack, etc.
import * as THREE from "three";
import { G, bus } from "../core";
import { PRESETS } from "./humanoid";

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

export type JobId = "livreur" | "pilote" | "garde" | "medecin" | "chef";
interface JobDef {
  id: JobId;
  name: string;
  icon: string;
  pay: number;
  desc: string;
  spots?: [string, number, number][];
}
const ground = (x: number, z: number) => G.physics.ground(x, 3000, z, 4000).y;

export const JOBS: JobDef[] = [
  {
    id: "livreur",
    name: "Livreur",
    icon: "📦",
    pay: 40,
    desc: "Récupère un colis et livre-le à l'adresse indiquée (à pied, en voiture ou en super vitesse).",
    spots: [["Royal Mall", 1250, -680], ["Tour du marché", 1650, 300], ["Gare de la Ville", 850, 110], ["Aéroport Royal", 2050, -2215], ["Marina royale", -1980, 470], ["Jardins royaux", 0, -470], ["Nouvelle Métropole", 3200, -200], ["Zuria — marché", -2700, 300]]
  },
  { id: "pilote", name: "Pilote de ligne", icon: "✈️", pay: 250, desc: "Chaque vol que tu termines en avion de ligne ou en jet privé est payé." },
  {
    id: "garde",
    name: "Garde royal",
    icon: "🛡️",
    pay: 30,
    desc: "Fais la ronde : passe par chaque point de contrôle autour du palais.",
    spots: [["Portail sud", 0, -330], ["Portail ouest", -330, 0], ["Portail nord", 0, 340], ["Portail est", 330, 14], ["Jardins", 0, -470], ["Route impériale", 0, 700]]
  },
  {
    id: "medecin",
    name: "Médecin",
    icon: "🩺",
    pay: 60,
    desc: "Des habitants ont besoin d'aide : rejoins-les vite pour les soigner.",
    spots: [["Habitant en ville", 1500, -200], ["Promeneur des jardins", 120, -520], ["Touriste du Mall", 1300, -820], ["Pêcheur de la marina", -2000, 470], ["Voyageur de la gare", 800, 60], ["Joggeur de la route impériale", 20, 1200]]
  },
  { id: "chef", name: "Chef cuisinier", icon: "👨‍🍳", pay: 45, desc: "Prépare les plats au bon moment (mini-jeu de cuisson) pour le banquet royal." }
];

interface ShopItem {
  id: string;
  name: string;
  icon: string;
  price: number;
  buy: () => void;
}

export class Economy {
  coins = store.get<number>("griot-coins", 100);
  owned = store.get<string[]>("griot-owned", []);
  job: JobDef | null = null;
  private task: { name: string; pos: THREE.Vector3; t: number; pickup?: boolean } | null = null;
  private beacon!: THREE.Mesh;
  private wallet!: HTMLElement;
  private panel!: HTMLElement;
  private cook: { t: number; target: number } | null = null;
  private jetpack = false;
  private villa: THREE.Group | null = null;
  private done = 0;

  build() {
    this.wallet = document.createElement("div");
    this.wallet.className = "wallet";
    this.wallet.onclick = () => this.jobsPanel();
    document.body.appendChild(this.wallet);
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel eco-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-e]");
      if (!el) return;
      const a = el.dataset.e!;
      if (a === "close") this.panel.hidden = true;
      else if (a === "shop") this.shopPanel();
      else if (a === "jobs") this.jobsPanel();
      else if (a === "quit") (this.quit(), this.jobsPanel());
      else if (a.startsWith("job:")) ((this.panel.hidden = true), bus.emit("toast", { text: this.start(a.slice(4) as JobId) }));
      else if (a.startsWith("buy:")) (bus.emit("toast", { text: this.buy(a.slice(4)) }), this.shopPanel());
      else if (a === "cook") this.cookTap();
    };
    this.beacon = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23b, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.beacon.visible = false;
    G.scene.add(this.beacon);
    // bureau des métiers (place de la ville) + boutique au Royal Mall
    const office = V3(1180, 0, -600);
    office.y = ground(office.x, office.z);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x1f3a8a, metalness: 0.3 }));
    desk.position.copy(office).add(V3(0, 0.55, 0));
    G.scene.add(desk);
    G.interact.add({ id: "eco-office", pos: office.clone().add(V3(0, 1, 1.4)), radius: 3, enabled: () => G.mode === "foot", label: () => "💼 Bureau des métiers", action: () => this.jobsPanel() });
    G.world.markers.push({ id: "eco-office", name: "Bureau des métiers", pos: office.clone(), icon: "💼", visible: () => true });
    if (this.owned.includes("villa")) this.buildVilla();
    if (this.owned.includes("jetpack")) this.jetpack = true;
    bus.on("flight:arrived", () => this.job?.id === "pilote" && this.pay(this.job.pay, "vol réussi"));
    bus.on("coins", (n: number) => this.add(n));
    G.palace.updaters.push((dt) => this.update(dt));
    this.render();
  }

  add(n: number, why = "") {
    this.coins = Math.max(0, Math.round(this.coins + n));
    store.set("griot-coins", this.coins);
    this.render();
    if (n > 0 && why) bus.emit("toast", { text: `💰 +${n} pièces (${why})` });
  }
  /** dépenser des pièces : faux (et message) si le joueur n'en a pas assez */
  spend(n: number, what = "") {
    if (this.coins < n) {
      bus.emit("toast", { text: `💰 Il te faut ${n} pièces${what ? ` pour ${what}` : ""} (tu en as ${this.coins}). Travaille avec un métier pour en gagner !`, kind: "warn" });
      return false;
    }
    this.add(-n);
    return true;
  }
  private pay(n: number, why: string) {
    const bonus = G.clans?.bonus() ?? 1;
    this.add(Math.round(n * bonus), why + (bonus > 1 ? " · bonus de clan" : ""));
    G.audio.tone(1175, 0.12, "sine", 0.07, 1568);
  }
  private render() {
    this.wallet.innerHTML = `💰 <b>${this.coins}</b>${this.job ? ` · ${this.job.icon} ${this.job.name}` : ""}`;
  }

  // ---------------------------------------------------------------- métiers
  start(id: JobId) {
    const j = JOBS.find((x) => x.id === id);
    if (!j) return "Métier inconnu.";
    this.job = j;
    this.done = 0;
    this.render();
    if (id === "chef") this.nextCook();
    else this.next();
    return `${j.icon} Tu es maintenant ${j.name} ! ${j.desc}`;
  }

  quit() {
    this.job = null;
    this.task = null;
    this.cook = null;
    this.beacon.visible = false;
    this.render();
  }

  private next(deliver = false) {
    const j = this.job;
    if (!j?.spots) {
      this.task = null;
      this.beacon.visible = false;
      return;
    }
    const pick = () => j.spots![Math.floor(Math.random() * j.spots!.length)];
    let s = pick();
    for (let i = 0; i < 5 && this.task && s[0] === this.task.name; i++) s = pick();
    const pos = V3(s[1], ground(s[1], s[2]), s[2]);
    if (j.id === "livreur" && !deliver) {
      // d'abord récupérer le colis au dépôt le plus proche, puis livrer
      this.task = { name: s[0], pos, t: 0, pickup: true };
      bus.emit("toast", { text: `📦 Colis à récupérer : ${s[0]} (suis la colonne dorée).` });
    } else {
      this.task = { name: s[0], pos, t: 0 };
      bus.emit("toast", { text: j.id === "livreur" ? `📦 Livre le colis à : ${s[0]}` : j.id === "garde" ? `🛡️ Point de contrôle : ${s[0]}` : `🩺 Urgence : ${s[0]} a besoin d'aide !` });
    }
    this.beacon.position.copy(pos).add(V3(0, 30, 0));
    this.beacon.visible = true;
  }

  // mini-jeu du chef : appuyer au bon moment quand la jauge est dans la zone verte
  private nextCook() {
    this.cook = { t: 0, target: 0.55 + Math.random() * 0.3 };
    this.panel.innerHTML = `<div class="gp-title">👨‍🍳 Cuisine du palais</div><p>Appuie sur « Servir » quand la cuisson est dans la zone verte.</p><div class="cook-bar"><i class="cook-zone"></i><i class="cook-cursor"></i></div><button class="gp-close" data-e="cook">🍽 Servir</button> <button class="gp-close" data-e="quit">Arrêter</button>`;
    this.panel.hidden = false;
    G.input.unlock();
    const z = this.panel.querySelector<HTMLElement>(".cook-zone")!;
    z.style.left = `${(this.cook.target - 0.08) * 100}%`;
  }
  private cookTap() {
    if (!this.cook) return;
    const v = this.cookValue();
    const ok = Math.abs(v - this.cook.target) < 0.08;
    const dishes = ["thiéboudienne", "yassa au poulet", "couscous royal", "mafé", "tajine aux pruneaux", "pastilla", "attiéké poisson braisé"];
    if (ok) this.pay(this.job!.pay, `${dishes[Math.floor(Math.random() * dishes.length)]} parfait`);
    else bus.emit("toast", { text: v < this.cook.target ? "🥩 Pas assez cuit… réessaie !" : "🔥 Trop cuit… réessaie !" });
    this.nextCook();
  }
  private cookValue() {
    const t = this.cook!.t;
    return (Math.sin(t * 1.8 - Math.PI / 2) + 1) / 2;
  }

  // ---------------------------------------------------------------- boutique
  private items(): ShopItem[] {
    const outfit = (name: string, price: number) => ({
      id: "look:" + name,
      name: `Tenue « ${name} »`,
      icon: "👕",
      price,
      buy: () => {
        const p = PRESETS.find((x) => x.name === name);
        if (p) G.player.setLook({ ...p.look });
      }
    });
    return [
      { id: "jetpack", name: "Jet-pack (Espace en l'air = voler)", icon: "🎒", price: 600, buy: () => (this.jetpack = true) },
      { id: "villa", name: "Villa de plage privée", icon: "🏖", price: 1500, buy: () => this.buildVilla() },
      { id: "fireworks", name: "Grand feu d'artifice", icon: "🎆", price: 80, buy: () => G.fireworks?.show(40) },
      { id: "golden", name: "Avatar doré (tenue en or)", icon: "✨", price: 900, buy: () => G.player.setLook({ ...G.player.body.look, topColor: 0xd8b25a, pants: 0x7a5a1a, shoes: 0xd8b25a, acc: [...new Set([...(G.player.body.look.acc ?? []), "couronne", "collier"])] }) },
      outfit("Le Roi", 300),
      outfit("La Reine", 300),
      outfit("Prince sportif", 150),
      outfit("Afro groove", 150),
      outfit("Garde royal", 200)
    ];
  }

  buy(id: string) {
    const it = this.items().find((x) => x.id === id);
    if (!it) return "Article introuvable.";
    const once = id === "jetpack" || id === "villa";
    if (once && this.owned.includes(id)) return "Tu l'as déjà !";
    if (this.coins < it.price) return `Pas assez de pièces : il faut ${it.price} 💰 (tu as ${this.coins}). Travaille pour en gagner !`;
    this.add(-it.price);
    if (once) {
      this.owned.push(id);
      store.set("griot-owned", this.owned);
    }
    it.buy();
    G.audio.tone(880, 0.2, "sine", 0.07, 1320);
    return `${it.icon} Acheté : ${it.name} !${id === "villa" ? " Dis « emmène-moi à ma villa »." : ""}`;
  }

  jobsPanel() {
    this.panel.innerHTML = `<div class="gp-title">💼 Métiers — tu as ${this.coins} 💰</div><div class="gp-grid">${JOBS.map(
      (j) => `<button data-e="job:${j.id}">${j.icon} ${j.name}<br><small>${j.pay} 💰 · ${j.desc}</small></button>`
    ).join("")}</div>${this.job ? `<button class="gp-close" data-e="quit">Quitter le métier (${this.job.name})</button> ` : ""}<button class="gp-close" data-e="shop">🛍 Boutique</button> <button class="gp-close" data-e="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  shopPanel() {
    this.panel.innerHTML = `<div class="gp-title">🛍 Boutique royale — ${this.coins} 💰</div><div class="gp-grid">${this.items()
      .map((i) => {
        const has = (i.id === "jetpack" || i.id === "villa") && this.owned.includes(i.id);
        return `<button data-e="buy:${i.id}" ${has || this.coins < i.price ? 'class="dim"' : ""}>${i.icon} ${i.name}<br><small>${has ? "✔ possédé" : i.price + " 💰"}</small></button>`;
      })
      .join("")}</div><button class="gp-close" data-e="jobs">💼 Métiers</button> <button class="gp-close" data-e="close">Fermer</button>`;
    this.panel.hidden = false;
    G.input.unlock();
  }

  villaPos = V3(-760, 0, -560);
  private buildVilla() {
    if (this.villa) return;
    const g = new THREE.Group();
    const p = this.villaPos;
    p.y = ground(p.x, p.z);
    const white = new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.5 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.4, metalness: 0.3, roughness: 0.05 });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, solid = true) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(p.x + x, p.y + y + h / 2, p.z + z);
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      if (solid) G.physics.addBox({ x: p.x + x - w / 2, y: p.y + y, z: p.z + z - d / 2 }, { x: p.x + x + w / 2, y: p.y + y + h, z: p.z + z + d / 2 }, "villa");
    };
    box(18, 0.5, 14, wood, 0, 0, 0);
    box(0.4, 4, 14, white, -9, 0.5, 0);
    box(18, 4, 0.4, white, 0, 0.5, -7);
    box(0.4, 4, 5, white, 9, 0.5, -4.5);
    box(18, 0.4, 14, white, 0, 4.5, 0, false);
    box(0.1, 3.6, 8, glass, 9, 0.6, 3, false);
    const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 5), new THREE.MeshStandardMaterial({ color: 0x2ab0e8, emissive: 0x0a4a6a, emissiveIntensity: 0.4, roughness: 0.05 }));
    pool.position.set(p.x + 4, p.y + 0.4, p.z + 11);
    g.add(pool);
    G.scene.add(g);
    this.villa = g;
    G.world.markers.push({ id: "villa", name: "Ma villa de plage", pos: p.clone(), icon: "🏖", visible: () => true });
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    if (this.cook) {
      this.cook.t += dt;
      const c = this.panel.querySelector<HTMLElement>(".cook-cursor");
      if (c) c.style.left = `${this.cookValue() * 100}%`;
      if (this.panel.hidden) this.cook = null;
    }
    // jet-pack : Espace maintenu en l'air
    if (this.jetpack && G.mode === "foot" && !G.player.onGround && G.input.down("Space", "TouchJump") && G.player.velocity.y < 7) {
      G.player.velocity.y += 32 * dt;
      if (Math.random() < dt * 8) G.audio.tone(80 + Math.random() * 40, 0.05, "sawtooth", 0.02);
    }
    const t = this.task;
    if (!t) return;
    t.t += dt;
    this.beacon.rotation.y += dt;
    const p = G.mode === "car" && G.cars.active ? G.cars.active.pos : G.player.position;
    if (Math.hypot(p.x - t.pos.x, p.z - t.pos.z) < (G.mode === "car" ? 9 : 5)) {
      if (t.pickup) {
        bus.emit("toast", { text: "📦 Colis récupéré !" });
        this.next(true);
        return;
      }
      const fast = t.t < 60 ? " · livraison express" : "";
      this.pay(this.job!.pay + (t.t < 60 ? 15 : 0), `${this.job!.name}${fast}`);
      this.done++;
      this.task = null;
      setTimeout(() => this.job && this.next(), 800);
    }
  }
}
