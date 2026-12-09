// ÉVÉNEMENTS SPÉCIAUX : Noël, Halloween, Aïd et Nouvel An — choisis automatiquement selon la date
// (ou depuis le menu). Chaque événement décore le Palais Impérial, ajoute une QUÊTE (10 objets cachés
// à trouver) avec une récompense : des pièces et un accessoire exclusif.
import * as THREE from "three";
import { G, bus } from "../core";
import { findFree, imperialCands } from "./spots";
import { DOMAIN_SLOTS } from "../world/imperialdomain";
import { dotTex } from "./desert";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type EventId = "noel" | "halloween" | "aid" | "nouvelan";
const EVENTS: Record<EventId, { name: string; icon: string; item: string; itemIcon: string; reward: string; rewardName: string; color: number }> = {
  noel: { name: "Noël au Palais", icon: "🎄", item: "cadeaux", itemIcon: "🎁", reward: "bonnet", rewardName: "Bonnet de Noël", color: 0xe8304a },
  halloween: { name: "Halloween royal", icon: "🎃", item: "bonbons", itemIcon: "🍬", reward: "citrouille", rewardName: "Broche citrouille", color: 0xff7a1a },
  aid: { name: "Fête de l'Aïd", icon: "🌙", item: "lanternes", itemIcon: "🏮", reward: "collier", rewardName: "Collier d'or de l'Aïd", color: 0xffd060 },
  nouvelan: { name: "Nouvel An", icon: "🎆", item: "étoiles", itemIcon: "⭐", reward: "chapeau", rewardName: "Haut-de-forme du Nouvel An", color: 0xc87aff }
};
const IDS = Object.keys(EVENTS) as EventId[];
// dates approximatives des deux fêtes de l'Aïd (mois-jour), selon l'année
const AID: Record<number, string[]> = { 2026: ["03-20", "05-27"], 2027: ["03-10", "05-16"], 2028: ["02-27", "05-05"], 2029: ["02-15", "04-24"] };

export function eventForDate(d = new Date()): EventId | null {
  const m = d.getMonth() + 1,
    day = d.getDate();
  if ((m === 12 && day === 31) || (m === 1 && day <= 2)) return "nouvelan";
  if (m === 12 || (m === 1 && day <= 6)) return "noel";
  if ((m === 10 && day >= 15) || (m === 11 && day <= 2)) return "halloween";
  for (const md of AID[d.getFullYear()] ?? []) {
    const [am, ad] = md.split("-").map(Number);
    const diff = (new Date(d.getFullYear(), am - 1, ad).getTime() - d.getTime()) / 864e5;
    if (diff > -4 && diff < 2) return "aid";
  }
  return null;
}

export class SpecialEvents {
  active: EventId | null = null;
  center = new THREE.Vector3();
  private groups = new Map<EventId, THREE.Group>();
  private items: { m: THREE.Object3D; ev: EventId; i: number; taken: boolean }[] = [];
  private found: Record<string, number[]> = {};
  private panel!: HTMLDivElement;
  private hud!: HTMLElement;
  private bats: THREE.Object3D[] = [];
  private twinkle: THREE.Points | null = null;
  private countdown: { c: HTMLCanvasElement; t: THREE.CanvasTexture; last: number } | null = null;
  private fwT = 0;
  private t = 0;

  build() {
    try {
      this.found = JSON.parse(localStorage.getItem("griot-event-quests") || "{}");
    } catch {}
    this.center = findFree([DOMAIN_SLOTS.event.clone(), ...imperialCands([0, 160], [-200, 120], [200, 300])], 25, 25);
    this.panel = document.createElement("div");
    this.panel.className = "garage-panel";
    this.panel.hidden = true;
    document.body.appendChild(this.panel);
    this.panel.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (!b) return;
      if (b.dataset.ev === "close") return void (this.panel.hidden = true);
      if (b.dataset.ev === "auto") this.set(eventForDate());
      else if (b.dataset.ev === "off") this.set(null);
      else if (b.dataset.ev) this.set(b.dataset.ev as EventId);
      this.open();
    };
    this.hud = document.createElement("div");
    this.hud.className = "event-hud";
    this.hud.hidden = true;
    document.body.appendChild(this.hud);
    G.world.markers.push({ id: "event", name: "Événement spécial", pos: this.center.clone(), icon: "🎉", visible: () => !!this.active });
    this.set(eventForDate(), true);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  private key(ev: EventId) {
    return `${ev}-${new Date().getFullYear()}`;
  }

