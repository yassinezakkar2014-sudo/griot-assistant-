// SECRETS DU PALAIS IMPÉRIAL
// 1) Salle secrète du trône : un passage derrière le trône mène à une crypte souterraine pleine d'or ;
//    3 énigmes ouvrent la porte du Trésor impérial.
// 2) Palais sous-marin jumeau : un ascenseur sur la jetée descend vers une copie du palais sous un dôme de verre,
//    au fond de l'océan (cité d'Atlantis), entourée de baleines et de méduses.
import * as THREE from "three";
import { G, bus } from "../core";
import { mat } from "./materials";
import { furniture } from "../game/deco";
import { GRAND, classicTex, facadeGeo, copperMat } from "./grandpalace";
import { ATLANTIS } from "../game/underwater";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** crypte : sous le grand hall, 40 m sous le parvis */
export const VAULT = { x: GRAND.x, z: GRAND.z, y: GRAND.y - 40, hx: 42, hz: 26, h: 12 };
/** palais sous-marin : sous un dôme, à l'ouest de la cité d'Atlantis */
export const TWIN = { x: ATLANTIS.x - 600, z: ATLANTIS.z, y: ATLANTIS.floor, r: 95 };

type Helpers = {
  root: THREE.Group;
  box: (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, m: THREE.Material | null, solid?: boolean) => THREE.Mesh | null;
};

function helpers(tag: string): Helpers {
  const root = new THREE.Group();
  G.scene.add(root);
  const box: Helpers["box"] = (x1, y1, z1, x2, y2, z2, m, solid = true) => {
    const ax = Math.min(x1, x2), bx = Math.max(x1, x2), ay = Math.min(y1, y2), by = Math.max(y1, y2), az = Math.min(z1, z2), bz = Math.max(z1, z2);
    if (solid) G.physics.addBox({ x: ax, y: ay, z: az }, { x: bx, y: by, z: bz }, tag);
    if (!m) return null;
    const b = new THREE.Mesh(new THREE.BoxGeometry(bx - ax, by - ay, bz - az), m);
    b.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    b.receiveShadow = true;
    root.add(b);
    return b;
  };
  return { root, box };
}

export function buildSecrets() {
  buildVault();
  buildTwin();
}

