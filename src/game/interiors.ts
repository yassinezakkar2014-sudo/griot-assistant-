// INTÉRIEURS PARTOUT : des portes lumineuses sur les immeubles de la ville et sur les maisons des pays.
// Chaque porte mène à un intérieur aménagé selon le bâtiment : maison (salon, cuisine, chambre),
// appartement moderne, boutique (on achète avec ses pièces), restaurant (on commande un plat), café.
// Les intérieurs sont des pièces « de poche » (hors du monde) ; la porte de sortie ramène devant le bâtiment.
import * as THREE from "three";
import { G, bus } from "../core";
import { furniture } from "./deco";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type RoomKind = "maison" | "appartement" | "boutique" | "restaurant" | "cafe";
const ROOM_NAMES: Record<RoomKind, string> = { maison: "Maison", appartement: "Appartement", boutique: "Boutique", restaurant: "Restaurant", cafe: "Café" };
const BASE = V3(-6000, 3200, 6000); // rangée de pièces de poche
const W = 14,
  D = 18,
  H = 4;

export class Interiors {
  private rooms = new Map<RoomKind, THREE.Vector3>();
  private back: { pos: THREE.Vector3; yaw: number } | null = null;
  inside: RoomKind | null = null;
  private doors: { pos: THREE.Vector3; yaw: number; kind: RoomKind; name: string }[] = [];

  build() {
    const kinds: RoomKind[] = ["maison", "appartement", "boutique", "restaurant", "cafe"];
    kinds.forEach((k, i) => {
      const o = BASE.clone().add(V3(i * 40, 0, 0));
      this.rooms.set(k, o);
      this.buildRoom(k, o);
    });
    this.placeDoors();
    G.palace.updaters.push(() => {
      if (this.inside && G.player.position.distanceTo(this.rooms.get(this.inside)!) > 40) this.inside = null;
    });
  }

