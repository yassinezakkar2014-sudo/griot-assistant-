// GARDE-ROBE & DÉFILÉ DE MODE : des centaines de combinaisons (24 tenues prêtes, 10 coiffures, 7 hauts,
// 24 couleurs pour chaque pièce, 16 accessoires), 6 emplacements « Mes tenues », et le Podium royal :
// on défile, le jury note la tenue (et les joueurs connectés voient le défilé).
import * as THREE from "three";
import { G, bus } from "../core";
import { DEFAULT_LOOK, Humanoid, type Look, type Hair, type Top } from "./humanoid";
import { findFree, imperialCands } from "./spots";
import { DOMAIN_SLOTS } from "../world/imperialdomain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HAIRS: [Hair, string][] = [
  ["degrade", "Dégradé"], ["court", "Court"], ["rase", "Rasé"], ["afro", "Afro"], ["boucle", "Bouclé"],
  ["tresses", "Tresses"], ["locks", "Locks"], ["long", "Longs"], ["chignon", "Chignon"], ["queue", "Queue-de-cheval"]
];
const TOPS: [Top, string][] = [
  ["tshirt", "T-shirt"], ["sweat", "Sweat"], ["veste", "Veste"], ["costume", "Costume"], ["robe", "Robe"], ["boubou", "Boubou"], ["maillot", "Maillot"]
];
const ACC: [string, string][] = [
  ["couronne", "👑 Couronne"], ["tiare", "💎 Tiare"], ["lunettes", "🕶 Lunettes"], ["casquette", "🧢 Casquette"], ["chapeau", "🎩 Haut-de-forme"],
  ["casque", "🎧 Casque audio"], ["bandeau", "🎀 Bandeau"], ["bonnet", "🎅 Bonnet"], ["noeud", "🎀 Nœud papillon"], ["foulard", "🧣 Foulard"],
  ["collier", "📿 Collier d'or"], ["boucles", "✨ Boucles d'oreilles"], ["montre", "⌚ Montre"], ["barbe", "🧔 Barbe"], ["citrouille", "🎃 Broche citrouille"]
];
const COLORS = [
  0xffffff, 0xd8d8d8, 0x6a6a72, 0x15151a, 0x8a1f2a, 0xe8304a, 0xff7a1a, 0xffc83a, 0xd8b25a, 0x6a4a2a, 0x3a8a3a, 0x7ad87a,
  0x1a6a5a, 0x4fd2ff, 0x1e4fd8, 0x1a2236, 0x6a3ad8, 0xc87aff, 0xff8ac8, 0xf2e2c8, 0x2a1a12, 0x9ab0c8, 0x00a88a, 0xb8204a
];
type Preset = { name: string; icon: string; l: Partial<Look> };
const PRESETS: Preset[] = [
  { name: "Prince impérial", icon: "👑", l: { top: "costume", topColor: 0x15151a, pants: 0x15151a, shoes: 0x0b0b0f, acc: ["couronne", "noeud", "montre"] } },
  { name: "Princesse du bal", icon: "👸", l: { top: "robe", topColor: 0xff8ac8, pants: 0xf2e2c8, shoes: 0xd8b25a, hair: "chignon", acc: ["tiare", "boucles", "collier"] } },
  { name: "Boubou royal", icon: "🟨", l: { top: "boubou", topColor: 0xffc83a, pants: 0xffc83a, shoes: 0x6a4a2a, acc: ["collier"] } },
  { name: "Streetwear", icon: "🧢", l: { top: "sweat", topColor: 0x15151a, pants: 0x6a6a72, shoes: 0xffffff, acc: ["casquette", "casque"] } },
  { name: "Sport", icon: "⚽", l: { top: "maillot", topColor: 0x1e4fd8, pants: 0xffffff, shoes: 0xe8304a, acc: ["bandeau"] } },
  { name: "Gala noir & or", icon: "✨", l: { top: "costume", topColor: 0x15151a, pants: 0x15151a, shoes: 0xd8b25a, acc: ["chapeau", "noeud", "montre"] } },
  { name: "Explorateur du désert", icon: "🔺", l: { top: "veste", topColor: 0xf2e2c8, pants: 0x6a4a2a, shoes: 0x6a4a2a, acc: ["lunettes", "foulard"] } },
  { name: "Hiver douillet", icon: "❄️", l: { top: "sweat", topColor: 0x9ab0c8, pants: 0x1a2236, shoes: 0x2a1a12, acc: ["bonnet", "foulard"] } },
  { name: "Mariage royal", icon: "💍", l: { top: "costume", topColor: 0xffffff, pants: 0xffffff, shoes: 0xd8d8d8, acc: ["noeud", "collier"] } },
  { name: "Robe émeraude", icon: "💚", l: { top: "robe", topColor: 0x1a6a5a, pants: 0x1a6a5a, shoes: 0xd8b25a, hair: "long", acc: ["boucles", "collier"] } },
  { name: "DJ néon", icon: "🎧", l: { top: "tshirt", topColor: 0x6a3ad8, pants: 0x15151a, shoes: 0x4fd2ff, acc: ["casque", "lunettes"] } },
  { name: "Chevalier dragon", icon: "🐉", l: { top: "veste", topColor: 0x8a1f2a, pants: 0x2a1a12, shoes: 0x2a1a12, acc: ["foulard", "montre"] } },
  { name: "Été à Santorin", icon: "🏖", l: { top: "tshirt", topColor: 0xffffff, pants: 0x4fd2ff, shoes: 0xf2e2c8, acc: ["lunettes", "chapeau"] } },
  { name: "Ninja des sables", icon: "🥷", l: { top: "sweat", topColor: 0x2a1a12, pants: 0x2a1a12, shoes: 0x15151a, acc: ["bandeau", "foulard"] } },
  { name: "Reine des neiges", icon: "🧊", l: { top: "robe", topColor: 0x9ab0c8, pants: 0xffffff, shoes: 0xffffff, hair: "tresses", acc: ["tiare", "boucles"] } },
  { name: "Père Noël", icon: "🎅", l: { top: "veste", topColor: 0xc81a2a, pants: 0xc81a2a, shoes: 0x15151a, acc: ["bonnet", "barbe"] } },
  { name: "Halloween", icon: "🎃", l: { top: "sweat", topColor: 0xff7a1a, pants: 0x15151a, shoes: 0x6a3ad8, acc: ["chapeau", "citrouille"] } },
  { name: "Fête de l'Aïd", icon: "🌙", l: { top: "boubou", topColor: 0xffffff, pants: 0xffffff, shoes: 0xd8b25a, acc: ["collier", "montre"] } },
  { name: "Nouvel An", icon: "🎆", l: { top: "costume", topColor: 0xd8b25a, pants: 0x15151a, shoes: 0x15151a, acc: ["noeud", "lunettes"] } },
  { name: "Rose poudré", icon: "🌸", l: { top: "veste", topColor: 0xff8ac8, pants: 0xf2e2c8, shoes: 0xffffff, acc: ["lunettes", "boucles"] } },
  { name: "Capitaine du yacht", icon: "⚓", l: { top: "veste", topColor: 0xffffff, pants: 0x1a2236, shoes: 0xffffff, acc: ["casquette", "montre"] } },
  { name: "Pilote de jet", icon: "✈️", l: { top: "veste", topColor: 0x3a8a3a, pants: 0x3a8a3a, shoes: 0x2a1a12, acc: ["lunettes", "foulard"] } },
  { name: "Rubis royal", icon: "♦️", l: { top: "robe", topColor: 0xb8204a, pants: 0x15151a, shoes: 0x15151a, hair: "queue", acc: ["tiare", "collier"] } },
  { name: "Décontracté", icon: "👕", l: { top: "tshirt", topColor: 0x1e4fd8, pants: 0x1a2236, shoes: 0x0b0b0f, acc: [] } }
];

