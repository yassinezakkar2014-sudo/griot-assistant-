// Personnage articulé (joueur, autres joueurs, mannequins d'armure) : silhouette réaliste,
// visage (yeux, iris, sourcils, nez, bouche, oreilles), mains, coiffures, tenues et accessoires.
import * as THREE from "three";
import { FROST_GOWNS, buildGown, frostSparkleTexture, type GownParts } from "./frostgowns";

export interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
}

export type Hair = "court" | "afro" | "tresses" | "locks" | "long" | "chignon" | "rase" | "boucle" | "queue" | "degrade";
export type Top = "tshirt" | "veste" | "costume" | "sweat" | "robe" | "boubou" | "maillot";
export interface Look {
  skin: number;
  hair: Hair;
  hairColor: number;
  top: Top;
  topColor: number;
  pants: number;
  shoes: number;
  eyes: number;
  build: "fin" | "normal" | "costaud";
  height: number;
  acc: string[];
  /** robe de givre (voir frostgowns.ts) */
  gown?: string;
}

export const DEFAULT_LOOK: Look = { skin: 0x6b4630, hair: "degrade", hairColor: 0x121212, top: "tshirt", topColor: 0x1e4fd8, pants: 0x1a2236, shoes: 0x0b0b0f, eyes: 0x3a2414, build: "normal", height: 1, acc: [] };

