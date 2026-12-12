// ÉCLIPSE ROYALE : en 8 secondes le ciel vire au rouge sang puis au noir, une lune noire couvre le soleil
// (couronne dorée), une pluie d'étoiles filantes traverse le ciel et le Palais Impérial s'illumine d'or.
// Dure 75 s (ou « arrête l'éclipse »). Purement visuel, sans danger.
import * as THREE from "three";
import { G, bus, clamp } from "../core";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function coronaTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(128, 128, 40, 128, 128, 128);
  g.addColorStop(0, "rgba(255,240,200,1)");
  g.addColorStop(0.18, "rgba(255,200,90,0.9)");
  g.addColorStop(0.45, "rgba(255,90,30,0.35)");
  g.addColorStop(1, "rgba(255,40,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  // jets de la couronne
  x.globalCompositeOperation = "lighter";
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2,
      l = 60 + Math.random() * 60;
    x.strokeStyle = `rgba(255,${180 + Math.random() * 60},120,0.18)`;
    x.lineWidth = 1 + Math.random() * 3;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 42, 128 + Math.sin(a) * 42);
    x.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l);
    x.stroke();
  }
  return new THREE.CanvasTexture(c);
}

export class RoyalEclipse {
  level = 0; // 0..1
  private target = 0;
  private timer = 0;
  private group = new THREE.Group();
  private disk!: THREE.Mesh;
  private corona!: THREE.Sprite;
  private meteors: { line: THREE.Line; v: THREE.Vector3; life: number }[] = [];
  private meteorMat = new THREE.LineBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  private tint!: HTMLElement;

  build() {
    this.disk = new THREE.Mesh(new THREE.CircleGeometry(380, 48), new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, depthWrite: false }));
    this.corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTex(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    this.corona.scale.setScalar(1500);
    this.corona.renderOrder = -1;
    this.disk.renderOrder = 0;
    this.group.add(this.corona, this.disk);
    this.group.visible = false;
    G.scene.add(this.group);
    this.tint = document.createElement("div");
    this.tint.className = "eclipse-tint";
    document.body.appendChild(this.tint);
    for (let i = 0; i < 14; i++) {
      const g = new THREE.BufferGeometry().setFromPoints([V3(), V3(0, 0, 1)]);
      const line = new THREE.Line(g, this.meteorMat);
      line.frustumCulled = false;
      line.visible = false;
      G.scene.add(line);
      this.meteors.push({ line, v: V3(), life: 0 });
    }
    G.palace.updaters.push((dt) => this.update(dt));
  }

  start(on = this.target === 0): string {
    this.target = on ? 1 : 0;
    this.timer = on ? 75 : 0;
    if (on) {
      G.audio.tone(55, 3, "sine", 0.12, 40);
      G.audio.whoosh(3, 80, 400, 0.12);
      bus.emit("shake", 0.3);
      bus.emit("toast", { text: "🌑 ÉCLIPSE ROYALE — le ciel s'embrase, les étoiles tombent, le palais s'illumine d'or.", kind: "gold" });
      return "Éclipse royale ! Regardez le ciel, Majesté.";
    }
    return "La lumière revient sur le royaume.";
  }

  private update(dt: number) {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0) this.start(false);
    }
    this.level += clamp(this.target - this.level, -dt / 6, dt / 8);
    const k = this.level;
    this.group.visible = k > 0.01;
    (G as any).eclipseLevel = k;
    this.tint.style.opacity = String(k * 0.55);
    if (!this.group.visible) {
      for (const m of this.meteors) m.line.visible = false;
      return;
    }
    const env = G.env as any;
    const cam = G.camera.position;
    // ciel : rouge puis noir (on écrase ce que l'environnement vient de calculer)
    const fog = env.fog as THREE.FogExp2;
    const red = new THREE.Color(0x3a0606).lerp(new THREE.Color(0x0a0204), clamp((k - 0.5) * 2, 0, 1));
    fog.color.lerp(red, k);
    if (k > 0.35) {
      env.sky.visible = false;
      G.scene.background = fog.color;
    }
    (env.stars.material as THREE.PointsMaterial).opacity = Math.max((env.stars.material as THREE.PointsMaterial).opacity, k);
    env.sun.intensity *= 1 - k * 0.85;
    env.sun.color.lerp(new THREE.Color(0xff5020), k);
    // lumière dorée venue du sol (reflets d'or) et éclairages nocturnes allumés partout
    env.hemi.color.lerp(new THREE.Color(0xffb040), k);
    env.hemi.groundColor.setHex(0x223344).lerp(new THREE.Color(0x601800), k);
    env.hemi.intensity = env.hemi.intensity * (1 - k) + k * 0.55;
    env.nightFactor = Math.max(env.nightFactor, k);
    env.bloom.strength = Math.max(env.bloom.strength, 0.25 + k * 0.4);
    // soleil noir couronné, toujours dans la même direction, loin devant la caméra
    const dir = V3(0.35, 0.42, -0.84).normalize();
    this.group.position.copy(cam).addScaledVector(dir, 6000);
    this.group.lookAt(cam);
    this.corona.material.opacity = clamp((k - 0.3) * 1.6, 0, 1);
    this.corona.material.rotation += dt * 0.02;
    // étoiles filantes
    for (const m of this.meteors) {
      if (m.life <= 0) {
        if (k > 0.5 && Math.random() < dt * 1.4) {
          const a = Math.random() * Math.PI * 2;
          const start = cam.clone().add(V3(Math.cos(a) * 2500, 900 + Math.random() * 900, Math.sin(a) * 2500));
          m.v.set(-Math.cos(a) * 900 + (Math.random() - 0.5) * 600, -300 - Math.random() * 300, -Math.sin(a) * 900 + (Math.random() - 0.5) * 600);
          m.line.position.copy(start);
          m.life = 1.6 + Math.random();
          m.line.visible = true;
        } else m.line.visible = false;
        continue;
      }
      m.life -= dt;
      m.line.position.addScaledVector(m.v, dt);
      const pos = m.line.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(1, -m.v.x * 0.18, -m.v.y * 0.18, -m.v.z * 0.18);
      pos.needsUpdate = true;
      if (m.life <= 0) m.line.visible = false;
    }
  }
}