  open() {
    const cur = this.active;
    this.panel.innerHTML =
      `<div class="gp-title">🎉 Événements spéciaux</div><div class="gp-grid">` +
      IDS.map((id) => {
        const e = EVENTS[id];
        const n = (this.found[this.key(id)] ?? []).length;
        return `<button data-ev="${id}" class="${cur === id ? "on" : ""}"><span style="font-size:20px">${e.icon}</span><span>${e.name}<br><small>${e.itemIcon} ${n}/10 ${e.item} · 🎁 ${e.rewardName}</small></span></button>`;
      }).join("") +
      `<button data-ev="auto">📅 Selon la date du jour</button><button data-ev="off">✖ Aucun événement</button></div>` +
      `<p>${cur ? `${EVENTS[cur].icon} ${EVENTS[cur].name} : trouve les 10 ${EVENTS[cur].item} cachés autour du Palais Impérial (repère 🎉 sur la carte).` : "Aucun événement en cours."}</p><button class="gp-close" data-ev="close">Fermer</button>`;
    this.panel.hidden = false;
  }

  set(ev: EventId | null, quiet = false) {
    this.active = ev;
    if (ev && !this.groups.has(ev)) this.decorate(ev);
    for (const [id, g] of this.groups) g.visible = id === ev;
    this.hud.hidden = !ev;
    this.renderHud();
    if (!quiet && ev) bus.emit("toast", { text: `${EVENTS[ev].icon} ${EVENTS[ev].name} ! Trouve les 10 ${EVENTS[ev].item} ${EVENTS[ev].itemIcon} cachés autour du Palais Impérial pour gagner : ${EVENTS[ev].rewardName}.` });
    if (quiet && ev) setTimeout(() => bus.emit("toast", { text: `${EVENTS[ev].icon} C'est la période de ${EVENTS[ev].name} ! Décorations au Palais Impérial et quête des ${EVENTS[ev].item} ${EVENTS[ev].itemIcon}.` }), 9000);
  }

  private renderHud() {
    const ev = this.active;
    if (!ev) return;
    const n = (this.found[this.key(ev)] ?? []).length;
    this.hud.innerHTML = `${EVENTS[ev].icon} ${EVENTS[ev].name} · ${EVENTS[ev].itemIcon} ${n}/10`;
  }