export class Humanoid {
  root = new THREE.Group();
  hips = new THREE.Group();
  torso = new THREE.Group();
  head = new THREE.Group();
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  /** haut (couleur de la tenue) */
  outfit: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  pants: THREE.MeshStandardMaterial;
  shoes: THREE.MeshStandardMaterial;
  hairMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 });
  iris = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.3 });
  meshes: THREE.Mesh[] = [];
  look: Look = { ...DEFAULT_LOOK };
  private phase = 0;
  private hairG = new THREE.Group();
  private styleG = new THREE.Group();
  private accG = new THREE.Group();
  private skirt: THREE.Mesh | null = null;
  private gownParts: GownParts | null = null;
  private gownT = 0;
  lids: THREE.Mesh[] = [];
  private blinkT = 2 + Math.random() * 3;
  private idleT = Math.random() * 10;

  constructor(outfitColor = 0x1e4fd8, skinColor = 0x6b4630) {
    // matières réalistes : tissu (reflet velouté + trame), peau (diffusion douce), cuir des chaussures
    this.outfit = new THREE.MeshPhysicalMaterial({ color: outfitColor, roughness: 0.82, sheen: 0.3, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xffffff), normalMap: fabricNormal("knit"), normalScale: new THREE.Vector2(0.35, 0.35) });
    this.skin = new THREE.MeshPhysicalMaterial({ color: skinColor, roughness: 0.48, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xff9a7a), clearcoat: 0.06, clearcoatRoughness: 0.6, normalMap: fabricNormal("skin"), normalScale: new THREE.Vector2(0.12, 0.12) });
    this.pants = new THREE.MeshPhysicalMaterial({ color: 0x1a2236, roughness: 0.85, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xc8d0ff), normalMap: fabricNormal("denim"), normalScale: new THREE.Vector2(0.45, 0.45) });
    this.shoes = new THREE.MeshPhysicalMaterial({ color: 0x0b0b0f, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => this.addMesh(parent, geo, m, x, y, z);
    this.root.add(this.hips);
    this.hips.position.y = 0.95;
    add(this.hips, new THREE.CapsuleGeometry(0.15, 0.08, 4, 12), this.pants, 0, 0, 0).scale.set(1.2, 1, 0.8);
    // ceinture
    add(this.hips, new THREE.CylinderGeometry(0.185, 0.185, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.5 }), 0, 0.08, 0).scale.set(1, 1, 0.72);
    this.hips.add(this.torso);
    this.torso.position.y = 0.1;
    // buste : torse en V (épaules larges, taille fine)
    // buste sculpté (profil tourné : taille, côtes, poitrine, épaules arrondies)
    const prof = [[0.0, 0.0], [0.165, 0.0], [0.17, 0.05], [0.162, 0.12], [0.17, 0.2], [0.19, 0.28], [0.205, 0.36], [0.2, 0.42], [0.175, 0.48], [0.12, 0.53], [0.06, 0.555], [0.0, 0.56]].map(([r, y]) => new THREE.Vector2(r, y));
    add(this.torso, new THREE.LatheGeometry(prof, 32), this.outfit, 0, 0, 0).scale.set(1.16, 1, 0.7);
    for (const sx of [-1, 1]) add(this.torso, new THREE.SphereGeometry(0.056, 20, 14), this.outfit, sx * 0.238, 0.475, 0).scale.set(1, 0.85, 0.95);
    add(this.torso, new THREE.CylinderGeometry(0.06, 0.16, 0.08, 20), this.outfit, 0, 0.54, 0.01).scale.set(1.2, 1, 0.6);
    add(this.torso, new THREE.TorusGeometry(0.058, 0.012, 8, 24), this.outfit, 0, 0.565, 0).rotation.x = Math.PI / 2;
    // cou + tête
    this.torso.add(this.head);
    this.head.position.y = 0.66;
    add(this.head, new THREE.CylinderGeometry(0.052, 0.06, 0.12, 12), this.skin, 0, -0.02, 0);
    add(this.head, new THREE.SphereGeometry(0.12, 28, 22), this.skin, 0, 0.14, 0).scale.set(0.88, 1.08, 0.98);
    add(this.head, new THREE.SphereGeometry(0.085, 20, 14), this.skin, 0, 0.075, -0.035).scale.set(0.95, 0.75, 1); // mâchoire
    // visage (vers -z)
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.3 });
    const brow = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.9 });
    for (const s of [-1, 1]) {
      add(this.head, new THREE.SphereGeometry(0.019, 12, 10), white, s * 0.042, 0.155, -0.1).scale.set(1.2, 0.85, 0.6);
      add(this.head, new THREE.SphereGeometry(0.011, 10, 8), this.iris, s * 0.042, 0.155, -0.111);
      add(this.head, new THREE.BoxGeometry(0.04, 0.009, 0.012), brow, s * 0.043, 0.185, -0.103).rotation.z = s * -0.12;
      add(this.head, new THREE.SphereGeometry(0.024, 10, 8), this.skin, s * 0.112, 0.14, 0.005).scale.set(0.5, 1, 0.8); // oreilles
    }
    // nez : arête, bout arrondi, ailes des narines
    add(this.head, new THREE.CapsuleGeometry(0.01, 0.03, 4, 8), this.skin, 0, 0.14, -0.113).rotation.x = 0.35;
    add(this.head, new THREE.SphereGeometry(0.016, 14, 10), this.skin, 0, 0.122, -0.121).scale.set(1.1, 0.85, 0.9);
    for (const sx of [-1, 1]) add(this.head, new THREE.SphereGeometry(0.01, 10, 8), this.skin, sx * 0.014, 0.118, -0.113);
    // pommettes et menton
    for (const sx of [-1, 1]) add(this.head, new THREE.SphereGeometry(0.028, 14, 10), this.skin, sx * 0.055, 0.125, -0.085).scale.set(1, 0.8, 0.6);
    add(this.head, new THREE.SphereGeometry(0.024, 14, 10), this.skin, 0, 0.055, -0.092).scale.set(1.2, 0.9, 0.8);
    // lèvres (supérieure / inférieure)
    const lipM = new THREE.MeshPhysicalMaterial({ color: 0x7a3a30, roughness: 0.35, clearcoat: 0.3 });
    add(this.head, new THREE.CapsuleGeometry(0.007, 0.03, 4, 8), lipM, 0, 0.094, -0.106).rotation.z = Math.PI / 2;
    add(this.head, new THREE.CapsuleGeometry(0.0085, 0.026, 4, 8), lipM, 0, 0.082, -0.104).rotation.z = Math.PI / 2;
    // paupières (clignent)
    for (const sx of [-1, 1]) {
      const lid = add(this.head, new THREE.SphereGeometry(0.021, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.skin, sx * 0.042, 0.157, -0.1);
      lid.scale.set(1.15, 0.2, 0.75);
      lid.rotation.x = -0.25;
      this.lids.push(lid);
    }
    this.head.add(this.hairG, this.accG);
    this.torso.add(this.styleG);
    const mkLimb = (parent: THREE.Object3D, x: number, y: number, len1: number, len2: number, r: number, upperMat: THREE.Material, lowerMat: THREE.Material): Limb => {
      const upper = new THREE.Group();
      upper.position.set(x, y, 0);
      parent.add(upper);
      add(upper, new THREE.CapsuleGeometry(r, len1 - r * 2, 8, 18), upperMat, 0, -len1 / 2, 0).scale.set(1, 1, 0.92);
      const lower = new THREE.Group();
      lower.position.y = -len1;
      upper.add(lower);
      add(lower, new THREE.SphereGeometry(r * 0.9, 14, 10), upperMat, 0, 0, 0); // coude / genou
      add(lower, new THREE.CapsuleGeometry(r * 0.85, len2 - r * 2, 8, 18), lowerMat, 0, -len2 / 2, 0).scale.set(1, 1, 0.9);
      return { upper, lower };
    };
    this.armL = mkLimb(this.torso, -0.27, 0.5, 0.3, 0.3, 0.052, this.outfit, this.skin);
    this.armR = mkLimb(this.torso, 0.27, 0.5, 0.3, 0.3, 0.052, this.outfit, this.skin);
    this.legL = mkLimb(this.hips, -0.1, -0.05, 0.45, 0.45, 0.078, this.pants, this.pants);
    this.legR = mkLimb(this.hips, 0.1, -0.05, 0.45, 0.45, 0.078, this.pants, this.pants);
    // mains et chaussures
    // mains : paume, 4 doigts légèrement fléchis, pouce
    for (const [a, side] of [[this.armL, -1], [this.armR, 1]] as [Limb, number][]) {
      add(a.lower, new THREE.SphereGeometry(0.046, 16, 12), this.skin, 0, -0.315, 0).scale.set(0.82, 1.05, 0.48);
      for (let f = 0; f < 4; f++) {
        const len = f === 1 || f === 2 ? 0.05 : 0.042;
        add(a.lower, new THREE.CapsuleGeometry(0.0078, len, 4, 8), this.skin, (f - 1.5) * 0.017, -0.36 - len / 2, -0.008).rotation.x = -0.25;
      }
      add(a.lower, new THREE.CapsuleGeometry(0.009, 0.032, 4, 8), this.skin, side * -0.035, -0.32, -0.02).rotation.set(-0.3, 0, side * -0.7);
    }
    // chaussures arrondies + semelle + ourlet du pantalon
    const sole = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.6 });
    for (const l of [this.legL, this.legR]) {
      add(l.lower, new THREE.CapsuleGeometry(0.055, 0.16, 6, 14), this.shoes, 0, -0.44, -0.05).rotation.x = Math.PI / 2;
      add(l.lower, new THREE.BoxGeometry(0.115, 0.022, 0.275), sole, 0, -0.485, -0.05);
      add(l.lower, new THREE.CylinderGeometry(0.052, 0.058, 0.06, 16), this.pants, 0, -0.39, 0);
    }
    this.look.topColor = outfitColor;
    this.look.skin = skinColor;
    this.applyLook(this.look);
  }

  private addMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.castShadow = true;
    parent.add(me);
    this.meshes.push(me);
    return me;
  }

  private clear(g: THREE.Group) {
    for (const c of [...g.children]) {
      g.remove(c);
      this.meshes = this.meshes.filter((m) => m !== c);
    }
  }

  /** Applique une apparence complète (coiffure, tenue, accessoires, morphologie). */
  applyLook(l: Look) {
    this.look = { ...l, acc: [...(l.acc ?? [])] };
    this.skin.color.setHex(l.skin);
    this.outfit.color.setHex(l.topColor);
    this.pants.color.setHex(l.pants);
    this.shoes.color.setHex(l.shoes);
    this.hairMat.color.setHex(l.hairColor);
    this.iris.color.setHex(l.eyes);
    if (this.celestialOn) this.iris.color.setHex(0xe9e6f5);
    const H = this.hairMat;
    const add = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => this.addMesh(g, geo, m, x, y, z);
    // ---- coiffure
    this.clear(this.hairG);
    const cap = (s = 1, y = 0.17) => {
      const m = add(this.hairG, new THREE.SphereGeometry(0.128, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2.1), H, 0, y, 0.008);
      m.scale.set(0.93 * s, 1.08 * s, 1.03 * s);
      return m;
    };
    switch (l.hair) {
      case "rase":
        cap(1.0, 0.165).scale.y = 0.9;
        break;
      case "degrade":
        cap(1.02);
        break;
      case "court":
        cap(1.06);
        add(this.hairG, new THREE.BoxGeometry(0.2, 0.04, 0.06), H, 0, 0.24, -0.08).rotation.x = 0.3;
        break;
      case "afro":
        add(this.hairG, new THREE.SphereGeometry(0.19, 22, 18), H, 0, 0.22, 0.03).scale.set(1, 0.92, 1);
        break;
      case "boucle":
        cap(1.04);
        for (let k = 0; k < 22; k++) {
          const a = (k / 22) * Math.PI * 2,
            b = 0.25 + (k % 3) * 0.3;
          add(this.hairG, new THREE.SphereGeometry(0.035, 8, 6), H, Math.cos(a) * 0.11 * Math.cos(b), 0.19 + Math.sin(b) * 0.1, Math.sin(a) * 0.12 * Math.cos(b) + 0.01);
        }
        break;
      case "tresses":
      case "locks": {
        cap(1.04);
        const n = l.hair === "locks" ? 14 : 10;
        for (let k = 0; k < n; k++) {
          const a = Math.PI * 0.15 + (k / (n - 1)) * Math.PI * 0.7;
          const len = l.hair === "locks" ? 0.3 : 0.38;
          const br = add(this.hairG, new THREE.CapsuleGeometry(l.hair === "locks" ? 0.016 : 0.013, len, 3, 6), H, Math.cos(a) * 0.11, 0.08, Math.sin(a) * 0.1 + 0.02);
          br.rotation.x = 0.25;
        }
        break;
      }
      case "long":
        cap(1.05);
        add(this.hairG, new THREE.BoxGeometry(0.25, 0.36, 0.1), H, 0, 0.0, 0.08);
        for (const s of [-1, 1]) add(this.hairG, new THREE.BoxGeometry(0.05, 0.28, 0.12), H, s * 0.115, 0.04, -0.005);
        break;
      case "chignon":
        cap(1.04);
        add(this.hairG, new THREE.SphereGeometry(0.075, 16, 12), H, 0, 0.29, 0.07);
        break;
      case "queue":
        cap(1.04);
        add(this.hairG, new THREE.CapsuleGeometry(0.035, 0.22, 4, 8), H, 0, 0.08, 0.14).rotation.x = 0.35;
        break;
    }
    // ---- style de tenue
    this.clear(this.styleG);
    if (this.skirt) {
      this.hips.remove(this.skirt);
      this.meshes = this.meshes.filter((m) => m !== this.skirt);
      this.skirt = null;
    }
    if (this.gownParts) {
      for (const m of this.gownParts.meshes) m.parent?.remove(m);
      this.meshes = this.meshes.filter((m) => !this.gownParts!.meshes.includes(m));
      this.gownParts = null;
    }
    const top = this.outfit as THREE.MeshPhysicalMaterial;
    const gown = l.gown ? FROST_GOWNS.find((g) => g.id === l.gown) : undefined;
    top.iridescence = gown ? gown.irid : 0;
    top.emissive.setHex(gown ? gown.sparkle : 0);
    top.emissiveMap = gown ? frostSparkleTexture() : null;
    top.emissiveIntensity = gown ? 0.3 : 1;
    top.needsUpdate = true;
    if (gown) {
      this.gownParts = buildGown(gown, this.hips, this.torso, this.head);
      this.meshes.push(...this.gownParts.meshes);
    }
    if (l.top === "veste" || l.top === "costume") {
      const jacket = new THREE.MeshStandardMaterial({ color: new THREE.Color(l.topColor).multiplyScalar(0.55), roughness: 0.6 });
      for (const s of [-1, 1]) add(this.styleG, new THREE.BoxGeometry(0.11, 0.42, 0.02), jacket, s * 0.13, 0.24, -0.13).rotation.z = s * 0.08;
      add(this.styleG, new THREE.BoxGeometry(0.1, 0.25, 0.01), new THREE.MeshStandardMaterial({ color: 0xf6f6f6 }), 0, 0.33, -0.135);
      if (l.top === "costume") add(this.styleG, new THREE.BoxGeometry(0.035, 0.22, 0.012), new THREE.MeshStandardMaterial({ color: 0x8a1f2a }), 0, 0.3, -0.142);
    }
    if (l.top === "sweat") add(this.styleG, new THREE.TorusGeometry(0.1, 0.035, 8, 20, Math.PI), top, 0, 0.56, 0.06).rotation.x = -0.4;
    if (l.top === "maillot") {
      const num = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: numTex(), transparent: true }));
      num.position.set(0, 0.32, 0.138);
      num.rotation.y = Math.PI;
      this.styleG.add(num);
      this.meshes.push(num);
    }
    if (!gown && (l.top === "robe" || l.top === "boubou")) {
      this.skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, l.top === "boubou" ? 0.36 : 0.3, l.top === "boubou" ? 0.95 : 0.55, 24, 1, true), top);
      (this.skirt.material as THREE.Material).side = THREE.DoubleSide;
      this.skirt.position.y = l.top === "boubou" ? -0.42 : -0.22;
      this.skirt.castShadow = true;
      this.hips.add(this.skirt);
      this.meshes.push(this.skirt);
      if (l.top === "boubou") for (const s of [-1, 1]) add(this.styleG, new THREE.BoxGeometry(0.06, 0.02, 0.24), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 0.8, roughness: 0.3 }), s * 0.05, 0.47, -0.12);
    }
    // ---- accessoires
    this.clear(this.accG);
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 1, roughness: 0.25 });
    if (l.acc.includes("lunettes"))
      for (const s of [-1, 1]) {
        add(this.accG, new THREE.TorusGeometry(0.025, 0.005, 6, 16), new THREE.MeshStandardMaterial({ color: 0x111111 }), s * 0.042, 0.155, -0.118);
        add(this.accG, new THREE.CircleGeometry(0.023, 16), new THREE.MeshStandardMaterial({ color: 0x0a0a14, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), s * 0.042, 0.155, -0.119);
      }
    if (l.acc.includes("couronne")) {
      add(this.accG, new THREE.CylinderGeometry(0.1, 0.095, 0.05, 20, 1, true), gold, 0, 0.3, 0.01);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        add(this.accG, new THREE.ConeGeometry(0.015, 0.05, 4), gold, Math.cos(a) * 0.1, 0.345, Math.sin(a) * 0.1 + 0.01);
      }
    }
    if (l.acc.includes("casquette")) {
      const capM = new THREE.MeshStandardMaterial({ color: l.topColor, roughness: 0.7 });
      add(this.accG, new THREE.SphereGeometry(0.135, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), capM, 0, 0.19, 0.01).scale.set(0.95, 0.85, 1.02);
      add(this.accG, new THREE.CylinderGeometry(0.09, 0.09, 0.01, 20, 1, false, 0, Math.PI), capM, 0, 0.2, -0.1).rotation.y = Math.PI / 2;
    }
    if (l.acc.includes("boucles")) for (const s of [-1, 1]) add(this.accG, new THREE.TorusGeometry(0.014, 0.004, 6, 12), gold, s * 0.118, 0.11, 0);
    if (l.acc.includes("barbe")) add(this.accG, new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), this.hairMat, 0, 0.1, -0.04).scale.set(1.05, 0.9, 0.9);
    if (l.acc.includes("collier")) add(this.styleG, new THREE.TorusGeometry(0.075, 0.008, 6, 24), gold, 0, 0.6, -0.02).rotation.x = Math.PI / 2 - 0.3;
    if (l.acc.includes("montre")) add(this.armL.lower, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), gold, 0, -0.26, 0);
    // nouveaux accessoires de la garde-robe
    if (l.acc.includes("chapeau")) {
      const felt = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 });
      add(this.accG, new THREE.CylinderGeometry(0.2, 0.2, 0.012, 28), felt, 0, 0.255, 0.01);
      add(this.accG, new THREE.CylinderGeometry(0.11, 0.115, 0.16, 24), felt, 0, 0.34, 0.01);
      add(this.accG, new THREE.CylinderGeometry(0.116, 0.116, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x8a1f2a }), 0, 0.28, 0.01);
    }
    if (l.acc.includes("tiare")) {
      add(this.accG, new THREE.TorusGeometry(0.11, 0.006, 6, 28, Math.PI), gold, 0, 0.24, 0.0).rotation.set(-0.35, 0, 0);
      for (let k = 0; k < 5; k++) add(this.accG, new THREE.OctahedronGeometry(0.014 + (k === 2 ? 0.01 : 0)), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x4a8aff, emissiveIntensity: 0.6, roughness: 0.05 }), Math.cos(Math.PI * (0.15 + k * 0.175)) * 0.11, 0.27 + Math.sin(Math.PI * (0.15 + k * 0.175)) * 0.03, -0.06);
    }
    if (l.acc.includes("noeud")) {
      const bow = new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.4 });
      for (const s of [-1, 1]) add(this.styleG, new THREE.ConeGeometry(0.025, 0.05, 4).rotateZ((s * Math.PI) / 2), bow, s * 0.026, 0.535, -0.1);
    }
    if (l.acc.includes("foulard")) add(this.styleG, new THREE.TorusGeometry(0.085, 0.028, 8, 20), new THREE.MeshStandardMaterial({ color: l.topColor ^ 0xffffff, roughness: 0.8 }), 0, 0.54, 0.0).rotation.x = Math.PI / 2 - 0.15;
    if (l.acc.includes("casque")) {
      const hp = new THREE.MeshStandardMaterial({ color: 0x1a1a22, metalness: 0.5, roughness: 0.3 });
      add(this.accG, new THREE.TorusGeometry(0.135, 0.012, 8, 24, Math.PI), hp, 0, 0.13, 0.0);
      for (const s of [-1, 1]) add(this.accG, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16).rotateZ(Math.PI / 2), hp, s * 0.13, 0.12, 0);
    }
    if (l.acc.includes("bandeau")) add(this.accG, new THREE.CylinderGeometry(0.13, 0.13, 0.035, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8304a, side: THREE.DoubleSide }), 0, 0.2, 0.01);
    if (l.acc.includes("bonnet")) {
      add(this.accG, new THREE.ConeGeometry(0.13, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0xc81a2a, roughness: 0.9 }), 0, 0.37, 0.03).rotation.x = 0.35;
      add(this.accG, new THREE.TorusGeometry(0.125, 0.025, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 0, 0.23, 0.01).rotation.x = Math.PI / 2;
      add(this.accG, new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, 0.49, 0.12);
    }
    if (l.acc.includes("citrouille")) add(this.accG, new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0x6a2000, emissiveIntensity: 0.6 }), 0.0, 0.33, 0.02).scale.set(1.2, 0.85, 1.2);
    // ---- morphologie
    const w = l.build === "fin" ? 0.9 : l.build === "costaud" ? 1.16 : 1;
    const h = Math.max(0.85, Math.min(1.12, l.height || 1));
    this.root.scale.set(w * h, h, w * h);
  }

  /** Animation procédurale : speed en m/s, airborne pour le saut. */
  /** matérialisation de la robe (plan de coupe qui monte) */
  setGownClip(plane: THREE.Plane | null) {
    for (const m of this.gownParts?.mats ?? []) {
      m.clippingPlanes = plane ? [plane] : null;
      m.needsUpdate = true;
    }
  }

  animate(dt: number, speed: number, airborne: boolean, sitting = false) {
    if (sitting) {
      this.legL.upper.rotation.x = this.legR.upper.rotation.x = Math.PI / 2;
      this.legL.lower.rotation.x = this.legR.lower.rotation.x = -Math.PI / 2;
      this.armL.upper.rotation.x = this.armR.upper.rotation.x = 0.3;
      this.armL.lower.rotation.x = this.armR.lower.rotation.x = 0.9;
      this.hips.position.y = 0.5;
      return;
    }
    this.hips.position.y = 0.95;
    if (this.gownParts) {
      this.gownT += dt;
      const cape = this.gownParts.cape;
      if (cape) cape.rotation.x = 0.06 + Math.min(0.55, speed * 0.05) + (airborne ? 0.35 : 0) + Math.sin(this.gownT * 1.7) * 0.025;
      const tex = frostSparkleTexture();
      tex.offset.set(Math.sin(this.gownT * 0.3) * 0.02, this.gownT * 0.006);
    }
    this.phase += dt * (2 + speed * 1.4);
    const amp = Math.min(1, speed / 6) * 0.75;
    const s = Math.sin(this.phase);
    if (airborne) {
      this.legL.upper.rotation.x = 0.6;
      this.legR.upper.rotation.x = -0.2;
      this.legL.lower.rotation.x = -0.9;
      this.legR.lower.rotation.x = -0.3;
      this.armL.upper.rotation.x = this.armR.upper.rotation.x = 0.5;
      this.armL.upper.rotation.z = 0.5;
      this.armR.upper.rotation.z = -0.5;
      return;
    }
    // respiration, transfert de poids, petits regards à l'arrêt ; clignement des yeux
    this.idleT += dt;
    const still = 1 - amp;
    const breathe = Math.sin(this.idleT * 1.6) * 0.012 * still;
    this.torso.scale.set(1 + breathe * 0.5, 1 + breathe, 1 + breathe);
    this.blinkT -= dt;
    const blink = this.blinkT < 0 ? Math.max(0, 1 - Math.abs(this.blinkT + 0.07) / 0.07) : 0;
    if (this.blinkT < -0.14) this.blinkT = 2.5 + Math.random() * 3.5;
    for (const lid of this.lids) lid.scale.y = 0.2 + blink * 0.85;
    // cycle de marche : flexion du genou au passage, balancier des bras, contre-rotation hanches / épaules
    const c = Math.cos(this.phase);
    this.legL.upper.rotation.x = s * amp * 0.9;
    this.legR.upper.rotation.x = -s * amp * 0.9;
    this.legL.lower.rotation.x = -Math.max(0, -s) * amp * 1.5 - Math.max(0, c) * amp * 0.2;
    this.legR.lower.rotation.x = -Math.max(0, s) * amp * 1.5 - Math.max(0, -c) * amp * 0.2;
    this.armL.upper.rotation.x = -s * amp * 0.75 + Math.sin(this.idleT * 0.7) * 0.015 * still;
    this.armR.upper.rotation.x = s * amp * 0.75 - Math.sin(this.idleT * 0.7) * 0.015 * still;
    this.armL.lower.rotation.x = 0.18 + amp * 0.35 + Math.max(0, -s) * amp * 0.3;
    this.armR.lower.rotation.x = 0.18 + amp * 0.35 + Math.max(0, s) * amp * 0.3;
    this.armL.upper.rotation.z = 0.09 + still * 0.02;
    this.armR.upper.rotation.z = -0.09 - still * 0.02;
    this.hips.rotation.y = -s * amp * 0.12;
    this.hips.rotation.z = c * amp * 0.035 + Math.sin(this.idleT * 0.35) * 0.015 * still;
    this.torso.rotation.y = s * amp * 0.2;
    this.torso.rotation.z = -c * amp * 0.03;
    this.torso.rotation.x = amp * 0.06;
    this.head.rotation.y = -s * amp * 0.08 + Math.sin(this.idleT * 0.23) * 0.18 * still;
    this.head.rotation.x = -amp * 0.05 + Math.sin(this.idleT * 0.31) * 0.03 * still;
    this.hips.position.y = 0.95 - 0.012 * amp + Math.abs(c) * amp * 0.045;
  }

  /** EMOTES : salut, danse, applaudir, révérence, victoire, salut militaire, muscles, rire. t = temps écoulé. */
  emote(id: string, t: number) {
    const A = this.armL,
      R = this.armR;
    const s = Math.sin(t * 6);
    this.legL.upper.rotation.x = this.legR.upper.rotation.x = 0;
    this.legL.lower.rotation.x = this.legR.lower.rotation.x = 0;
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.hips.position.y = 0.95;
    A.upper.rotation.set(0, 0, 0.08);
    R.upper.rotation.set(0, 0, -0.08);
    A.lower.rotation.x = R.lower.rotation.x = 0.2;
    switch (id) {
      case "wave":
        R.upper.rotation.set(0, 0, -2.6);
        R.lower.rotation.x = 0;
        R.lower.rotation.z = Math.sin(t * 9) * 0.5;
        this.head.rotation.z = 0.08;
        break;
      case "dance": {
        const b = Math.sin(t * 7);
        this.hips.position.y = 0.92 + Math.abs(b) * 0.06;
        this.torso.rotation.y = b * 0.35;
        this.torso.rotation.z = Math.sin(t * 3.5) * 0.12;
        A.upper.rotation.set(-1.2 + b * 0.6, 0, 0.6);
        R.upper.rotation.set(-1.2 - b * 0.6, 0, -0.6);
        A.lower.rotation.x = R.lower.rotation.x = 1.2;
        this.legL.upper.rotation.x = Math.max(0, b) * 0.6;
        this.legR.upper.rotation.x = Math.max(0, -b) * 0.6;
        this.legL.lower.rotation.x = -Math.max(0, b) * 0.8;
        this.legR.lower.rotation.x = -Math.max(0, -b) * 0.8;
        this.head.rotation.z = Math.sin(t * 7) * 0.1;
        break;
      }
      case "clap": {
        const c = Math.abs(Math.sin(t * 8));
        A.upper.rotation.set(-1.25, 0, -0.3 + c * 0.35);
        R.upper.rotation.set(-1.25, 0, 0.3 - c * 0.35);
        A.lower.rotation.x = R.lower.rotation.x = 0.35;
        break;
      }
      case "bow":
        this.torso.rotation.x = 0.7 * Math.min(1, t * 2);
        this.head.rotation.x = 0.2;
        R.upper.rotation.set(-0.6, 0, -0.2);
        R.lower.rotation.x = 1.4;
        A.upper.rotation.set(0.5, 0, 0.1);
        break;
      case "victory":
        A.upper.rotation.set(0, 0, 2.7 + s * 0.1);
        R.upper.rotation.set(0, 0, -2.7 - s * 0.1);
        A.lower.rotation.x = R.lower.rotation.x = 0;
        this.hips.position.y = 0.95 + Math.max(0, Math.sin(t * 5)) * 0.12;
        break;
      case "salute":
        R.upper.rotation.set(-1.4, 0, -1.1);
        R.lower.rotation.x = 2.1;
        this.head.rotation.x = -0.05;
        break;
      case "flex":
        A.upper.rotation.set(0, 0, 1.55);
        R.upper.rotation.set(0, 0, -1.55);
        A.lower.rotation.x = R.lower.rotation.x = 0;
        A.lower.rotation.z = 1.6 + s * 0.15;
        R.lower.rotation.z = -1.6 - s * 0.15;
        this.torso.rotation.y = Math.sin(t * 2) * 0.25;
        break;
      case "meditate":
        this.hips.position.y = 0.42;
        this.legL.upper.rotation.set(-1.45, 0, 0.9);
        this.legR.upper.rotation.set(-1.45, 0, -0.9);
        this.legL.lower.rotation.x = this.legR.lower.rotation.x = 2.3;
        A.upper.rotation.set(-0.35, 0, 0.35);
        R.upper.rotation.set(-0.35, 0, -0.35);
        A.lower.rotation.x = R.lower.rotation.x = 1.1;
        this.torso.scale.set(1, 1 + Math.sin(t * 1.2) * 0.015, 1);
        break;
      case "palm": {
        const k = Math.sin(t * 22);
        A.upper.rotation.set(-1.5 - Math.max(0, k) * 0.2, 0, 0.1);
        R.upper.rotation.set(-1.5 - Math.max(0, -k) * 0.2, 0, -0.1);
        A.lower.rotation.x = Math.max(0, -k) * 1.2;
        R.lower.rotation.x = Math.max(0, k) * 1.2;
        this.legL.upper.rotation.x = 0.5;
        this.legR.upper.rotation.x = -0.4;
        this.legL.lower.rotation.x = -0.4;
        this.hips.position.y = 0.86;
        this.torso.rotation.y = k * 0.25;
        break;
      }
      case "spin":
        A.upper.rotation.set(0, 0, 1.5);
        R.upper.rotation.set(0, 0, -1.5);
        A.lower.rotation.x = R.lower.rotation.x = 0;
        this.hips.position.y = 0.88;
        break;
      case "laugh":
        this.torso.rotation.x = -0.15 + Math.abs(Math.sin(t * 10)) * 0.2;
        this.head.rotation.x = -0.25;
        A.upper.rotation.set(-0.6, 0, 0.2);
        R.upper.rotation.set(-0.6, 0, -0.2);
        A.lower.rotation.x = R.lower.rotation.x = 1.6;
        break;
    }
  }

  /** Remet les membres à zéro après une emote. */
  clearEmote() {
    this.hips.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.torso.scale.set(1, 1, 1);
    this.legL.upper.rotation.set(0, 0, 0);
    this.legR.upper.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    for (const l of [this.armL, this.armR]) l.lower.rotation.z = 0;
  }

  // ------------------------------------------------------------ Œil Céleste et masque
  celestialOn = false;
  private veins: THREE.Group | null = null;
  private mask: THREE.Mesh | null = null;
  private irisSaved = 0;
  /** Œil Céleste : iris blanc nacré, veines saillantes autour des yeux. */
  celestial(on: boolean) {
    if (on === this.celestialOn) return;
    this.celestialOn = on;
    if (!this.veins) {
      this.veins = new THREE.Group();
      const vm = new THREE.MeshStandardMaterial({ color: 0x3a1430, roughness: 0.6, emissive: 0x2a0a20, emissiveIntensity: 0.4 });
      for (const s of [-1, 1])
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 1.3 - Math.PI * 0.15;
          const len = 0.018 + (k % 3) * 0.008;
          const v = new THREE.Mesh(new THREE.BoxGeometry(len, 0.0028, 0.004), vm);
          v.position.set(s * (0.042 + Math.cos(a) * 0.03), 0.155 + Math.sin(a) * 0.022, -0.104 + Math.abs(Math.cos(a)) * 0.006);
          v.rotation.z = s * a;
          this.veins.add(v);
        }
      this.head.add(this.veins);
    }
    this.veins.visible = on;
    if (on) {
      this.irisSaved = this.iris.color.getHex();
      this.iris.color.setHex(0xe9e6f5);
      this.iris.emissive.setHex(0x6a5a9a);
      this.iris.emissiveIntensity = 0.6;
    } else {
      this.iris.color.setHex(this.irisSaved || 0x3a2414);
      this.iris.emissive.setHex(0);
    }
  }
  /** Identité secrète : bandeau-masque sur les yeux. */
  setMask(on: boolean) {
    if (!this.mask && on) {
      this.mask = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.022, 8, 32, Math.PI * 1.1), new THREE.MeshStandardMaterial({ color: 0x0b0b12, roughness: 0.4, metalness: 0.3 }));
      this.mask.rotation.set(Math.PI / 2, 0, Math.PI * 0.95);
      this.mask.position.set(0, 0.157, 0);
      this.mask.scale.set(0.95, 1.05, 1.1);
      this.head.add(this.mask);
    }
    if (this.mask) this.mask.visible = on;
  }

  /** Bulle emoji au-dessus de la tête. */
  bubble(emoji: string) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const c = cv.getContext("2d")!;
    c.font = "96px serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(emoji, 64, 70);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    sp.scale.setScalar(0.6);
    sp.position.y = 2.15;
    this.root.add(sp);
    const t0 = performance.now();
    const tick = () => {
      const k = (performance.now() - t0) / 2500;
      sp.position.y = 2.15 + k * 0.5;
      sp.material.opacity = 1 - k;
      if (k < 1) requestAnimationFrame(tick);
      else {
        this.root.remove(sp);
        sp.material.map?.dispose();
        sp.material.dispose();
      }
    };
    requestAnimationFrame(tick);
  }

  /** Pose d'exposition (mannequin). */
  pose() {
    this.armL.upper.rotation.z = 0.25;
    this.armR.upper.rotation.z = -0.25;
    this.armL.lower.rotation.x = this.armR.lower.rotation.x = 0.15;
  }
}