  // ---------------------------------------------------------------- portes
  private placeDoors() {
    const frameM = new THREE.MeshStandardMaterial({ color: 0x1a1d24, metalness: 0.6, roughness: 0.3 });
    const glowM = new THREE.MeshStandardMaterial({ color: 0x0a1424, emissive: 0xffd89a, emissiveIntensity: 1.1 });
    const bodies = (G.physics as any).bodies as { box: THREE.Box3; tag: string; enabled: boolean }[];
    const pick: { box: THREE.Box3; tag: string }[] = [];
    // immeubles de la ville (un sur trois) et maisons des pays (quelques-unes par pays, près du centre)
    let n = 0;
    for (const b of bodies) {
      if (b.tag === "building" && n++ % 3 === 0 && pick.filter((p) => p.tag === "building").length < 40) pick.push(b);
    }
    const perCountry = new Map<string, number>();
    for (const b of bodies) {
      if (b.tag !== "house") continue;
      const c = b.box.getCenter(V3());
      const key = `${Math.round(c.x / 4000)},${Math.round(c.z / 4000)}`;
      const k = perCountry.get(key) ?? 0;
      if (k >= 6) continue;
      perCountry.set(key, k + 1);
      pick.push(b);
    }
    const frames: THREE.Matrix4[] = [];
    const glows: THREE.Matrix4[] = [];
    for (const b of pick) {
      const c = b.box.getCenter(V3());
      const sz = b.box.getSize(V3());
      if (sz.x < 5 || sz.z < 5) continue;
      // face sud (−z), sinon les autres faces : on garde la première qui donne sur un espace libre
      const faces: [number, number, number][] = [
        [c.x, b.box.min.z - 0.15, Math.PI],
        [c.x, b.box.max.z + 0.15, 0],
        [b.box.min.x - 0.15, c.z, -Math.PI / 2],
        [b.box.max.x + 0.15, c.z, Math.PI / 2]
      ];
      for (const [fx0, fz0, yaw] of faces) {
        const isX = Math.abs(Math.sin(yaw)) > 0.5;
        const fx = isX ? fx0 : fx0,
          fz = isX ? fz0 : fz0;
        const out = V3(fx + Math.sin(yaw) * 2, b.box.min.y + 1, fz + Math.cos(yaw) * 2);
        if (G.physics.pointInSolid(out)) continue;
        const y = Math.max(b.box.min.y, G.physics.terrain(fx, fz));
        const kind: RoomKind = b.tag === "house" ? (frames.length % 4 === 0 ? "cafe" : "maison") : (["appartement", "boutique", "restaurant", "cafe", "appartement"] as RoomKind[])[frames.length % 5];
        const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw);
        frames.push(new THREE.Matrix4().compose(V3(fx, y + 1.3, fz), q, V3(1, 1, 1)));
        glows.push(new THREE.Matrix4().compose(V3(fx + Math.sin(yaw) * 0.08, y + 1.2, fz + Math.cos(yaw) * 0.08), q, V3(1, 1, 1)));
        const pos = V3(fx + Math.sin(yaw) * 1.6, y + 0.2, fz + Math.cos(yaw) * 1.6);
        const name = `${ROOM_NAMES[kind]}`;
        this.doors.push({ pos, yaw, kind, name });
        const door = this.doors[this.doors.length - 1];
        G.interact.add({ id: `door-in-${this.doors.length}`, pos: pos.clone().add(V3(0, 1, 0)), radius: 2.4, enabled: () => G.mode === "foot", label: () => `🚪 Entrer : ${name}`, action: () => this.enter(door) });
        break;
      }
    }
    const fr = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 2.6, 0.2), frameM, Math.max(1, frames.length));
    const gl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 2.3), glowM, Math.max(1, glows.length));
    frames.forEach((m, i) => fr.setMatrixAt(i, m));
    glows.forEach((m, i) => gl.setMatrixAt(i, m));
    fr.count = frames.length;
    gl.count = glows.length;
    G.scene.add(fr, gl);
  }

  enter(d: { pos: THREE.Vector3; yaw: number; kind: RoomKind; name: string }) {
    const o = this.rooms.get(d.kind)!;
    this.back = { pos: d.pos.clone(), yaw: d.yaw };
    this.inside = d.kind;
    bus.emit("fade");
    G.player.teleport(o.clone().add(V3(0, 0.2, D / 2 - 2)), 0);
    bus.emit("toast", { text: `🚪 ${d.name} — ${d.kind === "boutique" ? "touche les rayons pour acheter" : d.kind === "restaurant" || d.kind === "cafe" ? "va au comptoir pour commander" : "fais comme chez toi"}. La porte derrière toi ramène dehors.` });
  }

  exit() {
    bus.emit("fade");
    const b = this.back;
    this.inside = null;
    if (b) G.player.teleport(b.pos.clone().add(V3(Math.sin(b.yaw) * 1.5, 0, Math.cos(b.yaw) * 1.5)), b.yaw + Math.PI);
  }

  // ---------------------------------------------------------------- pièces
  private buildRoom(kind: RoomKind, o: THREE.Vector3) {
    const g = new THREE.Group();
    G.scene.add(g);
    const pal: Record<RoomKind, [number, number]> = { maison: [0xf2e8d8, 0x8a5a3a], appartement: [0xeef1f5, 0x3a3f4a], boutique: [0xffffff, 0xd8d8d8], restaurant: [0xe8d0b0, 0x5a2a1a], cafe: [0xf0e0c8, 0x6a4026] };
    const wallM = new THREE.MeshStandardMaterial({ color: pal[kind][0], roughness: 0.8 });
    const floorM = new THREE.MeshStandardMaterial({ color: pal[kind][1], roughness: 0.45, metalness: 0.05 });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, solid = true) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(o.x + x, o.y + y + h / 2, o.z + z);
      b.receiveShadow = true;
      g.add(b);
      if (solid) G.physics.addBox({ x: o.x + x - w / 2, y: o.y + y, z: o.z + z - d / 2 }, { x: o.x + x + w / 2, y: o.y + y + h, z: o.z + z + d / 2 }, "interior");
      return b;
    };
    box(W + 1, 1, D + 1, floorM, 0, -1, 0);
    box(W, 0.3, D, wallM, 0, H, 0);
    box(0.3, H, D, wallM, -W / 2, 0, 0);
    box(0.3, H, D, wallM, W / 2, 0, 0);
    box(W, H, 0.3, wallM, 0, 0, -D / 2);
    box(W, H, 0.3, wallM, 0, 0, D / 2);
    // fenêtres lumineuses (vue sur la ville le jour / la nuit)
    const winM = new THREE.MeshStandardMaterial({ color: 0x0a1424, emissive: 0x8ac8ff, emissiveIntensity: 0.7 });
    for (const z of [-4, 2]) for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.8), winM);
      w.position.set(o.x + sx * (W / 2 - 0.17), o.y + 2, o.z + z);
      w.rotation.y = -sx * (Math.PI / 2);
      g.add(w);
    }
    // plafonnier
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 24), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xfff2d8, emissiveIntensity: 2 }));
    lamp.position.set(o.x, o.y + H - 0.05, o.z);
    g.add(lamp);
    // porte de sortie
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.3), new THREE.MeshStandardMaterial({ color: 0x0a1424, emissive: 0xffd89a, emissiveIntensity: 1 }));
    door.position.set(o.x, o.y + 1.15, o.z + D / 2 - 0.17);
    door.rotation.y = Math.PI;
    g.add(door);
    G.interact.add({ id: "interior-exit-" + kind, pos: V3(o.x, o.y + 1, o.z + D / 2 - 1), radius: 2, enabled: () => this.inside === kind, label: () => "🚪 Sortir", action: () => this.exit() });
    const F = (k: Parameters<typeof furniture>[0], x: number, z: number, ry = 0, s = 1) => g.add(furniture(k, o.x + x, o.y, o.z + z, ry, s));
    const ia = (id: string, x: number, z: number, label: string, fn: () => void) => G.interact.add({ id: `in-${kind}-${id}`, pos: V3(o.x + x, o.y + 1, o.z + z), radius: 2.2, enabled: () => this.inside === kind, label: () => label, action: fn });
    if (kind === "maison" || kind === "appartement") {
      F("tapis", -2, -2, 0, 1);
      F("canape", -2, 0.5, Math.PI, 1);
      F("tele", -2, -D / 2 + 0.5, 0, 0.8);
      F("table", 3.5, 2, Math.PI / 2, 0.6);
      F("plante", W / 2 - 1, D / 2 - 1.5);
      F("lampe", -W / 2 + 1, 0.5);
      F("lit", 3.5, -5.5, 0, 1);
      F("bibliotheque", W / 2 - 0.5, -1, -Math.PI / 2, 0.8);
      box(4, 0.95, 0.7, new THREE.MeshStandardMaterial({ color: kind === "appartement" ? 0x2a2e38 : 0xd8c8a8 }), 3.5, 0, 6.5); // cuisine
      ia("sofa", -2, 1.4, "🛋 S'asseoir", () => G.player.sit(V3(o.x - 2, o.y + 0.75, o.z + 0.6), Math.PI));
      ia("bed", 3.5, -4, "😴 Faire une sieste", () => (bus.emit("fade"), G.env.setHour((G.env.hour + 3) % 24), bus.emit("toast", { text: "😴 Petite sieste… 3 heures ont passé." })));
      ia("fridge", 3.5, 5.6, "🥤 Prendre une boisson au frigo", () => bus.emit("toast", { text: "🥤 Un jus de bissap bien frais !" }));
    } else if (kind === "boutique") {
      const items = [
        ["👟 Baskets", 120],
        ["🧢 Casquette", 60],
        ["⌚ Montre", 300],
        ["👓 Lunettes", 90],
        ["🎧 Casque audio", 150],
        ["💍 Bague", 400]
      ] as [string, number][];
      items.forEach(([name, price], i) => {
        const x = -W / 2 + 2 + (i % 3) * 5,
          z = i < 3 ? -5 : 1;
        box(3, 1.6, 1, new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.3 }), x, 0, z);
        const item = new THREE.Mesh(new THREE.TorusKnotGeometry(0.25, 0.08, 48, 8), new THREE.MeshStandardMaterial({ color: [0xd8b25a, 0x3fa8ff, 0xff6a8a, 0x7cff6b, 0xffd23b, 0xb46bff][i], metalness: 0.6, roughness: 0.2 }));
        item.position.set(o.x + x, o.y + 2, o.z + z);
        g.add(item);
        ia("item" + i, x, z + 1.3, `🛍 Acheter ${name} (${price} 💰)`, () => {
          const e = G.economy;
          if (!e) return;
          if (e.coins < price) return bus.emit("toast", { text: `Pas assez de pièces (il faut ${price} 💰).` });
          e.add(-price);
          const acc = name.includes("Casquette") ? "casquette" : name.includes("Montre") ? "montre" : name.includes("Lunettes") ? "lunettes" : null;
          if (acc) G.player.setLook({ ...G.player.body.look, acc: [...new Set([...(G.player.body.look.acc ?? []), acc])] });
          bus.emit("toast", { text: `🛍 Acheté : ${name} !` });
        });
      });
      box(3, 1.1, 1, new THREE.MeshStandardMaterial({ color: 0x1a1d24 }), 0, 0, 6);
    } else {
      // restaurant / café : tables, comptoir, menu
      const tables = kind === "restaurant" ? 6 : 4;
      for (let i = 0; i < tables; i++) F("table", -W / 2 + 3 + (i % 3) * 4, -5 + Math.floor(i / 3) * 5, 0, 0.45);
      box(6, 1.1, 1, new THREE.MeshStandardMaterial({ color: kind === "restaurant" ? 0x3a1a10 : 0x6a4026, roughness: 0.4 }), 0, 0, 5.5);
      F("plante", W / 2 - 1, -D / 2 + 1);
      const menu = kind === "restaurant" ? [["thiéboudienne", 25], ["yassa au poulet", 22], ["tajine royal", 30], ["pizza royale", 18]] : [["café", 5], ["thé à la menthe", 4], ["chocolat chaud", 6], ["croissant", 4]];
      ia("order", 0, 4.4, `🍽 Commander (${menu.map((m) => m[0]).join(", ")})`, () => {
        const [dish, price] = menu[Math.floor(Math.random() * menu.length)] as [string, number];
        const e = G.economy;
        if (e && e.coins < price) return bus.emit("toast", { text: `Pas assez de pièces pour ${dish} (${price} 💰).` });
        e?.add(-price);
        bus.emit("toast", { text: `🍽 Voici votre ${dish} (${price} 💰). Bon appétit !` });
        G.audio.tone(880, 0.15, "sine", 0.06, 1320);
      });
    }
  }
}
