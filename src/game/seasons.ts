// SAISONS : printemps (pétales roses, vert tendre), été (couleurs vives), automne (feuillages roux,
// feuilles qui tombent), hiver (la neige recouvre le sol et les arbres, flocons). Les saisons
// défilent toutes seules (une par 6 minutes) ou se choisissent dans le menu / à la voix.
import * as THREE from "three";
import { G, bus } from "../core";

export type Season = "printemps" | "ete" | "automne" | "hiver";
const ORDER: Season[] = ["printemps", "ete", "automne", "hiver"];
const LABEL: Record<Season, string> = { printemps: "🌸 Printemps", ete: "☀️ Été", automne: "🍂 Automne", hiver: "❄️ Hiver" };
const FOLIAGE: Record<Season, [number, number, number]> = {
  printemps: [0.75, 1.15, 0.7],
  ete: [1, 1, 1],
  automne: [2.2, 0.85, 0.35],
  hiver: [2.6, 2.6, 2.8]
};

export class Seasons {
  season: Season = "ete";
  auto = true;
  private t = 0;
  private snow = { value: 0 };
  private snowTarget = 0;
  private foliage: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private grass: { m: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private fall!: THREE.Points;
  private fallData: Float32Array = new Float32Array(0);
  private hud!: HTMLElement;

  build() {
    // neige sur le relief : mélange vers le blanc sur les surfaces tournées vers le ciel
    const terr = G.world.terrain;
    for (const mesh of [terr.mesh, terr.outerMesh]) {
      const m = mesh.material as THREE.MeshStandardMaterial;
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        prev?.call(m, sh, r);
        sh.uniforms.uSnow = this.snow;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nvarying float vUp;\nvarying float vH;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUp = normalize(mat3(modelMatrix) * objectNormal).y;\nvH = (modelMatrix * vec4(position, 1.0)).y;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform float uSnow;\nvarying float vUp;\nvarying float vH;")
          .replace(
            "#include <color_fragment>",
            "#include <color_fragment>\nfloat sn = uSnow * smoothstep(0.55, 0.85, vUp) * smoothstep(-1.0, 1.5, vH);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 1.0), sn);"
          );
      };
      m.customProgramCacheKey = () => "snow-terrain";
      m.needsUpdate = true;
    }
    // feuillages : matériaux verts de la scène (arbres, haies, buissons)
    const seen = new Set<THREE.Material>();
    G.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (seen.has(m) || !(m instanceof THREE.MeshStandardMaterial)) continue;
        seen.add(m);
        const c = m.color;
        if (m.vertexColors && m.side === THREE.DoubleSide) this.grass.push({ m, base: c.clone() });
        else if (!m.map && !m.vertexColors && c.g > c.r * 1.25 && c.g > c.b * 1.15 && c.g > 0.08 && m.emissiveIntensity < 0.5) this.foliage.push({ m, base: c.clone() });
      }
    });
    // feuilles mortes / pétales / flocons qui tombent autour de la caméra
    const N = 600;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3).fill(-1e5), 3));
    this.fallData = new Float32Array(N * 4);
    this.fall = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }));
    this.fall.frustumCulled = false;
    G.scene.add(this.fall);
    this.hud = document.createElement("div");
    this.hud.className = "season-tag";
    document.body.appendChild(this.hud);
    this.set("ete", true);
    G.palace.updaters.push((dt) => this.update(dt));
  }

  set(s: Season, quiet = false) {
    this.season = s;
    this.t = 0;
    this.snowTarget = s === "hiver" ? 1 : 0;
    const k = FOLIAGE[s];
    for (const f of this.foliage) f.m.color.setRGB(Math.min(1, f.base.r * k[0]), Math.min(1, f.base.g * k[1]), Math.min(1, f.base.b * k[2]));
    if (s === "hiver") for (const f of this.foliage) f.m.color.lerp(new THREE.Color(0.88, 0.92, 0.96), 0.7);
    // en hiver l'herbe est sous la neige
    for (const gr of this.grass) gr.m.visible = s !== "hiver";
    for (const gr of this.grass) gr.m.color.setRGB(...(s === "automne" ? [1.25, 0.95, 0.5] : s === "hiver" ? [1.6, 1.6, 1.7] : s === "printemps" ? [0.95, 1.1, 0.9] : [1, 1, 1]) as [number, number, number]);
    const mat = this.fall.material as THREE.PointsMaterial;
    mat.color.setHex(s === "automne" ? 0xd86a1a : s === "printemps" ? 0xffb8d8 : 0xffffff);
    mat.size = s === "hiver" ? 0.16 : 0.24;
    if (s === "hiver" && G.weather?.kind === "clear") G.weather.set("snow");
    if (s !== "hiver" && G.weather?.kind === "snow") G.weather.set("clear");
    this.hud.textContent = LABEL[s];
    if (!quiet) bus.emit("toast", { text: `${LABEL[s]} arrive sur le royaume !` });
  }

  next() {
    this.set(ORDER[(ORDER.indexOf(this.season) + 1) % 4]);
  }

  private update(dt: number) {
    this.t += dt;
    if (this.auto && this.t > 360) this.next();
    this.snow.value += (this.snowTarget - this.snow.value) * Math.min(1, dt * 0.25);
    // particules (feuilles en automne, pétales au printemps ; la neige d'hiver vient de la météo)
    const show = this.season === "automne" || this.season === "printemps";
    this.fall.visible = show && G.camera.position.y - G.physics.terrain(G.camera.position.x, G.camera.position.z) < 120;
    if (!this.fall.visible) return;
    const cam = G.camera.position;
    const a = this.fall.geometry.attributes.position as THREE.BufferAttribute;
    const d = this.fallData;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i);
      if (y < cam.y - 15 || Math.abs(a.getX(i) - cam.x) > 45 || Math.abs(a.getZ(i) - cam.z) > 45) {
        a.setXYZ(i, cam.x + (Math.random() - 0.5) * 80, cam.y + 5 + Math.random() * 25, cam.z + (Math.random() - 0.5) * 80);
        d[i * 4] = Math.random() * 6;
        continue;
      }
      d[i * 4] += dt;
      const ph = d[i * 4];
      y -= dt * (1.2 + (i % 3) * 0.4);
      a.setXYZ(i, a.getX(i) + Math.sin(ph * 1.7 + i) * dt * 1.2, y, a.getZ(i) + Math.cos(ph * 1.3 + i) * dt * 1.2);
    }
    a.needsUpdate = true;
  }
}
export const SEASON_LABEL = LABEL;
