// LE REMPART DES MARÉES (création originale AISAM) : n'importe où près de la mer, une vague géante se lève au large
// et fonce vers toi. Tends les mains (G ou ❄️) : la mer gèle sous tes pieds, le givre remonte la vague,
// qui se fige en un immense rempart de cristal… avec un escalier de glace pour grimper jusqu'à sa crête.
import * as THREE from "three";
import { G, bus, clamp } from "../core";
import { SEA } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const W = 300; // largeur de la vague
const H = 42; // hauteur de la crête
const RISE = 0.42; // hauteur d'une marche
const BACK = 140; // longueur du dos

/** facteur de hauteur le long de la vague (plein au centre, s'abaisse sur les bords) */
function hf(lat: number) {
  const a = Math.abs(lat);
  return (1 - 0.85 * sstep(W * 0.3, W * 0.5, a)) * (1 + 0.07 * Math.sin(lat * 0.031 + 1) * sstep(40, 90, a));
}
/** dos de la vague : de la crête (z = 8) jusqu'au large */
const yBack = (z: number) => H * Math.pow(clamp(1 - (z - 8) / (BACK - 8), 0, 1), 1.3);

/** profil en coupe (z vers le large, y) : dos → crête → rouleau qui s'enroule → creux → pied de la face */
function crossSection() {
  const P: THREE.Vector2[] = [];
  for (let z = BACK; z > 10; z -= 8) P.push(new THREE.Vector2(z, yBack(z)));
  P.push(new THREE.Vector2(8, H), new THREE.Vector2(-4, H + 1.2), new THREE.Vector2(-13, H - 4), new THREE.Vector2(-15, H - 11), new THREE.Vector2(-10, H - 17), new THREE.Vector2(-3, H - 19), new THREE.Vector2(-1, H - 26), new THREE.Vector2(-2.5, H - 34), new THREE.Vector2(-1, 6), new THREE.Vector2(0, 0));
  const c = new THREE.SplineCurve(P);
  return c.getSpacedPoints(110);
}

function frostTex() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#cfe9fb";
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(255,255,255,${Math.random() * 0.2})`;
    c.fillRect(Math.random() * 506, Math.random() * 506, 2 + Math.random() * 6, 2 + Math.random() * 6);
  }
  c.lineCap = "round";
  // fissures dessinées 9 fois (décalées de ±512) : la texture se raccorde sans couture
  for (let i = 0; i < 90; i++) {
    let x = Math.random() * 512,
      y = Math.random() * 512,
      a = Math.random() * 6.28;
    const pts: [number, number][] = [[x, y]];
    for (let k = 0; k < 10; k++) {
      a += rnd(-0.7, 0.7);
      x += Math.cos(a) * rnd(6, 22);
      y += Math.sin(a) * rnd(6, 22);
      pts.push([x, y]);
    }
    c.strokeStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "120,180,230"},${0.2 + Math.random() * 0.35})`;
    c.lineWidth = 0.6 + Math.random() * 1.6;
    for (const ox of [-512, 0, 512])
      for (const oy of [-512, 0, 512]) {
        c.beginPath();
        pts.forEach(([px, py], k) => (k ? c.lineTo(px + ox, py + oy) : c.moveTo(px + ox, py + oy)));
        c.stroke();
      }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

type Phase = "idle" | "rise" | "run" | "freeze" | "frozen" | "melt";

export class TideRampart {
  phase: Phase = "idle";
  private t = 0;
  private T = 0;
  private wave!: THREE.Mesh;
  private waveMat!: THREE.MeshPhysicalMaterial;
  private U = {
    uT: { value: 0 },
    uFrz: { value: -10 },
    uHit: { value: V3() },
    uMelt: { value: 0 }
  };
  private sheet!: THREE.Mesh;
  private sheetU = { uFrom: { value: V3() }, uR: { value: 0 }, uMelt: { value: 0 } };
  private spray!: THREE.Points;
  private sprayBase!: Float32Array;
  private stairs!: THREE.InstancedMesh;
  private spikes!: THREE.InstancedMesh;
  private crest!: THREE.InstancedMesh;
  private spikeM: THREE.Matrix4[] = [];
  private crestM: THREE.Matrix4[] = [];
  private stairM: THREE.Matrix4[] = [];
  private bodies: { enabled: boolean }[] = [];
  private beam!: THREE.Points;
  private bp = new Float32Array(0);
  private bv = new Float32Array(0);
  private bl = new Float32Array(0);
  private bi = 0;
  // repère : base = joueur au lancement, (axis, sgn) = direction du large
  private base = V3();
  private axis: "x" | "z" = "x";
  private sgn = 1;
  private d = 0; // distance joueur → pied de la vague
  private dStop = 60;
  private dShore = 0;
  private speed = 0;
  private iceMat!: THREE.MeshPhysicalMaterial;