let _num: THREE.Texture | null = null;
function numTex() {
  if (_num) return _num;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.font = "bold 52px Arial";
  g.textAlign = "center";
  g.fillText("10", 32, 50);
  _num = new THREE.CanvasTexture(c);
  return _num;
}

/** Avatars prêts à l'emploi (personnages originaux). */
export const PRESETS: { name: string; look: Look }[] = [
  { name: "Le Roi", look: { skin: 0x5a3a26, hair: "degrade", hairColor: 0x0d0d0d, top: "boubou", topColor: 0x1e3a8a, pants: 0x1e3a8a, shoes: 0x2a1a10, eyes: 0x2a1a10, build: "costaud", height: 1.06, acc: ["couronne", "barbe", "collier"] } },
  { name: "La Reine", look: { skin: 0x6b4630, hair: "chignon", hairColor: 0x120c08, top: "robe", topColor: 0x7a1f5a, pants: 0x6b4630, shoes: 0xd8b25a, eyes: 0x3a2414, build: "fin", height: 1.0, acc: ["couronne", "boucles", "collier"] } },
  { name: "Prince sportif", look: { skin: 0x7a5038, hair: "court", hairColor: 0x1a120c, top: "maillot", topColor: 0x1f8a4a, pants: 0xf0f0f0, shoes: 0xf0f0f0, eyes: 0x2a1a10, build: "normal", height: 1.02, acc: [] } },
  { name: "Princesse", look: { skin: 0x8a5a3a, hair: "tresses", hairColor: 0x0d0a08, top: "robe", topColor: 0xb46bff, pants: 0x8a5a3a, shoes: 0xf2c8d6, eyes: 0x3a2414, build: "fin", height: 0.96, acc: ["boucles", "collier"] } },
  { name: "Homme d'affaires", look: { skin: 0xc8946a, hair: "court", hairColor: 0x3a2414, top: "costume", topColor: 0x2a2e3a, pants: 0x1a1c24, shoes: 0x0b0b0f, eyes: 0x2a5a8a, build: "normal", height: 1.03, acc: ["montre"] } },
  { name: "Artiste", look: { skin: 0x4a2e1e, hair: "locks", hairColor: 0x2a1a10, top: "sweat", topColor: 0xd8a12a, pants: 0x2a3a5a, shoes: 0xc0392b, eyes: 0x2a1a10, build: "fin", height: 1.0, acc: ["lunettes"] } },
  { name: "Afro groove", look: { skin: 0x5a3a26, hair: "afro", hairColor: 0x0d0d0d, top: "veste", topColor: 0xc0392b, pants: 0x0d0d14, shoes: 0xf0f0f0, eyes: 0x2a1a10, build: "normal", height: 1.0, acc: ["collier"] } },
  { name: "Exploratrice", look: { skin: 0xe8b89a, hair: "queue", hairColor: 0x8a5a2a, top: "veste", topColor: 0x5a6a3a, pants: 0x4a3a2a, shoes: 0x3a2a1a, eyes: 0x2a7a4a, build: "fin", height: 0.98, acc: ["casquette"] } },
  { name: "Géant costaud", look: { skin: 0x3a2418, hair: "rase", hairColor: 0x0d0d0d, top: "tshirt", topColor: 0x111111, pants: 0x2a2a2a, shoes: 0x111111, eyes: 0x2a1a10, build: "costaud", height: 1.12, acc: ["barbe", "lunettes"] } },
  { name: "Étudiante", look: { skin: 0xd8a888, hair: "long", hairColor: 0x2a1a10, top: "sweat", topColor: 0x3fa8ff, pants: 0x1a2a4a, shoes: 0xf0f0f0, eyes: 0x3a2414, build: "fin", height: 0.95, acc: ["boucles"] } },
  { name: "Bouclé cool", look: { skin: 0x9a6a48, hair: "boucle", hairColor: 0x1a120c, top: "tshirt", topColor: 0xf0f0f0, pants: 0x3a5a8a, shoes: 0x111111, eyes: 0x2a1a10, build: "normal", height: 1.0, acc: ["montre"] } },
  { name: "Garde royal", look: { skin: 0x6b4630, hair: "rase", hairColor: 0x0d0d0d, top: "costume", topColor: 0x8a1f2a, pants: 0x0d0d14, shoes: 0x0b0b0f, eyes: 0x2a1a10, build: "costaud", height: 1.08, acc: [] } }
];

