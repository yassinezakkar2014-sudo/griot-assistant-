// ROBES DE GIVRE : collection originale de tenues tissées par la magie du givre (créations AISAM).
// Chaque robe : corsage irisé, jupe longue satinée + voile de givre scintillant, cape translucide,
// cristaux d'épaules et de décolleté, diadème de cristal.
import * as THREE from "three";
import type { Hair } from "./humanoid";

export interface FrostGown {
  id: string;
  name: string;
  icon: string;
  desc: string;
  bodice: number;
  skirt: number;
  veil: number;
  sparkle: number;
  irid: number;
  cape?: { color: number; length: number; opacity: number; train: number };
  /** longueur de la jupe (1 = jusqu'au sol) — 0.55 : manteau d'exploratrice */
  length: number;
  shoulders: boolean;
  tiara: boolean;
  hair?: Hair;
  hairColor?: number;
  pants?: number;
  shoes?: number;
}

export const FROST_GOWNS: FrostGown[] = [
  { id: "aube", name: "Aube de cristal", icon: "🌅", desc: "lilas et argent, cape de perle", bodice: 0xb9a6f2, skirt: 0xcfc2ff, veil: 0xf4f0ff, sparkle: 0xe6dcff, irid: 0.8, cape: { color: 0xf2eeff, length: 1.45, opacity: 0.42, train: 0.5 }, length: 1, shoulders: true, tiara: true, hair: "chignon" },
  { id: "nuit", name: "Nuit polaire", icon: "🌌", desc: "bleu nuit constellé d'étoiles, longue traîne", bodice: 0x1b2456, skirt: 0x18204c, veil: 0x3a4a9a, sparkle: 0xbfd4ff, irid: 0.5, cape: { color: 0x22306e, length: 1.75, opacity: 0.55, train: 1.1 }, length: 1, shoulders: false, tiara: true, hair: "long" },
  { id: "aurore", name: "Aurore irisée", icon: "🌈", desc: "turquoise aux reflets violets, voile d'aurore", bodice: 0x2fb8a8, skirt: 0x3fd0c0, veil: 0xb48cff, sparkle: 0xc8fff2, irid: 1, cape: { color: 0x9a7aff, length: 1.6, opacity: 0.38, train: 0.8 }, length: 1, shoulders: true, tiara: false, hair: "queue" },
  { id: "quartz", name: "Quartz rose", icon: "🌸", desc: "glace rose et fils d'or, diadème de cristal", bodice: 0xf0a0c4, skirt: 0xf7bfd8, veil: 0xffe6f2, sparkle: 0xffe0b0, irid: 0.6, length: 1, shoulders: false, tiara: true, hair: "boucle" },
  { id: "argent", name: "Flocon d'argent", icon: "🤍", desc: "blanc argenté satiné, col de cristaux, grande cape", bodice: 0xdfe6ef, skirt: 0xeef2f8, veil: 0xffffff, sparkle: 0xffffff, irid: 0.4, cape: { color: 0xe6eef8, length: 1.8, opacity: 0.35, train: 1.2 }, length: 1, shoulders: true, tiara: true, hair: "long" },
  { id: "emeraude", name: "Émeraude givrée", icon: "💚", desc: "vert émeraude givré, cape menthe", bodice: 0x157a5e, skirt: 0x1d8f6e, veil: 0x9ff0d4, sparkle: 0xd6fff0, irid: 0.7, cape: { color: 0x8fe8c8, length: 1.5, opacity: 0.4, train: 0.6 }, length: 1, shoulders: false, tiara: true, hair: "tresses" },
  { id: "glaciers", name: "Souveraine des glaciers", icon: "👑", desc: "cyan profond et or, traîne royale", bodice: 0x0b6f98, skirt: 0x0f83b0, veil: 0x8fd8ff, sparkle: 0xffe08a, irid: 0.6, cape: { color: 0x5ec0f0, length: 1.9, opacity: 0.5, train: 1.4 }, length: 1, shoulders: true, tiara: true, hair: "chignon" },
  { id: "exploratrice", name: "Exploratrice du givre", icon: "🧭", desc: "long manteau lavande, pantalon et bottes", bodice: 0x8f86b8, skirt: 0xa59cd0, veil: 0xdcd6f5, sparkle: 0xeae6ff, irid: 0.3, length: 0.55, shoulders: false, tiara: false, pants: 0x1c2140, shoes: 0x2a2440 }
];

let sparkleTex: THREE.CanvasTexture | null = null;
/** Paillettes de givre : points et petites étoiles à 6 branches sur fond noir (sert de carte d'émission). */
export function frostSparkleTexture() {
  if (sparkleTex) return sparkleTex;
  const S = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#000";
  c.fillRect(0, 0, S, S);
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * S,
      y = Math.random() * S,
      r = Math.random() < 0.9 ? 0.5 + Math.random() * 0.9 : 1.5 + Math.random() * 1.5;
    c.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "rgba(255,255,255,0.9)";
  c.lineWidth = 0.8;
  for (let i = 0; i < 34; i++) {
    const x = Math.random() * S,
      y = Math.random() * S,
      r = 2 + Math.random() * 4;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI;
      c.beginPath();
      c.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r);
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      c.stroke();
    }
  }
  sparkleTex = new THREE.CanvasTexture(cv);
  sparkleTex.wrapS = sparkleTex.wrapT = THREE.RepeatWrapping;
  sparkleTex.repeat.set(3, 3);
  sparkleTex.colorSpace = THREE.SRGBColorSpace;
  return sparkleTex;
}