// ====================================================================== crypte du trône
function buildVault() {
  const { root, box } = helpers("vault");
  const { x: X, z: Z, y: Y, hx, hz, h } = VAULT;
  root.visible = false;
  (G as any).inVault = () => root.visible;
  // sous le palais, le sol « réel » est celui de la crypte quand on y est descendu
  const base = G.physics.terrain;
  const inFoot = (x: number, z: number) => Math.abs(x - X) < hx + 2 && Math.abs(z - Z) < hz + 2;
  const below = (x: number, z: number) => G.player.position.y < GRAND.y - 12 && inFoot(x, z);
  G.physics.terrain = (x, z) => (below(x, z) ? Y : base(x, z));
  // la crypte est sous le niveau de la mer : on n'y est pas « repoussé » à la surface de l'eau
  const deep = G.physics.deepZone;
  G.physics.deepZone = (x, z) => below(x, z) || !!deep?.(x, z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 0.9 });
  const floorM = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.6, metalness: 0.2 });
  const gold = mat.gold;
  box(X - hx, Y - 1, Z - hz, X + hx, Y, Z + hz, floorM);
  box(X - hx, Y + h, Z - hz, X + hx, Y + h + 1, Z + hz, stone);
  for (const s of [-1, 1]) {
    box(X - hx, Y, Z + s * hz, X + hx, Y + h, Z + s * (hz + 1), stone);
    box(X + s * hx, Y, Z - hz, X + s * (hx + 1), Y + h, Z + hz, stone);
  }
  // voûtes : arcs dorés et piliers
  for (let x = -hx + 8; x <= hx - 8; x += 12)
    for (const s of [-1, 1]) {
      box(X + x - 1, Y, Z + s * (hz - 6) - 1, X + x + 1, Y + h, Z + s * (hz - 6) + 1, stone);
      box(X + x - 1.2, Y + h - 1.5, Z + s * (hz - 6) - 1.2, X + x + 1.2, Y + h - 1, Z + s * (hz - 6) + 1.2, gold, false);
    }
  // tapis rouge central
  box(X - hx + 2, Y, Z - 2.5, X + hx - 10, Y + 0.03, Z + 2.5, new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.9 }), false);
  // tas d'or, lingots et coffres
  const bars: THREE.Matrix4[] = [];
  const coins: THREE.Matrix4[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [cx, cz] of [[-30, -16], [-16, 17], [6, -17], [22, 17], [-34, 14]]) {
    for (let i = 0; i < 140; i++) {
      const r = Math.sqrt(rnd()) * 4.5,
        a = rnd() * Math.PI * 2;
      const hgt = (1 - r / 4.5) * 2.2;
      q.setFromEuler(new THREE.Euler(rnd(), rnd() * 6, rnd()));
      coins.push(m4.clone().compose(V3(X + cx + Math.cos(a) * r, Y + rnd() * hgt + 0.1, Z + cz + Math.sin(a) * r), q.clone(), V3(1, 1, 1)));
    }
    for (let i = 0; i < 24; i++) {
      q.setFromAxisAngle(V3(0, 1, 0), (i % 2) * Math.PI / 2);
      bars.push(m4.clone().compose(V3(X + cx + 6 + (i % 4) * 0.7, Y + 0.25 + Math.floor(i / 8) * 0.5, Z + cz - 1 + Math.floor((i % 8) / 4) * 1.4), q.clone(), V3(1, 1, 1)));
    }
  }
  const im1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 14), gold, coins.length);
  coins.forEach((mm, i) => im1.setMatrixAt(i, mm));
  const im2 = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.45, 1.2), gold, bars.length);
  bars.forEach((mm, i) => im2.setMatrixAt(i, mm));
  root.add(im1, im2);
  // torches
  for (let x = -hx + 6; x <= hx - 6; x += 16)
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), mat.glowGold);
      f.position.set(X + x, Y + 5, Z + s * (hz - 0.8));
      root.add(f);
      const l = new THREE.PointLight(0xffa040, 40, 26, 1.6);
      l.position.copy(f.position);
      root.add(l);
    }
  // porte du Trésor (fond est), ouverte par les 3 énigmes
  const doorM = new THREE.MeshStandardMaterial({ color: 0xb88a2a, metalness: 0.9, roughness: 0.25 });
  const door = box(X + hx - 9, Y, Z - 6, X + hx - 8, Y + 9, Z + 6, doorM, false)!;
  const doorBody = G.physics.addBox({ x: X + hx - 9, y: Y, z: Z - 6 }, { x: X + hx - 8, y: Y + 9, z: Z + 6 }, "vault");
  const seal = new THREE.Mesh(new THREE.TorusGeometry(3, 0.35, 10, 40), mat.glowGold);
  seal.position.set(X + hx - 9.2, Y + 4.5, Z);
  seal.rotation.y = Math.PI / 2;
  root.add(seal);
  // chambre du trésor : coffre géant et couronne
  const chest = furniture("statue", X + hx - 4, Y, Z, -Math.PI / 2, 2.2);
  root.add(chest);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.1, 1.2, 10, 1, true), gold);
  crown.position.set(X + hx - 4, Y + 6.4, Z);
  root.add(crown);

  const riddles = [
    { q: "« Je suis plein de trous, mais je retiens l'eau. Qui suis-je ? »", o: ["Un filet", "Une éponge", "Un seau percé"], a: 1 },
    { q: "« Plus on m'enlève de terre, plus je deviens grand. Qui suis-je ? »", o: ["Un trou", "Une montagne", "Un arbre"], a: 0 },
    { q: "« J'ai des touches mais je n'ouvre aucune porte. Qui suis-je ? »", o: ["Une serrure", "Un trousseau", "Un piano"], a: 2 }
  ];
  const solved = [false, false, false];
  let open = false;
  riddles.forEach((r, i) => {
    const px = X - 20 + i * 16,
      pz = Z + (i % 2 ? 9 : -9);
    box(px - 1, Y, pz - 1, px + 1, Y + 1.2, pz + 1, new THREE.MeshStandardMaterial({ color: 0xeee4cf, roughness: 0.4 }));
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0x442200, emissiveIntensity: 0.6 }));
    orb.position.set(px, Y + 1.8, pz);
    root.add(orb);
    G.interact.add({
      id: "vault-riddle-" + i,
      pos: V3(px, Y + 1, pz),
      radius: 3.5,
      enabled: () => G.mode === "foot" && root.visible,
      label: () => (solved[i] ? `✅ Énigme ${i + 1} résolue` : `📜 Lire l'énigme ${i + 1}`),
      action: () => {
        if (solved[i]) return;
        bus.emit("ui:choice", {
          title: `📜 Énigme ${i + 1} / 3`,
          text: r.q,
          options: r.o,
          pick: (k: number) => {
            if (k !== r.a) {
              G.audio.tone(160, 0.3, "sawtooth", 0.05);
              bus.emit("toast", { text: "❌ La pierre reste froide… Ce n'est pas la bonne réponse, réessaie !", kind: "warn" });
              return;
            }
            solved[i] = true;
            (orb.material as THREE.MeshStandardMaterial).emissive.setHex(0xffc861);
            (orb.material as THREE.MeshStandardMaterial).emissiveIntensity = 2;
            G.audio.tone(880, 0.2, "sine", 0.06, 1320);
            const n = solved.filter(Boolean).length;
            if (n < 3) bus.emit("toast", { text: `✨ Bonne réponse ! L'orbe s'illumine (${n}/3).`, kind: "gold" });
            else {
              open = true;
              door.visible = false;
              doorBody.enabled = false;
              bus.emit("shake", 0.6);
              G.audio.whoosh(2, 80, 600, 0.3);
              bus.emit("toast", { text: "🔓 Les trois orbes brillent : la porte du Trésor impérial s'ouvre !", kind: "gold" });
            }
          }
        });
      }
    });
  });
  G.interact.add({
    id: "vault-treasure",
    pos: V3(X + hx - 5, Y + 1, Z),
    radius: 4,
    enabled: () => G.mode === "foot" && open,
    label: () => "👑 Prendre une part du Trésor impérial",
    action: () => {
      G.economy.add(500, "Trésor impérial");
      bus.emit("toast", { text: "👑 +500 pièces ! Le Trésor impérial récompense ton intelligence, Majesté.", kind: "gold" });
      open = false;
      setTimeout(() => (open = true), 60000);
    }
  });
  // entrée : derrière le trône (étage 1) ; sortie : escalier de la crypte
  const FH = 9;
  G.interact.add({
    id: "vault-enter",
    pos: V3(GRAND.x - 103, GRAND.y + FH + 1, GRAND.z + 6),
    radius: 5,
    enabled: () => G.mode === "foot" && G.grand.inside && G.grand.floor === 1,
    label: () => "🕯️ Tirer le chandelier derrière le trône…",
    action: () => {
      bus.emit("fade");
      G.audio.whoosh(2, 400, 60, 0.3);
      setTimeout(() => {
        root.visible = true;
        G.player.teleport(V3(X - hx + 5, Y + 0.2, Z), -Math.PI / 2);
        bus.emit("toast", { text: "🗝️ Un passage secret ! Tu descends dans la crypte du trône… Résous les 3 énigmes pour ouvrir le Trésor.", kind: "gold" });
      }, 400);
    }
  });
  box(X - hx + 1, Y, Z + 5, X - hx + 4, Y + 0.6, Z + 8, stone);
  G.interact.add({
    id: "vault-exit",
    pos: V3(X - hx + 3, Y + 1, Z + 6.5),
    radius: 3.5,
    enabled: () => G.mode === "foot" && root.visible,
    label: () => "⬆️ Remonter dans la salle du trône",
    action: () => {
      bus.emit("fade");
      setTimeout(() => {
        G.player.teleport(V3(GRAND.x - 92, GRAND.y + FH + 0.2, GRAND.z + 6), Math.PI / 2);
        root.visible = false;
      }, 400);
    }
  });
  let t = 0;
  G.palace.updaters.push((dt) => {
    if (!root.visible) return;
    t += dt;
    seal.rotation.z = t * 0.6;
    crown.rotation.y = t * 0.8;
    if (G.player.position.y > GRAND.y - 10) root.visible = false;
  });
}