// ---------------------------------------------------------------- textures de détail (normal maps procédurales)
const _normals = new Map<string, THREE.Texture>();
function fabricNormal(kind: "knit" | "denim" | "skin") {
  const hit = _normals.get(kind);
  if (hit) return hit;
  const S = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  const img = c.createImageData(S, S);
  const h = (x: number, y: number) => {
    x = ((x % S) + S) % S;
    y = ((y % S) + S) % S;
    if (kind === "knit") return Math.sin((x / S) * Math.PI * 32) * 0.5 + Math.sin(((y + (Math.floor(x / 4) % 2) * 2) / S) * Math.PI * 48) * 0.35;
    if (kind === "denim") return Math.sin(((x + y) / S) * Math.PI * 40) * 0.6 + Math.sin(((x - y * 0.3) / S) * Math.PI * 12) * 0.2;
    return Math.sin(x * 1.7 + Math.sin(y * 0.9) * 2) * 0.15 + Math.sin(y * 2.3 + x * 0.4) * 0.12;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = h(x + 1, y) - h(x - 1, y),
        dy = h(x, y + 1) - h(x, y - 1);
      const n = new THREE.Vector3(-dx, -dy, 1).normalize();
      const o = (y * S + x) * 4;
      img.data[o] = (n.x * 0.5 + 0.5) * 255;
      img.data[o + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[o + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[o + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(kind === "skin" ? 3 : 6, kind === "skin" ? 3 : 6);
  _normals.set(kind, t);
  return t;
}