const crystalGeo = new THREE.OctahedronGeometry(1, 0);

export interface GownParts {
  meshes: THREE.Mesh[];
  mats: THREE.Material[];
  cape: THREE.Mesh | null;
}

/** Construit la robe sur les groupes du personnage (hanches, torse, tête). Avant du personnage = -Z. */
export function buildGown(def: FrostGown, hips: THREE.Group, torso: THREE.Group, head: THREE.Group): GownParts {
  const tex = frostSparkleTexture();
  const meshes: THREE.Mesh[] = [];
  const mats: THREE.Material[] = [];
  const mk = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D) => {
    const me = new THREE.Mesh(geo, m);
    me.castShadow = true;
    parent.add(me);
    meshes.push(me);
    return me;
  };
  // jupe : satin (dessous) + voile de givre scintillant (dessus)
  const L = def.length;
  const prof: THREE.Vector2[] = [];
  const pts: [number, number][] = [[0.165, 0.07], [0.19, -0.02], [0.23, -0.2], [0.29, -0.42], [0.36, -0.64], [0.44, -0.86], [0.47, -0.935]];
  for (const [r, y] of pts) prof.push(new THREE.Vector2(L < 1 ? 0.165 + (r - 0.165) * 0.55 : r, y * (L < 1 ? L : 1)));
  const satin = new THREE.MeshPhysicalMaterial({ color: def.skirt, roughness: 0.32, metalness: 0.05, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(def.sparkle), clearcoat: 0.5, clearcoatRoughness: 0.2, iridescence: def.irid, iridescenceIOR: 1.35, emissive: new THREE.Color(def.sparkle), emissiveMap: tex, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  mats.push(satin);
  mk(new THREE.LatheGeometry(prof, 48), satin, hips);
  const veilProf = prof.map((p, i) => new THREE.Vector2(p.x * 1.05 + (i ? 0.012 : 0), p.y - (i === prof.length - 1 ? 0.005 : 0)));
  const veil = new THREE.MeshPhysicalMaterial({ color: def.veil, roughness: 0.15, transparent: true, opacity: 0.38, depthWrite: false, iridescence: def.irid, emissive: new THREE.Color(def.sparkle), emissiveMap: tex, emissiveIntensity: 1.1, side: THREE.DoubleSide });
  mats.push(veil);
  mk(new THREE.LatheGeometry(veilProf, 48), veil, hips);
  // ceinture de cristal
  const gem = new THREE.MeshPhysicalMaterial({ color: 0xeaf8ff, roughness: 0.02, metalness: 0.1, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6, emissive: new THREE.Color(def.sparkle), emissiveIntensity: 0.5, transparent: true, opacity: 0.92 });
  mats.push(gem);
  const belt = mk(new THREE.TorusGeometry(0.178, 0.012, 8, 40), gem, hips);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.06;
  // décolleté : rivière de cristaux
  for (let k = 0; k < 9; k++) {
    const a = -0.9 + (k / 8) * 1.8;
    const g = mk(crystalGeo, gem, torso);
    g.scale.set(0.012, 0.02, 0.012);
    g.position.set(Math.sin(a) * 0.11, 0.5 - Math.cos(a) * 0.05, -0.125 + Math.abs(a) * 0.03);
  }
  // cristaux d'épaules
  if (def.shoulders)
    for (const s of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const g = mk(crystalGeo, gem, torso);
        g.scale.set(0.018, 0.05 - k * 0.007, 0.018);
        g.position.set(s * (0.2 + k * 0.025), 0.53 + k * 0.012, -0.02 + (k % 2) * 0.03);
        g.rotation.z = s * (0.5 + k * 0.25);
      }
  // diadème de cristal
  if (def.tiara)
    for (let k = 0; k < 7; k++) {
      const a = -0.75 + (k / 6) * 1.5;
      const g = mk(crystalGeo, gem, head);
      const h = k === 3 ? 0.05 : 0.025 + (3 - Math.abs(k - 3)) * 0.006;
      g.scale.set(0.012, h, 0.012);
      g.position.set(Math.sin(a) * 0.115, 0.205 + h * 0.6, -Math.cos(a) * 0.1 + 0.02);
      g.rotation.x = -0.25;
    }
  // cape translucide (accrochée aux épaules, s'évase jusqu'à la traîne)
  let cape: THREE.Mesh | null = null;
  if (def.cape) {
    const C = def.cape;
    const geo = new THREE.PlaneGeometry(0.5, C.length, 8, 18);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i);
      const t = (C.length / 2 - y) / C.length; // 0 = épaules, 1 = bas
      const widen = 1 + t * 1.3;
      const curl = Math.cos((x / 0.25) * Math.PI * 0.5);
      pos.setXYZ(i, x * widen, -t * C.length, 0.11 + t * t * C.train + t * 0.08 - curl * 0.03 * t);
    }
    geo.computeVertexNormals();
    const cm = new THREE.MeshPhysicalMaterial({ color: C.color, roughness: 0.2, transparent: true, opacity: C.opacity, depthWrite: false, side: THREE.DoubleSide, iridescence: def.irid, emissive: new THREE.Color(def.sparkle), emissiveMap: tex, emissiveIntensity: 1.3, sheen: 1, sheenColor: new THREE.Color(def.sparkle) });
    mats.push(cm);
    cape = mk(geo, cm, torso);
    cape.position.y = 0.55;
    cape.castShadow = false;
  }
  return { meshes, mats, cape };
}