// ====================================================================== palais sous-marin jumeau
function buildTwin() {
  const { root, box } = helpers("twin");
  const { x: X, z: Z, y: Y, r: R } = TWIN;
  // sous le dôme : on marche à pied sec (pas de nage)
  (G as any).dryZone = (x: number, z: number) => Math.hypot(x - X, z - Z) < R - 2;
  // sol de marbre
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ color: 0xe8f2f6, roughness: 0.3, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(X, Y + 0.08, Z);
  root.add(floor);
  // dôme de verre et anneau d'or
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(R, 64, 28, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xa8eeff, transparent: true, opacity: 0.18, roughness: 0.02, side: THREE.DoubleSide, depthWrite: false })
  );
  dome.position.set(X, Y, Z);
  root.add(dome);
  for (let i = 0; i < 12; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 64, Math.PI), mat.gold);
    rib.position.set(X, Y, Z);
    rib.rotation.y = (i / 12) * Math.PI;
    root.add(rib);
  }
  // le palais jumeau (version réduite du Palais Impérial)
  const ct = classicTex();
  const facM = new THREE.MeshStandardMaterial({ map: ct.map, emissive: 0x88ccff, emissiveMap: ct.emi, emissiveIntensity: 0.6, roughness: 0.6 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.55 });
  const PX = 34,
    PZ = 18,
    PH = 27,
    cz = Z - 25;
  const plane = (w: number, hh: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(facadeGeo(w, hh), facM);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
  };
  // murs creux (on entre par la porte, côté +z)
  box(X - PX, Y, cz - PZ, X + PX, Y + PH, cz - PZ + 1, stone);
  for (const s of [-1, 1]) box(X + s * PX - (s > 0 ? 1 : 0), Y, cz - PZ, X + s * PX + (s > 0 ? 0 : 1), Y + PH, cz + PZ, stone);
  box(X - PX, Y, cz + PZ - 1, X - 5, Y + PH, cz + PZ, stone);
  box(X + 5, Y, cz + PZ - 1, X + PX, Y + PH, cz + PZ, stone);
  box(X - 5, Y + 8, cz + PZ - 1, X + 5, Y + PH, cz + PZ, stone);
  box(X - PX, Y + PH, cz - PZ, X + PX, Y + PH + 1, cz + PZ, stone);
  plane(2 * PX, PH, X, Y + PH / 2, cz + PZ + 0.06, 0);
  plane(2 * PX, PH, X, Y + PH / 2, cz - PZ - 0.06, Math.PI);
  for (const s of [-1, 1]) plane(2 * PZ, PH, X + s * (PX + 0.06), Y + PH / 2, cz, (s * Math.PI) / 2);
  // portique
  for (let i = 0; i < 6; i++) {
    const x = X - 17.5 + i * 7;
    if (Math.abs(x - X) < 4) continue;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 14, 20), stone);
    c.position.set(x, Y + 7, cz + PZ + 6);
    root.add(c);
    G.physics.addBox({ x: x - 1, y: Y, z: cz + PZ + 5 }, { x: x + 1, y: Y + 14, z: cz + PZ + 7 }, "twin");
  }
  box(X - 20, Y + 14, cz + PZ, X + 20, Y + 16, cz + PZ + 8, stone, false);
  // dôme vert-de-gris et 4 pavillons
  const dm = new THREE.Mesh(new THREE.SphereGeometry(12, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), copperMat());
  dm.scale.y = 1.35;
  dm.position.set(X, Y + PH + 1, cz);
  root.add(dm);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const b = box(X + sx * PX - 4, Y, cz + sz * PZ - 4, X + sx * PX + 4, Y + PH + 6, cz + sz * PZ + 4, stone);
      void b;
      const d = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), copperMat());
      d.scale.y = 1.4;
      d.position.set(X + sx * PX, Y + PH + 6, cz + sz * PZ);
      root.add(d);
    }
  // intérieur : salle du trône sous-marine avec baies vitrées sur l'océan
  box(X - PX + 1, Y, cz - 3, X + PX - 1, Y + 0.04, cz + 3, new THREE.MeshStandardMaterial({ color: 0x0a4a8a, roughness: 0.8 }), false);
  const tr = furniture("trone", X, Y + 0.5, cz - PZ + 4, 0, 2.4);
  root.add(tr);
  for (const x of [-20, -8, 8, 20]) root.add(furniture("lampe", X + x, Y, cz - 6, 0, 1.6));
  const wl = new THREE.PointLight(0x9fe0ff, 120, 70, 1.4);
  wl.position.set(X, Y + 18, cz);
  root.add(wl);
  const ol = new THREE.PointLight(0x9fe0ff, 300, 160, 1.2);
  ol.position.set(X, Y + 60, Z);
  root.add(ol);
  // jardins de corail sous le dôme
  const cor: THREE.Matrix4[] = [];
  const cc: THREE.Color[] = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 160; i++) {
    const a = (i / 160) * Math.PI * 2 * 3,
      r = R - 8 - (i % 5) * 3;
    const s = 0.8 + (i % 4) * 0.5;
    cor.push(m4.clone().compose(V3(X + Math.cos(a) * r, Y + s, Z + Math.sin(a) * r), new THREE.Quaternion(), V3(s, s * 2, s)));
    cc.push(new THREE.Color().setHSL([0.95, 0.05, 0.8, 0.5][i % 4], 0.8, 0.6));
  }
  const cim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.8, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x220a1a, roughness: 0.7 }), cor.length);
  cor.forEach((mm, i) => {
    cim.setMatrixAt(i, mm);
    cim.setColorAt(i, cc[i]);
  });
  root.add(cim);
  // baleines (hors du dôme) et méduses
  const whaleM = new THREE.MeshStandardMaterial({ color: 0x3a5878, roughness: 0.6 });
  const bellyM = new THREE.MeshStandardMaterial({ color: 0xd8e4ea, roughness: 0.7 });
  const whales: { g: THREE.Group; r: number; y: number; s: number; a: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), whaleM);
    body.scale.set(4.2, 1.2, 1.3);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), bellyM);
    belly.scale.set(3.8, 0.9, 1.1);
    belly.position.y = -0.35;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 3.2), whaleM);
    tail.position.x = -4.3;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.6), whaleM);
    fin.position.set(1.2, -0.6, 1.3);
    fin.rotation.y = 0.5;
    const fin2 = fin.clone();
    fin2.position.z = -1.3;
    fin2.rotation.y = -0.5;
    g.add(body, belly, tail, fin, fin2);
    const s = 7 + i * 2;
    g.scale.setScalar(s);
    root.add(g);
    whales.push({ g, r: R + 40 + i * 35, y: Y + 60 + i * 12, s: 0.05 + i * 0.015, a: i * 2.1 });
  }
  const jellyM = new THREE.MeshStandardMaterial({ color: 0xffa8f0, emissive: 0xff60d0, emissiveIntensity: 1.2, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
  const tentM = new THREE.LineBasicMaterial({ color: 0xffc0f4, transparent: true, opacity: 0.6 });
  const jellies: { g: THREE.Group; x: number; z: number; y: number; p: number }[] = [];
  for (let i = 0; i < 36; i++) {
    const g = new THREE.Group();
    const bell = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), jellyM);
    g.add(bell);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      pts.push(V3(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8), V3(Math.cos(a) * 0.6, -3.5, Math.sin(a) * 0.6));
    }
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), tentM));
    const a = (i / 36) * Math.PI * 2,
      r = R + 8 + (i % 6) * 14;
    jellies.push({ g, x: X + Math.cos(a) * r, z: Z + Math.sin(a) * r, y: Y + 8 + (i % 7) * 7, p: i * 0.7 });
    g.scale.setScalar(1 + (i % 3) * 0.5);
    root.add(g);
  }
  // ascenseur : jetée ⇄ palais sous-marin
  const kiosk = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = 2;
  const capM = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.4, 24), mat.gold);
  capM.position.y = 4.2;
  kiosk.add(glass, capM);
  kiosk.position.set(-1950, 4.6, 470);
  G.scene.add(kiosk);
  const lift = (down: boolean) => {
    bus.emit("fade");
    bus.emit("progress", { label: down ? "🌊 L'ascenseur plonge vers le fond de l'océan…" : "⬆️ Remontée vers la jetée…", duration: 1.6 });
    G.audio.whoosh(1.6, down ? 900 : 120, down ? 120 : 900, 0.2);
    setTimeout(() => {
      if (down) {
        G.player.teleport(V3(X, Y + 0.3, Z + R - 14), Math.PI);
        bus.emit("toast", { text: "🐋 Bienvenue au Palais sous-marin, le jumeau du Palais Impérial au fond de l'océan.", kind: "gold" });
      } else G.player.teleport(V3(-1950, 4.9, 466), Math.PI);
    }, 1600);
  };
  G.interact.add({ id: "twin-lift-down", pos: V3(-1950, 5.6, 470), radius: 4, enabled: () => G.mode === "foot", label: () => "🌊 Ascenseur vers le Palais sous-marin", action: () => lift(true) });
  const arr = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 24), mat.glowCyan);
  arr.position.set(X, Y + 0.15, Z + R - 10);
  root.add(arr);
  G.interact.add({ id: "twin-lift-up", pos: V3(X, Y + 1, Z + R - 10), radius: 4, enabled: () => G.mode === "foot", label: () => "⬆️ Remonter à la jetée du Palais Impérial", action: () => lift(false) });
  G.world.markers.push({ id: "twin", name: "Palais sous-marin", pos: V3(X, 0, Z), icon: "🐋", visible: () => true } as any);

  let t = 0;
  G.palace.updaters.push((dt) => {
    const cam = G.camera.position;
    root.visible = Math.hypot(cam.x - X, cam.z - Z) < 1500;
    if (!root.visible) return;
    t += dt;
    for (const w of whales) {
      w.a += dt * w.s;
      w.g.position.set(X + Math.cos(w.a) * w.r, w.y + Math.sin(w.a * 3) * 3, Z + Math.sin(w.a) * w.r);
      w.g.rotation.y = -w.a - Math.PI / 2;
      w.g.rotation.z = Math.sin(t * 0.8 + w.a) * 0.06;
    }
    for (const j of jellies) {
      const k = Math.sin(t * 1.4 + j.p);
      j.g.position.set(j.x + Math.sin(t * 0.2 + j.p) * 3, j.y + k * 2.5, j.z);
      j.g.children[0].scale.set(1 + k * 0.12, 1 - k * 0.15, 1 + k * 0.12);
    }
  });
}