  // ============================================================== décorations
  private decorate(ev: EventId) {
    const C = this.center;
    const g = new THREE.Group();
    G.scene.add(g);
    this.groups.set(ev, g);
    const glow = (c: number, i = 2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i });
    const ground = (x: number, z: number) => G.physics.ground(x, C.y + 30, z, 80).y;
    if (ev === "noel") {
      // grand sapin
      const pine = new THREE.MeshStandardMaterial({ color: 0x1f5a2e, roughness: 0.85 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1, 4, 12), new THREE.MeshStandardMaterial({ color: 0x5a3a24 }));
      trunk.position.set(C.x, C.y + 2, C.z);
      g.add(trunk);
      for (let k = 0; k < 6; k++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(9 - k * 1.3, 6, 24), pine);
        cone.position.set(C.x, C.y + 5 + k * 3.4, C.z);
        g.add(cone);
      }
      G.physics.addBox({ x: C.x - 5, y: C.y, z: C.z - 5 }, { x: C.x + 5, y: C.y + 24, z: C.z + 5 }, "event");
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), glow(0xffd84a, 3));
      star.position.set(C.x, C.y + 27, C.z);
      star.userData.spin = true;
      g.add(star);
      const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.15 }), 90);
      const m4 = new THREE.Matrix4();
      const pts: number[] = [];
      for (let i = 0; i < 90; i++) {
        const h = Math.random();
        const r = (1 - h) * 8.2 + 0.4;
        const a = Math.random() * Math.PI * 2;
        m4.makeTranslation(C.x + Math.cos(a) * r, C.y + 4 + h * 20, C.z + Math.sin(a) * r);
        balls.setMatrixAt(i, m4);
        balls.setColorAt(i, new THREE.Color([0xe8304a, 0xffd060, 0x4fd2ff, 0xffffff, 0xc87aff][i % 5]));
      }
      for (let i = 0; i < 400; i++) {
        const h = Math.random();
        const r = (1 - h) * 8.6 + 0.3;
        const a = h * 60;
        pts.push(C.x + Math.cos(a) * r, C.y + 3.5 + h * 21, C.z + Math.sin(a) * r);
      }
      g.add(balls);
      const tg = new THREE.BufferGeometry();
      tg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      this.twinkle = new THREE.Points(tg, new THREE.PointsMaterial({ color: 0xfff0b0, size: 0.35, map: dotTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(this.twinkle);
      // cadeaux, sucres d'orge, bonshommes de neige
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const s = 0.8 + Math.random() * 0.8;
        const gift = new THREE.Mesh(new THREE.BoxGeometry(s * 1.4, s, s * 1.4), new THREE.MeshStandardMaterial({ color: [0xe8304a, 0x1e4fd8, 0x3a8a3a, 0xffd060][i % 4], roughness: 0.5 }));
        gift.position.set(C.x + Math.cos(a) * 10.5, C.y + s / 2, C.z + Math.sin(a) * 10.5);
        g.add(gift);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(s * 1.42, s * 1.02, 0.15), glow(0xffd060, 0.8));
        rib.position.copy(gift.position);
        g.add(rib);
      }
      for (const [dx, dz] of [
        [-22, 8],
        [22, 8]
      ]) {
        const y = ground(C.x + dx, C.z + dz);
        const snow = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
        [1.4, 1, 0.7].forEach((r, k) => {
          const b = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), snow);
          b.position.set(C.x + dx, y + [1.3, 3.3, 4.8][k], C.z + dz);
          g.add(b);
        });
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff7a1a }));
        nose.position.set(C.x + dx, y + 4.8, C.z + dz + 0.85);
        g.add(nose);
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 16), new THREE.MeshStandardMaterial({ color: 0x111111 }));
        hat.position.set(C.x + dx, y + 5.7, C.z + dz);
        g.add(hat);
      }
    } else if (ev === "halloween") {
      const face = pumpkinTex();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const r = 9 + (i % 3) * 5;
        const x = C.x + Math.cos(a) * r,
          z = C.z + Math.sin(a) * r;
        const s = i === 0 ? 4 : 0.8 + Math.random() * 0.7;
        const pk = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.6, emissive: 0xff6a00, emissiveMap: face, emissiveIntensity: 1.4 }));
        pk.scale.y = 0.8;
        pk.position.set(i === 0 ? C.x : x, ground(x, z) + s * 0.8, i === 0 ? C.z : z);
        pk.lookAt(C.x, pk.position.y, C.z + 1000);
        g.add(pk);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.08, s * 0.12, s * 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x3a5a1a }));
        stem.position.copy(pk.position).add(V3(0, s * 0.85, 0));
        g.add(stem);
      }
      G.physics.addBox({ x: C.x - 4, y: C.y, z: C.z - 4 }, { x: C.x + 4, y: C.y + 6, z: C.z + 4 }, "event");
      // chauves-souris qui tournoient + brume violette
      for (let i = 0; i < 24; i++) {
        const bat = new THREE.Group();
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4).translate(s * 0.4, 0, 0), new THREE.MeshBasicMaterial({ color: 0x0a0610, side: THREE.DoubleSide }));
          w.userData.s = s;
          bat.add(w);
        }
        bat.userData = { a: Math.random() * 6, r: 10 + Math.random() * 20, h: 8 + Math.random() * 14, s: 0.6 + Math.random() };
        g.add(bat);
        this.bats.push(bat);
      }
      const fog = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshBasicMaterial({ color: 0x6a2aa8, transparent: true, opacity: 0.18, depthWrite: false }));
      fog.rotation.x = -Math.PI / 2;
      fog.position.set(C.x, C.y + 0.3, C.z);
      g.add(fog);
    } else if (ev === "aid") {
      // arche du croissant de lune et de l'étoile, guirlandes de lanternes, tables de douceurs
      const moon = new THREE.Mesh(new THREE.TorusGeometry(6, 0.9, 16, 48, Math.PI * 1.4), glow(0xffd060, 2.2));
      moon.position.set(C.x, C.y + 12, C.z);
      moon.rotation.z = 0.9;
      g.add(moon);
      const starM = new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), glow(0xfff0b0, 3));
      starM.position.set(C.x + 3.5, C.y + 13.5, C.z);
      starM.userData.spin = true;
      g.add(starM);
      for (const s of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 8, 16), new THREE.MeshStandardMaterial({ color: 0xf2e2c8, roughness: 0.4 }));
        col.position.set(C.x + s * 7, C.y + 4, C.z);
        g.add(col);
      }
      const colors = [0xffd060, 0xe8304a, 0x3ac87a, 0x4fd2ff, 0xc87aff];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        for (let i = 0; i < 12; i++) {
          const r = 4 + i * 2;
          const x = C.x + Math.cos(a) * r,
            z = C.z + Math.sin(a) * r;
          const lan = new THREE.Group();
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.9, 6), glow(colors[(i + k) % 5], 1.6));
          lan.add(body);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.3 }));
          cap.position.y = 0.65;
          lan.add(cap);
          lan.position.set(x, ground(x, z) + 6 - Math.sin((i / 11) * Math.PI) * 1.5, z);
          lan.userData.sway = i;
          g.add(lan);
        }
      }
      for (const dz of [-14, 14]) {
        const tb = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 2.4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
        tb.position.set(C.x, ground(C.x, C.z + dz) + 0.9, C.z + dz);
        g.add(tb);
        for (let i = 0; i < 8; i++) {
          const sw = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.5, 10), new THREE.MeshStandardMaterial({ color: [0xd8a860, 0xf2e2c8, 0x8a5a3a][i % 3] }));
          sw.position.set(C.x - 5 + i * 1.4, tb.position.y + 0.75, C.z + dz);
          g.add(sw);
        }
      }
    } else {
      // Nouvel An : compte à rebours géant + feux d'artifice réguliers
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 384;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      this.countdown = { c, t, last: 0 };
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(24, 9), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
      scr.position.set(C.x, C.y + 10, C.z);
      g.add(scr);
      const back = scr.clone();
      back.rotation.y = Math.PI;
      g.add(back);
      for (const s of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.8, 15, 0.8), new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.8, roughness: 0.3 }));
        pole.position.set(C.x + s * 12.5, C.y + 7.5, C.z);
        g.add(pole);
      }
      for (let i = 0; i < 40; i++) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), glow([0xc87aff, 0xffd060, 0x4fd2ff, 0xff8ac8][i % 4], 1.8));
        const a = (i / 40) * Math.PI * 2;
        b.position.set(C.x + Math.cos(a) * 16, ground(C.x + Math.cos(a) * 16, C.z + Math.sin(a) * 16) + 3 + Math.sin(i) * 0.5, C.z + Math.sin(a) * 16);
        b.userData.float = i;
        g.add(b);
      }
    }
    // objets de quête cachés (10 par événement)
    const done = this.found[this.key(ev)] ?? [];
    const icon = { noel: 0xe8304a, halloween: 0xff7a1a, aid: 0xffd060, nouvelan: 0xc87aff }[ev];
    for (let i = 0; i < 10; i++) {
      const a = i * 2.39996 + 0.5;
      const r = 30 + ((i * 37) % 110);
      let x = C.x + Math.cos(a) * r,
        z = C.z + Math.sin(a) * r;
      const y = ground(x, z);
      const it = new THREE.Group();
      if (ev === "noel") {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: icon, emissive: icon, emissiveIntensity: 0.4 }));
        it.add(b);
        const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.2), glow(0xffd060, 1));
        it.add(r2);
      } else if (ev === "halloween") {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), new THREE.MeshStandardMaterial({ color: icon, emissive: icon, emissiveIntensity: 0.6 }));
        b.scale.set(1.6, 1, 1);
        it.add(b);
      } else if (ev === "aid") {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 6), glow(icon, 1.8));
        it.add(b);
      } else {
        const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glow(icon, 2));
        it.add(b);
      }
      const halo = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color: icon, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = -0.9;
      it.add(halo);
      it.position.set(x, y + 1.2, z);
      g.add(it);
      const entry = { m: it, ev, i, taken: done.includes(i) };
      it.visible = !entry.taken;
      this.items.push(entry);
      G.interact.add({
        id: `event-${ev}-${i}`,
        pos: it.position,
        radius: 2.6,
        enabled: () => this.active === ev && !entry.taken && G.mode === "foot",
        label: () => `${EVENTS[ev].itemIcon} Ramasser (${EVENTS[ev].item})`,
        action: () => this.take(entry)
      });
    }
    g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : 0));
  }

  private take(e: { m: THREE.Object3D; ev: EventId; i: number; taken: boolean }) {
    e.taken = true;
    e.m.visible = false;
    const k = this.key(e.ev);
    const list = (this.found[k] = [...new Set([...(this.found[k] ?? []), e.i])]);
    try {
      localStorage.setItem("griot-event-quests", JSON.stringify(this.found));
    } catch {}
    G.audio.tone(880, 0.12, "triangle", 0.07, 1320);
    const ev = EVENTS[e.ev];
    if (list.length >= 10) {
      G.economy?.add?.(100, `quête ${ev.name}`);
      const look = G.player.body.look;
      if (!look.acc.includes(ev.reward)) G.player.setLook({ ...look, acc: [...look.acc, ev.reward] });
      G.fireworks?.show(12);
      bus.emit("toast", { text: `🏆 Quête terminée ! Les 10 ${ev.item} sont trouvés : +100 pièces et ${ev.rewardName} (porté sur toi) !` });
    } else bus.emit("toast", { text: `${ev.itemIcon} Trouvé ! ${list.length}/10 ${ev.item}.` });
    this.renderHud();
  }

  private update(dt: number) {
    this.t += dt;
    const ev = this.active;
    if (!ev) return;
    const g = this.groups.get(ev)!;
    const pl = G.player.position;
    if (Math.abs(pl.x - this.center.x) > 900 || Math.abs(pl.z - this.center.z) > 900) return;
    g.traverse((o) => {
      if (o.userData.spin) o.rotation.y += dt;
      if (o.userData.sway !== undefined) o.rotation.z = Math.sin(this.t * 1.5 + o.userData.sway) * 0.15;
      if (o.userData.float !== undefined) o.position.y += Math.sin(this.t * 2 + o.userData.float) * dt * 0.4;
    });
    for (const it of this.items) if (it.ev === ev && !it.taken) (it.m.rotation.y += dt * 1.5), (it.m.children[0].position.y = Math.sin(this.t * 2 + it.i) * 0.15);
    if (this.twinkle) (this.twinkle.material as THREE.PointsMaterial).opacity = 0.6 + Math.sin(this.t * 6) * 0.4;
    for (const b of this.bats) {
      const u = b.userData;
      u.a += dt * u.s * 0.6;
      b.position.set(this.center.x + Math.cos(u.a) * u.r, this.center.y + u.h + Math.sin(u.a * 3) * 1.5, this.center.z + Math.sin(u.a) * u.r);
      b.rotation.y = -u.a;
      b.children.forEach((w) => (w.rotation.y = Math.sin(this.t * 18 + u.r) * 0.9 * w.userData.s));
    }
    if (this.countdown && ev === "nouvelan" && this.t - this.countdown.last > 0.5) {
      this.countdown.last = this.t;
      const now = new Date();
      const ny = new Date(now.getFullYear() + (now.getMonth() === 0 && now.getDate() <= 2 ? 0 : 1), 0, 1);
      const ms = ny.getTime() - now.getTime();
      const ctx = this.countdown.c.getContext("2d")!;
      ctx.fillStyle = "#0a0418";
      ctx.fillRect(0, 0, 1024, 384);
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd060";
      ctx.font = "bold 70px Georgia, serif";
      ctx.fillText(`✦ BONNE ANNÉE ${ny.getFullYear()} ✦`, 512, 110);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 120px Orbitron, Arial";
      if (ms > 0) {
        const h = Math.floor(ms / 36e5),
          m = Math.floor((ms % 36e5) / 6e4),
          s = Math.floor((ms % 6e4) / 1000);
        ctx.fillText(h > 48 ? `J-${Math.ceil(ms / 864e5)}` : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`, 512, 270);
      } else ctx.fillText("🎆 🎉 🎆", 512, 270);
      this.countdown.t.needsUpdate = true;
    }
    if (ev === "nouvelan" && Math.hypot(pl.x - this.center.x, pl.z - this.center.z) < 200) {
      this.fwT -= dt;
      if (this.fwT <= 0) (this.fwT = 20), G.fireworks?.show(6);
    }
  }
}

function pumpkinTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#ffcc33";
  // visage sculpté (sur la face avant de la sphère : centre du canevas)
  const cx = 192;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 50);
  ctx.lineTo(cx - 12, 36);
  ctx.lineTo(cx - 4, 50);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, 50);
  ctx.lineTo(cx + 12, 36);
  ctx.lineTo(cx + 22, 50);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 24, 70);
  for (let i = 0; i <= 8; i++) ctx.lineTo(cx - 24 + i * 6, 70 + (i % 2 ? 10 : 0) + Math.sin((i / 8) * Math.PI) * 8);
  ctx.lineTo(cx + 24, 76);
  ctx.quadraticCurveTo(cx, 98, cx - 24, 76);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