  private at(d: number, y: number, lat: number) {
    const b = this.base;
    return this.axis === "x" ? V3(b.x + this.sgn * d, y, b.z + lat) : V3(b.x + lat, y, b.z + this.sgn * d);
  }
  private seaDir() {
    return this.axis === "x" ? V3(this.sgn, 0, 0) : V3(0, 0, this.sgn);
  }
  private boxAlong(d0: number, d1: number, y0: number, y1: number, l0: number, l1: number) {
    const a = this.at(Math.min(d0, d1), y0, l0),
      b = this.at(Math.max(d0, d1), y1, l1);
    this.bodies.push(G.physics.addBox(V3(Math.min(a.x, b.x), y0, Math.min(a.z, b.z)), V3(Math.max(a.x, b.x), y1, Math.max(a.z, b.z)), "ice"));
  }

  build() {
    // ---------- la vague : un ruban (coupe × largeur)
    const prof = crossSection();
    const NV = 120;
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (let i = 0; i < prof.length; i++)
      for (let j = 0; j <= NV; j++) {
        const lat = (j / NV - 0.5) * W;
        const f = hf(lat);
        const p = prof[i];
        // sur les bords, le rouleau s'aplatit et recule
        const zz = p.x * (p.x < 0 ? f : 1) + (1 - f) * 20;
        pos.push(lat, p.y * f, zz);
        uv.push(j / NV * 12, i / prof.length * 6);
      }
    for (let i = 0; i < prof.length - 1; i++)
      for (let j = 0; j < NV; j++) {
        const a = i * (NV + 1) + j,
          b = a + NV + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ft = frostTex();
    this.waveMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.08, side: THREE.DoubleSide, transparent: true, opacity: 0.94, iridescence: 0.3, envMapIntensity: 0.8 });
    const U = this.U;
    this.waveMat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, { uFrost: { value: ft } });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uT, uFrz; uniform vec3 uHit; varying vec3 vWp; varying float vFz;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vec4 w0 = modelMatrix * vec4(transformed, 1.0);
           float fz = smoothstep(uFrz, uFrz - 9.0, distance(w0.xyz, uHit));
           float rip = sin(w0.x * 0.19 + uT * 2.1) * cos(w0.z * 0.16 - uT * 1.6) + 0.6 * sin((w0.x - w0.z) * 0.43 + uT * 3.3) + 0.25 * sin((w0.x + w0.z) * 1.3 + uT * 5.0);
           transformed += objectNormal * rip * 0.85 * (1.0 - fz) * smoothstep(0.0, 4.0, transformed.y);
           vFz = fz; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uT, uFrz, uMelt; uniform vec3 uHit; uniform sampler2D uFrost; varying vec3 vWp; varying float vFz;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           float hh = clamp((vWp.y - ${SEA.toFixed(1)}) / ${H.toFixed(1)}, 0.0, 1.0);
           vec3 water = mix(vec3(0.02, 0.16, 0.26), vec3(0.08, 0.52, 0.62), pow(hh, 1.4));
           float foam = smoothstep(0.86, 1.0, hh) * (0.55 + 0.45 * sin(vWp.x * 0.9 + uT * 4.0) * sin(vWp.z * 0.7 - uT * 3.0));
           water = mix(water, vec3(0.92, 0.97, 1.0), foam * 0.8);
           vec3 fr = texture2D(uFrost, vec2(vWp.x + vWp.z, vWp.y) * 0.021).rgb;
           vec3 ice = mix(vec3(0.06, 0.26, 0.55), vec3(0.5, 0.78, 0.98), pow(hh, 1.1)) * (0.8 + 0.3 * fr.r);
           diffuseColor.rgb = mix(water, ice, vFz);
           diffuseColor.a *= 1.0 - uMelt;`
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(0.06, 0.18, vFz);")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
           float dd = distance(vWp, uHit);
           float front = smoothstep(uFrz - 14.0, uFrz, dd) * step(dd, uFrz) * step(0.5, uFrz);
           float vein = smoothstep(0.9, 1.0, texture2D(uFrost, vec2(vWp.x - vWp.z, vWp.y) * 0.013 + 0.37).r) + 0.6 * smoothstep(0.92, 1.0, texture2D(uFrost, vec2(vWp.x + vWp.z, vWp.y) * 0.05).r);
           float rim = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.5);
           totalEmissiveRadiance += vec3(0.6, 0.9, 1.0) * front * 2.2 + vec3(0.55, 0.85, 1.0) * vein * vFz * 1.3 + mix(vec3(0.05, 0.35, 0.45), vec3(0.55, 0.8, 1.0), vFz) * rim * 0.7;`
        );
    };
    this.waveMat.customProgramCacheKey = () => "tidewall";
    this.wave = new THREE.Mesh(g, this.waveMat);
    this.wave.visible = false;
    this.wave.castShadow = true;
    this.wave.frustumCulled = false;
    G.scene.add(this.wave);

    // ---------- l'embrun du rouleau (gèle sur place)
    const NS = 2600;
    this.sprayBase = new Float32Array(NS * 4);
    const sp = new Float32Array(NS * 3);
    for (let i = 0; i < NS; i++) {
      const lat = rnd(-0.42, 0.42) * W;
      const k = Math.random();
      this.sprayBase.set([lat, H * hf(lat) - 2 + rnd(-3, 5) + k * 6, -14 * hf(lat) + rnd(-4, 10), Math.random() * 6.28], i * 4);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.spray = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xeefcff, size: 1.1, transparent: true, opacity: 0.75, depthWrite: false, map: dot(), blending: THREE.AdditiveBlending }));
    this.spray.frustumCulled = false;
    this.wave.add(this.spray);

    // ---------- la banquise qui s'étend depuis tes pieds
    const sm = new THREE.MeshPhysicalMaterial({ map: ft, color: 0xe6f4ff, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x2a6a9a, emissiveIntensity: 0.12, transparent: true });
    const SU = this.sheetU;
    sm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, SU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp2;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n vWp2 = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uFrom; uniform float uR, uMelt; varying vec3 vWp2;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
           float d2 = distance(vWp2.xz, uFrom.xz);
           float n2 = sin(atan(vWp2.z - uFrom.z, vWp2.x - uFrom.x) * 23.0) * 4.0 + sin(d2 * 0.3) * 2.0;
           if (d2 > uR + n2) discard;
           diffuseColor.a = (1.0 - uMelt) * (0.82 + 0.18 * smoothstep(uR - 30.0, uR - 2.0, d2));`
        )
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.6, 0.9, 1.0) * smoothstep(uR - 6.0, uR, distance(vWp2.xz, uFrom.xz)) * 1.6;");
    };
    sm.customProgramCacheKey = () => "tidesheet";
    ft.repeat.set(30, 30);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sm);
    this.sheet.rotation.x = -Math.PI / 2;
    this.sheet.visible = false;
    this.sheet.receiveShadow = true;
    G.scene.add(this.sheet);

    // ---------- escalier, gerbe d'impact, couronne de pointes
    this.iceMat = new THREE.MeshPhysicalMaterial({ color: 0xd8ecff, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, flatShading: true, emissive: 0x3a78c0, emissiveIntensity: 0.3, iridescence: 0.6 });
    this.stairs = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), this.iceMat, 130);
    const spikeG = new THREE.ConeGeometry(1, 1, 6);
    spikeG.translate(0, 0.5, 0);
    this.spikes = new THREE.InstancedMesh(spikeG, this.iceMat, 70);
    this.crest = new THREE.InstancedMesh(spikeG, this.iceMat, 160);
    for (const m of [this.stairs, this.spikes, this.crest]) {
      m.count = 0;
      m.castShadow = true;
      m.frustumCulled = false;
      G.scene.add(m);
    }
    // ---------- le flot de givre qui jaillit des mains
    const NB = 1500;
    this.bp = new Float32Array(NB * 3).fill(-99999);
    this.bv = new Float32Array(NB * 3);
    this.bl = new Float32Array(NB);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(this.bp, 3));
    this.beam = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xbfefff, size: 0.5, map: dot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.beam.frustumCulled = false;
    G.scene.add(this.beam);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  private emit(p: THREE.Vector3, v: THREE.Vector3, life: number) {
    const k = this.bi;
    this.bi = (this.bi + 1) % this.bl.length;
    this.bp.set([p.x, p.y, p.z], k * 3);
    this.bv.set([v.x, v.y, v.z], k * 3);
    this.bl[k] = life;
  }

  get active() {
    return this.phase !== "idle";
  }

  /** lance la scène : cherche la mer autour du joueur (4 directions) */
  start(): string {
    if (this.phase === "frozen") return "🧊 Le rempart est déjà dressé : grimpe l'escalier de glace ! (dis « fais fondre le rempart » pour en refaire un)";
    if (this.active) return "🌊 La vague arrive déjà !";
    if (G.mode !== "foot") return "Descends d'abord de ton véhicule pour affronter la vague.";
    const p = G.player.position;
    let best: { axis: "x" | "z"; sgn: number; d0: number; sc: number } | null = null;
    for (const axis of ["x", "z"] as const)
      for (const sgn of [1, -1]) {
        const tx = (d: number) => p.x + (axis === "x" ? sgn * d : 0),
          tz = (d: number) => p.z + (axis === "z" ? sgn * d : 0);
        let d0 = -1;
        for (let d = 0; d <= 260; d += 5)
          if (G.physics.terrain(tx(d), tz(d)) < SEA - 0.5) {
            d0 = d;
            break;
          }
        if (d0 < 0) continue;
        let sea = 0,
          n = 0;
        for (let d = d0; d <= d0 + 650; d += 25) {
          n++;
          for (const l of [-90, 0, 90]) {
            const x = tx(d) + (axis === "z" ? l : 0),
              z = tz(d) + (axis === "x" ? l : 0);
            if (G.physics.terrain(x, z) < SEA - 1) sea += 1 / 3;
          }
        }
        const sc = sea / n - d0 / 2000;
        if (sea / n > 0.8 && (!best || sc > best.sc)) best = { axis, sgn, d0, sc };
      }
    if (!best) return "🌊 Il faut être au bord de la mer (moins de 250 m de la pleine mer) pour lever la vague. Essaie la plage, la marina ou le large !";
    this.axis = best.axis;
    this.sgn = best.sgn;
    this.base.copy(p);
    this.base.y = SEA;
    this.dShore = best.d0;
    this.dStop = Math.max(55, best.d0 + 45);
    this.d = this.dStop + 420;
    this.speed = 0;
    this.phase = "rise";
    this.t = 0;
    this.U.uFrz.value = -10;
    this.U.uMelt.value = 0;
    this.sheetU.uMelt.value = 0;
    this.sheetU.uR.value = 0;
    this.wave.visible = true;
    this.spray.visible = true;
    (this.spray.material as THREE.PointsMaterial).color.setHex(0xeefcff);
    this.place();
    this.wave.scale.set(1, 0.02, 1);
    // dans l'eau : la magie du givre s'éveille et la mer gèle sous tes pas (comme une course sur les flots)
    const fr = (G as any).frost;
    if (fr && G.physics.terrain(p.x, p.z) < SEA - 0.3) {
      if (!fr.on) fr.toggle(true);
      if (!fr.walk) fr.toggleWalk();
    }
    // le joueur se tourne vers le large
    const dir = this.seaDir();
    G.player.yaw = Math.atan2(-dir.x, -dir.z);
    bus.emit("toast", { text: "🌊 La mer se retire… UNE VAGUE GIGANTESQUE se lève au large ! Quand elle approche : G (ou ❄️) pour la geler !", kind: "warn" });
    G.audio.tone(45, 5, "sawtooth", 0.07, 32);
    bus.emit("shake", 0.5);
    return "🌊 Le Rempart des marées commence : fais face à la vague et tends les mains (G) !";
  }

  private place() {
    const p = this.at(this.d, SEA - 0.4, 0);
    this.wave.position.copy(p);
    const dir = this.seaDir();
    this.wave.rotation.y = Math.atan2(dir.x, dir.z);
  }

  /** tendre les mains : gèle la vague là où elle est */
  freeze(): string {
    if (this.phase === "rise" || this.phase === "run") {
      this.phase = "freeze";
      this.t = 0;
      this.U.uHit.value.copy(this.at(this.d - 1, SEA + 3, 0));
      this.sheetU.uFrom.value.copy(G.player.position);
      const mid = (Math.max(0, this.dShore - 30) + this.d + BACK + 60) / 2;
      const len = this.d + BACK + 60 - Math.max(0, this.dShore - 30);
      this.sheet.position.copy(this.at(mid, SEA + 0.07, 0));
      this.sheet.scale.set(this.axis === "x" ? len : W, this.axis === "x" ? W : len, 1);
      this.sheet.visible = true;
      // la mer gèle tout de suite sous tes pieds
      this.boxAlong(Math.max(0, this.dShore - 30), this.d + BACK + 60, SEA - 3, SEA + 0.07, -W / 2, W / 2);
      const pp = G.player.position;
      if (pp.y < SEA + 0.07) G.player.teleport(V3(pp.x, SEA + 0.08, pp.z), G.player.yaw);
      G.player.pose("palm");
      G.audio.whoosh(1.6, 2500, 600, 0.25);
      [1318, 1760, 2349, 2637].forEach((q, i) => setTimeout(() => G.audio.tone(q, 0.5, "triangle", 0.06), 120 + i * 90));
      setTimeout(() => (G.audio.tone(90, 1.2, "square", 0.08, 40), bus.emit("shake", 1)), 700);
      (G as any).camHook = (dt: number) => this.cam(dt);
      return "❄️ Tu tends les mains… la mer gèle, et le givre monte à l'assaut de la vague !";
    }
    if (this.phase === "frozen") return "🧊 Déjà gelée !";
    return this.start();
  }

  melt(): string {
    if (this.phase !== "frozen" && this.phase !== "freeze") return "Il n'y a pas de rempart à faire fondre.";
    this.phase = "melt";
    this.t = 0;
    for (const b of this.bodies) b.enabled = false;
    this.bodies = [];
    if ((G as any).camHook === this.camFn) (G as any).camHook = null;
    G.audio.whoosh(3, 800, 200, 0.12);
    return "💧 Le rempart fond doucement et rend la vague à l'océan.";
  }

  private camFn: ((dt: number) => void) | null = null;
  private cam(_dt: number) {
    this.camFn = (G as any).camHook;
    if (this.phase !== "freeze" || this.t > 5.2) {
      if ((G as any).camHook === this.camFn) (G as any).camHook = null;
      return;
    }
    // plan de côté, bas : le joueur minuscule face au mur d'eau qui se fige
    const k = this.t / 5.2;
    const pp = G.player.position;
    const side = this.axis === "x" ? V3(0, 0, 1) : V3(1, 0, 0);
    const toSea = this.seaDir();
    const cam = G.camera;
    cam.position.copy(pp).addScaledVector(toSea, -16 + k * 8).addScaledVector(side, 14 - k * 22).add(V3(0, 2.2 + k * 3, 0));
    const look = pp.clone().addScaledVector(toSea, 20 + k * 20).add(V3(0, 6 + k * 14, 0));
    cam.lookAt(look);
  }

  private update(dt: number) {
    // particules du flot de givre
    for (let k = 0; k < this.bl.length; k++) {
      if (this.bl[k] <= 0) continue;
      this.bl[k] -= dt;
      if (this.bl[k] <= 0) {
        this.bp[k * 3 + 1] = -99999;
        continue;
      }
      for (let a = 0; a < 3; a++) this.bp[k * 3 + a] += this.bv[k * 3 + a] * dt;
    }
    (this.beam.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    if (this.phase === "idle") return;
    this.t += dt;
    this.T += dt;
    this.U.uT.value = this.T;
    const inp = G.input;
    if ((this.phase === "rise" || this.phase === "run") && G.mode === "foot" && inp.hit("KeyG")) bus.emit("toast", { text: this.freeze() });

    if (this.phase === "rise") {
      const k = clamp(this.t / 5, 0, 1);
      this.wave.scale.y = 0.02 + k * k * 0.98;
      if (Math.random() < dt * 3) bus.emit("shake", 0.15 + k * 0.2);
      if (k >= 1) {
        this.phase = "run";
        this.t = 0;
        G.audio.whoosh(4, 80, 400, 0.12);
      }
    } else if (this.phase === "run") {
      this.speed = Math.min(48, this.speed + dt * 30);
      this.d = Math.max(this.dStop, this.d - this.speed * dt);
      this.place();
      this.wave.scale.y = 1 + Math.sin(this.t * 1.7) * 0.025;
      if (Math.random() < dt * 4) bus.emit("shake", 0.2 + 0.5 * (1 - (this.d - this.dStop) / 420));
      if (Math.random() < dt * 0.8) G.audio.whoosh(2, 90, 300, 0.1);
      if (this.d <= this.dStop + 0.01) {
        bus.emit("toast", { text: "❄️ Au dernier moment, ta magie jaillit toute seule !" });
        bus.emit("toast", { text: this.freeze() });
      }
    } else if (this.phase === "freeze") {
      // la vague freine, gonfle, puis se fige pendant que le givre la remonte
      this.speed = Math.max(0, this.speed - dt * 70);
      if (this.d > this.dStop * 0.6) this.d -= this.speed * dt;
      this.place();
      this.U.uHit.value.copy(this.at(this.d - 1, SEA + 3, 0));
      const k = clamp(this.t / 3.4, 0, 1);
      this.U.uFrz.value = -5 + Math.pow(k, 1.3) * 420;
      this.sheetU.uR.value = Math.min(this.d + BACK + 80, this.t * 95);
      this.wave.scale.y = 1 + 0.04 * Math.sin(Math.min(1, this.t / 0.8) * Math.PI);
      // flot de cristaux depuis les mains vers le pied de la vague
      if (this.t < 2.2) {
        const hand = G.player.position.clone().add(V3(0, 1.3, 0)).addScaledVector(G.player.forward(), 0.5);
        const tgt = this.U.uHit.value;
        for (let i = 0; i < 260 * dt; i++) {
          const v = tgt.clone().add(V3(rnd(-6, 6), rnd(-2, 8), rnd(-6, 6))).sub(hand);
          const life = v.length() / 70;
          this.emit(hand.clone().add(V3(rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2))), v.normalize().multiplyScalar(70), life);
        }
      }
      if (this.t > 0.55 && this.spikes.count === 0) this.layIce();
      this.growIce(this.t);
      if (this.t > 5.5) this.settle();
    } else if (this.phase === "frozen") {
      if (this.t > 420) bus.emit("toast", { text: this.melt() });
    } else if (this.phase === "melt") {
      const k = clamp(this.t / 9, 0, 1);
      this.U.uMelt.value = k;
      this.sheetU.uMelt.value = k;
      this.wave.scale.y = 1 - k * 0.9;
      this.iceMat.opacity = 0.9 * (1 - k);
      (this.spray.material as THREE.PointsMaterial).opacity = 0.75 * (1 - k);
      if (k >= 1) {
        this.phase = "idle";
        this.wave.visible = this.sheet.visible = false;
        this.stairs.count = this.spikes.count = this.crest.count = 0;
        this.iceMat.opacity = 0.9;
        (this.spray.material as THREE.PointsMaterial).opacity = 0.75;
      }
    }
    // embrun : bouillonne tant que l'eau vit, se fige quand le givre l'atteint
    if (this.phase === "rise" || this.phase === "run" || this.phase === "freeze") {
      const a = this.spray.geometry.attributes.position as THREE.BufferAttribute;
      const frozenAll = this.phase === "freeze" && this.t > 2.2;
      if (!frozenAll) {
        const s = this.sprayBase;
        for (let i = 0; i < a.count; i++) {
          const ph = s[i * 4 + 3];
          const w = this.T * 1.6 + ph;
          a.setXYZ(i, s[i * 4] + Math.sin(w * 0.7) * 1.5, s[i * 4 + 1] + Math.abs(Math.sin(w)) * 5, s[i * 4 + 2] + (w % 3) * 2.2);
        }
        a.needsUpdate = true;
      } else (this.spray.material as THREE.PointsMaterial).color.setHex(0xcfeaff);
    }
  }

  /** gerbe de cristaux à l'impact, escalier, couronne de pointes (positions finales) */
  private layIce() {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      s = V3();
    const toSea = this.seaDir();
    const up = V3(0, 1, 0);
    this.spikeM = [];
    for (let i = 0; i < 70; i++) {
      const lat = rnd(-30, 30) * (i < 20 ? 0.4 : 1);
      const p = this.at(this.d - rnd(0, 10), SEA, lat);
      const dir = toSea.clone().multiplyScalar(rnd(0.2, 1)).add(V3(rnd(-0.4, 0.4), rnd(0.4, 1.3), rnd(-0.4, 0.4))).normalize();
      q.setFromUnitVectors(up, dir);
      const L = rnd(4, 16) * (1 - Math.abs(lat) / 45);
      s.set(L * 0.13, L, L * 0.13);
      this.spikeM.push(m.clone().compose(p, q, s));
    }
    // escalier de glace : marches de cristal hexagonales jusqu'à la crête
    this.stairM = [];
    const n = Math.round(H / RISE);
    const run = 0.8;
    for (let i = 1; i <= n; i++) {
      const dd = this.d - 12 - (n - i) * run;
      const p = this.at(dd, SEA + i * RISE - 0.25, Math.sin(i * 0.11) * 0.8);
      q.setFromAxisAngle(up, i * 0.37);
      this.stairM.push(m.clone().compose(p, q, V3(2.6, 0.5, 2.6)));
    }
    // couronne de pointes le long de la crête gelée
    this.crestM = [];
    for (let i = 0; i < 160; i++) {
      const lat = rnd(-0.45, 0.45) * W;
      const f = hf(lat);
      const p = this.at(this.d + rnd(-12, 6) * f, SEA + H * f - rnd(0, 3), lat);
      const dir = V3(rnd(-0.3, 0.3), 1, rnd(-0.3, 0.3)).addScaledVector(toSea, -rnd(0.2, 0.9)).normalize();
      q.setFromUnitVectors(up, dir);
      const L = rnd(2, 9) * f;
      this.crestM.push(m.clone().compose(p, q, V3(L * 0.16, L, L * 0.16)));
    }
    this.spikes.count = this.spikeM.length;
    this.stairs.count = this.stairM.length;
    this.crest.count = this.crestM.length;
  }

  private growIce(t: number) {
    const tmp = new THREE.Matrix4(),
      p = V3(),
      q = new THREE.Quaternion(),
      s = V3();
    const put = (im: THREE.InstancedMesh, list: THREE.Matrix4[], t0: number, span: number) => {
      list.forEach((M, i) => {
        const k = clamp((t - t0 - (i / list.length) * span) / 0.5, 0, 1);
        const e = 1 - Math.pow(1 - k, 3);
        M.decompose(p, q, s);
        tmp.compose(p, q, s.multiplyScalar(Math.max(0.001, e)));
        im.setMatrixAt(i, tmp);
      });
      im.instanceMatrix.needsUpdate = true;
    };
    put(this.spikes, this.spikeM, 0.55, 0.6);
    put(this.crest, this.crestM, 2.4, 1.2);
    put(this.stairs, this.stairM, 3.2, 1.8);
  }

  /** la glace est prise : on pose la physique (banquise, escalier, crête, dos) */
  private settle() {
    this.phase = "frozen";
    this.t = 0;
    this.growIce(99);
    const d = this.d;
    const n = Math.round(H / RISE);
    const run = 0.8;
    for (let i = 1; i <= n; i++) {
      const dd = d - 12 - (n - i) * run;
      this.boxAlong(dd - run / 2 - 0.4, d - 10, SEA, SEA + i * RISE, -2.6, 2.6);
    }
    // plate-forme de crête et dos de la vague (gradins invisibles)
    for (let y = H; y > 0.3; y -= RISE) {
      let zk = 8;
      while (zk < BACK && yBack(zk) > y) zk += 1;
      this.boxAlong(d - 12, d + zk, SEA, SEA + y, -38, 38);
    }
    if ((G as any).camHook === this.camFn) (G as any).camHook = null;
    G.audio.tone(2093, 1.2, "sine", 0.05, 2637);
    bus.emit("toast", { text: "🧊 La vague est figée en un immense RAMPART DE CRISTAL ! Marche sur la mer gelée et grimpe l'escalier de glace jusqu'à la crête.", kind: "gold" });
  }
}

let dotTex: THREE.CanvasTexture | null = null;
function dot() {
  if (dotTex) return dotTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const c = cv.getContext("2d")!;
  const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.35, "rgba(220,245,255,0.7)");
  gr.addColorStop(1, "rgba(180,230,255,0)");
  c.fillStyle = gr;
  c.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(cv);
  return dotTex;
}