export class Fashion {
  private panel!: HTMLDivElement;
  private tab = "presets";
  private part: "topColor" | "pants" | "shoes" | "hairColor" = "topColor";
  private saved: (Look | null)[] = [];
  runway = new THREE.Vector3();
  private walking = false;
  private judges: Humanoid[] = [];
  private cards: THREE.Mesh[] = [];
  private flashes: THREE.PointLight | null = null;
  private flashT = 0;
  private flashEl!: HTMLDivElement;
  private t = 0;

  build() {
    try {
      this.saved = JSON.parse(localStorage.getItem("griot-outfits") || "[]");
    } catch {}
    while (this.saved.length < 6) this.saved.push(null);
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel wardrobe";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => this.click(e);
    bus.on("ui:wardrobe", () => this.open());
    this.flashEl = document.createElement("div");
    this.flashEl.className = "camera-flash";
    document.body.appendChild(this.flashEl);
    this.buildRunway();
    bus.on("mp:signal", (s: { from: string; name: string; d: any }) => {
      if (s.d?.t === "runway") bus.emit("toast", { text: `👗 ${s.name} défile sur le Podium royal (${String(s.d.name).slice(0, 40)}) — note du jury : ${Number(s.d.score) || 0}/30 !` });
    });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  // ============================================================== garde-robe
  open(tab = this.tab) {
    this.tab = tab;
    const L = G.player.body.look;
    const tabs = [
      ["presets", "✨ Tenues prêtes"],
      ["hair", "💇 Coiffures"],
      ["top", "👕 Vêtements"],
      ["color", "🎨 Couleurs"],
      ["acc", "💍 Accessoires"],
      ["mine", "⭐ Mes tenues"]
    ];
    let body = "";
    if (tab === "presets") body = `<div class="gp-grid">${PRESETS.map((p, i) => `<button data-preset="${i}"><span style="font-size:20px">${p.icon}</span>${p.name}</button>`).join("")}</div>`;
    else if (tab === "hair") body = `<div class="gp-grid">${HAIRS.map(([id, n]) => `<button data-hair="${id}" ${L.hair === id ? 'class="on"' : ""}>💇 ${n}</button>`).join("")}</div>`;
    else if (tab === "top") body = `<div class="gp-grid">${TOPS.map(([id, n]) => `<button data-top="${id}" ${L.top === id ? 'class="on"' : ""}>👕 ${n}</button>`).join("")}</div>`;
    else if (tab === "color") {
      const parts: [typeof this.part, string][] = [
        ["topColor", "Haut"],
        ["pants", "Pantalon"],
        ["shoes", "Chaussures"],
        ["hairColor", "Cheveux"]
      ];
      body =
        `<div class="wr-parts">${parts.map(([p, n]) => `<button data-part="${p}" class="${this.part === p ? "on" : ""}">${n}</button>`).join("")}</div>` +
        `<div class="wr-swatches">${COLORS.map((c) => `<button data-color="${c}" style="background:#${c.toString(16).padStart(6, "0")}" class="${L[this.part] === c ? "on" : ""}"></button>`).join("")}</div>`;
    } else if (tab === "acc") body = `<div class="gp-grid">${ACC.map(([id, n]) => `<button data-acc="${id}" class="${L.acc.includes(id) ? "on" : ""}">${n}${L.acc.includes(id) ? " ✓" : ""}</button>`).join("")}</div>`;
    else
      body = `<div class="gp-grid">${this.saved
        .map((s, i) => `<button data-load="${i}" ${s ? "" : "disabled"}>⭐ Tenue ${i + 1}${s ? ` · ${TOPS.find((t) => t[0] === s.top)?.[1] ?? ""}` : " (vide)"}</button><button data-save="${i}">💾 Enregistrer ici</button>`)
        .join("")}</div>`;
    this.panel.innerHTML =
      `<div class="gp-title">👗 Garde-robe royale</div><div class="wr-tabs">${tabs.map(([id, n]) => `<button data-tab="${id}" class="${tab === id ? "on" : ""}">${n}</button>`).join("")}</div>` +
      body +
      `<p>${PRESETS.length} tenues prêtes · ${HAIRS.length} coiffures · ${TOPS.length} vêtements · ${COLORS.length} couleurs · ${ACC.length} accessoires — des milliers de looks possibles. Défile au Podium royal (carte 👗) !</p>` +
      `<div style="display:flex;gap:8px"><button class="gp-close" data-act="random">🎲 Look au hasard</button><button class="gp-close" data-act="close">Fermer</button></div>`;
    this.panel.hidden = false;
  }

  private apply(l: Partial<Look>, quiet = false) {
    const cur = G.player.body.look;
    const next: Look = { ...DEFAULT_LOOK, ...cur, ...l, acc: [...(l.acc ?? cur.acc)] };
    G.player.setLook(next);
    if (!quiet) G.audio.tone(880, 0.08, "sine", 0.04, 1320);
  }

  private click(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!b) return;
    const d = b.dataset;
    const L = G.player.body.look;
    if (d.act === "close") return void (this.panel.hidden = true);
    if (d.act === "random") {
      const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
      this.apply({ hair: pick(HAIRS)[0], top: pick(TOPS)[0], topColor: pick(COLORS), pants: pick(COLORS), shoes: pick(COLORS), acc: ACC.filter(() => Math.random() < 0.18).map((a) => a[0]) });
    }
    if (d.tab) this.tab = d.tab;
    if (d.preset) {
      const p = PRESETS[+d.preset];
      this.apply(p.l);
      bus.emit("toast", { text: `${p.icon} Tenue « ${p.name} » enfilée !` });
    }
    if (d.hair) this.apply({ hair: d.hair as Hair });
    if (d.top) this.apply({ top: d.top as Top });
    if (d.part) this.part = d.part as typeof this.part;
    if (d.color) this.apply({ [this.part]: +d.color } as Partial<Look>);
    if (d.acc) {
      const acc = L.acc.includes(d.acc) ? L.acc.filter((a) => a !== d.acc) : [...L.acc, d.acc];
      this.apply({ acc });
    }
    if (d.save) {
      this.saved[+d.save] = { ...G.player.body.look, acc: [...G.player.body.look.acc] };
      try {
        localStorage.setItem("griot-outfits", JSON.stringify(this.saved));
      } catch {}
      bus.emit("toast", { text: `⭐ Tenue enregistrée dans l'emplacement ${+d.save + 1}.` });
    }
    if (d.load && this.saved[+d.load]) this.apply(this.saved[+d.load]!);
    this.open(this.tab);
  }

  /** note de style (0 à 10) : accessoires, harmonie des couleurs, originalité */
  private styleScore() {
    const l = G.player.body.look;
    const c1 = new THREE.Color(l.topColor),
      c2 = new THREE.Color(l.pants);
    const h1 = c1.getHSL({ h: 0, s: 0, l: 0 }),
      h2 = c2.getHSL({ h: 0, s: 0, l: 0 });
    const contrast = Math.abs(h1.l - h2.l);
    let s = 4 + Math.min(3, l.acc.length) + (contrast > 0.25 ? 1.5 : 0) + (l.top === "robe" || l.top === "costume" || l.top === "boubou" ? 1 : 0);
    return s;
  }

  // ============================================================== Podium royal
  private buildRunway() {
    const p = findFree([DOMAIN_SLOTS.podium.clone(), ...imperialCands([-330, 180], [330, -250], [-420, -250])], 22, 30);
    this.runway.copy(p);
    const root = new THREE.Group();
    G.scene.add(root);
    const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1, metalness: 0.1 });
    const strip = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff8ac8, emissiveIntensity: 2 });
    const L = 40;
    const plat = new THREE.Mesh(new THREE.BoxGeometry(6, 1.2, L), white);
    plat.position.set(p.x, p.y + 0.6, p.z);
    root.add(plat);
    G.physics.addBox({ x: p.x - 3, y: p.y - 1, z: p.z - L / 2 }, { x: p.x + 3, y: p.y + 1.2, z: p.z + L / 2 }, "runway");
    for (let i = 0; i < 3; i++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 0.8), white);
      st.position.set(p.x, p.y + 0.2 + (i < 2 ? 0 : 0), p.z + L / 2 + 0.4 + i * 0);
      if (i === 0) {
        root.add(st);
        G.physics.addBox({ x: p.x - 3, y: p.y, z: p.z + L / 2 }, { x: p.x + 3, y: p.y + 0.6, z: p.z + L / 2 + 1 }, "runway");
      }
    }
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, L), strip);
      e.position.set(p.x + s * 3.02, p.y + 1.15, p.z);
      root.add(e);
    }
    // arche lumineuse
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.35, 12, 40, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.2 }));
    arch.position.set(p.x, p.y + 1.2, p.z + L / 2 - 1);
    root.add(arch);
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#14081e";
    ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = "#ffb8e0";
    ctx.font = "bold 92px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("✦ DÉFILÉ ROYAL ✦", 512, 112);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
    sign.position.set(p.x, p.y + 7.6, p.z + L / 2 - 1);
    root.add(sign);
    // gradins + public
    const seatGeo = new THREE.BoxGeometry(1, 0.5, 1);
    const seats: THREE.Matrix4[] = [];
    const people: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    for (const s of [-1, 1])
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 16; k++) {
          const x = p.x + s * (6 + row * 1.6),
            z = p.z - L / 2 + 4 + k * 2.2;
          seats.push(new THREE.Matrix4().compose(V3(x, p.y + 0.25 + row * 0.6, z), new THREE.Quaternion(), V3(1.2, 1 + row * 1.2, 1.6)));
          if ((k + row) % 3 !== 0) {
            people.push(new THREE.Matrix4().compose(V3(x, p.y + 1.2 + row * 1.2, z), new THREE.Quaternion(), V3(1, 1, 1)));
            cols.push(new THREE.Color().setHSL(Math.random(), 0.6, 0.5));
          }
        }
    const seatIM = new THREE.InstancedMesh(seatGeo, new THREE.MeshStandardMaterial({ color: 0x8a1f2a, roughness: 0.7 }), seats.length);
    seats.forEach((m, i) => seatIM.setMatrixAt(i, m));
    root.add(seatIM);
    const pIM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.3, 0.7, 4, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), people.length);
    people.forEach((m, i) => (pIM.setMatrixAt(i, m), pIM.setColorAt(i, cols[i])));
    pIM.userData.crowd = true;
    root.add(pIM);
    // jury (3 juges assis au bout du podium) + panneaux de notes
    for (let j = 0; j < 3; j++) {
      const h = new Humanoid([0x15151a, 0x8a1f2a, 0xffffff][j], [0x6b4630, 0xc89a7a, 0x3a2418][j]);
      h.applyLook({ ...DEFAULT_LOOK, top: j === 1 ? "robe" : "costume", topColor: [0x15151a, 0x8a1f2a, 0xf2e2c8][j], hair: (["court", "chignon", "afro"] as Hair[])[j], acc: j === 0 ? ["lunettes"] : j === 1 ? ["collier", "boucles"] : ["noeud"] });
      h.root.position.set(p.x - 3 + j * 3, p.y + 0.55, p.z - L / 2 - 4);
      h.root.rotation.y = Math.PI;
      root.add(h.root);
      this.judges.push(h);
      const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), new THREE.MeshBasicMaterial({ map: scoreTex("?"), side: THREE.DoubleSide }));
      card.position.set(p.x - 3 + j * 3, p.y + 2.6, p.z - L / 2 - 3.6);
      card.visible = false;
      root.add(card);
      this.cards.push(card);
    }
    const desk = new THREE.Mesh(new THREE.BoxGeometry(10, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x15151a, metalness: 0.5, roughness: 0.3 }));
    desk.position.set(p.x, p.y + 0.55, p.z - L / 2 - 3.2);
    root.add(desk);
    this.flashes = new THREE.PointLight(0xffffff, 0, 40);
    this.flashes.position.set(p.x, p.y + 6, p.z);
    root.add(this.flashes);
    root.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = (o as THREE.Mesh).receiveShadow = true) : 0));
    G.world.markers.push({ id: "runway", name: "Podium royal (défilé)", pos: p.clone(), icon: "👗", visible: () => true });
    G.interact.add({ id: "runway-start", pos: V3(p.x, p.y + 1, p.z + L / 2 + 3), radius: 4, enabled: () => G.mode === "foot" && !this.walking, label: () => "👗 Défiler sur le Podium royal", action: () => this.startWalk() });
    G.interact.add({ id: "runway-wardrobe", pos: V3(p.x + 5, p.y + 1, p.z + L / 2 + 3), radius: 3, enabled: () => G.mode === "foot", label: () => "👗 Ouvrir la garde-robe (loge)", action: () => this.open() });
  }

  startWalk() {
    const p = this.runway;
    this.walking = true;
    this.cards.forEach((c) => (c.visible = false));
    G.player.teleport(V3(p.x, p.y + 1.25, p.z + 19), 0);
    bus.emit("toast", { text: "👗 À toi ! Marche jusqu'au bout du podium (vers le jury)… les photographes t'attendent !" });
    G.audio.tone(392, 0.2, "sine", 0.06, 523);
  }

  private finishWalk() {
    this.walking = false;
    const base = this.styleScore();
    const scores = [0, 1, 2].map(() => Math.max(5, Math.min(10, Math.round(base + (Math.random() - 0.4) * 2))));
    const total = scores.reduce((a, b) => a + b, 0);
    scores.forEach((s, i) =>
      setTimeout(() => {
        (this.cards[i].material as THREE.MeshBasicMaterial).map = scoreTex(String(s));
        this.cards[i].visible = true;
        G.audio.tone(600 + s * 60, 0.15, "triangle", 0.06);
      }, 600 + i * 700)
    );
    G.emotes?.play("victory");
    this.flashT = 2.5;
    setTimeout(() => {
      bus.emit("toast", { text: `🌟 Le jury a noté ta tenue : ${scores.join(" + ")} = ${total}/30 ! ${total >= 27 ? "Icône de la mode ! 👑" : total >= 22 ? "Superbe défilé !" : "Ajoute des accessoires pour impressionner le jury !"}` });
      G.economy?.add?.(total, "défilé de mode");
      const peers = (G.net as any)?.peers as Map<string, unknown> | undefined;
      if (peers) for (const id of peers.keys()) G.net.signal(id, { t: "runway", score: total, name: PRESETS.find((p) => p.l.top === G.player.body.look.top)?.name ?? "tenue perso" });
    }, 2800);
  }

  private update(dt: number) {
    this.t += dt;
    const p = this.runway;
    const pl = G.player.position;
    const near = Math.abs(pl.x - p.x) < 150 && Math.abs(pl.z - p.z) < 150;
    if (this.walking) {
      if (pl.z < p.z - 16 && Math.abs(pl.x - p.x) < 4 && pl.y > p.y + 0.8) this.finishWalk();
      else if (!near) this.walking = false;
      this.flashT = Math.max(this.flashT, Math.random() < dt * 3 ? 0.12 : 0);
    }
    if (this.flashT > 0) {
      this.flashT -= dt;
      const on = Math.random() < 0.35;
      this.flashes!.intensity = on ? 60 : 0;
      this.flashEl.style.opacity = on && this.flashT > 0.05 ? "0.35" : "0";
    } else if (this.flashes!.intensity) (this.flashes!.intensity = 0), (this.flashEl.style.opacity = "0");
    if (near) for (const j of this.judges) j.animate(dt, 0, false, true);
  }
}

function scoreTex(s: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 90;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 128, 90);
  ctx.fillStyle = "#8a1f2a";
  ctx.font = "bold 70px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(s, 64, 72);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
