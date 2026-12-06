// LE ROYAUME DE GIVRE : château de glace translucide (tours, flèches, salle du trône gelée), grand lac
// gelé où l'on glisse et patine, colonies de pingouins, traîneau tiré par des huskies autour du lac,
// aurore boréale permanente dans le ciel et petits flocons scintillants.
import * as THREE from "three";
import { G, bus } from "../core";
import { COUNTRIES } from "../world/countryData";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class IceKingdom {
  private center = V3();
  lakeC = V3();
  lakeR = 200;
  private penguins: { g: THREE.Group; a: number; r: number; c: THREE.Vector3; s: number }[] = [];
  private sled!: THREE.Group;
  private sledA = 0;
  ride = false;
  private exitPos = V3();
  private aurora!: THREE.Mesh;
  private t = 0;
  frontPos = V3();

  build() {
    const c = COUNTRIES.find((k) => k.id === "givre");
    if (!c) return;
    this.center.set(c.x, 0, c.z);
    const root = new THREE.Group();
    G.scene.add(root);
    const ice = new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, roughness: 0.08, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.82, emissive: 0x2a6a9a, emissiveIntensity: 0.25 });
    const iceDeep = new THREE.MeshPhysicalMaterial({ color: 0x7fc8f0, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.9, emissive: 0x1a4a8a, emissiveIntensity: 0.35 });
    const snow = new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.9 });
    const at = (dx: number, dz: number) => V3(c.x + dx, G.physics.terrain(c.x + dx, c.z + dz), c.z + dz);
    // ---------- château de glace
    const C = at(300, -300);
    const solid = (p: THREE.Vector3, w: number, h: number, d: number) => G.physics.addBox({ x: p.x - w / 2, y: p.y, z: p.z - d / 2 }, { x: p.x + w / 2, y: p.y + h, z: p.z + d / 2 }, "icecastle");
    const keep = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, 40, 12), ice);
    keep.position.set(C.x, C.y + 20, C.z);
    root.add(keep);
    solid(C, 44, 40, 44);
    const keepTop = new THREE.Mesh(new THREE.ConeGeometry(26, 46, 12), iceDeep);
    keepTop.position.set(C.x, C.y + 63, C.z);
    root.add(keepTop);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = 55;
      const h = 34 + (k % 2) * 14;
      const tx = C.x + Math.cos(a) * r,
        tz = C.z + Math.sin(a) * r;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, h, 10), ice);
      tw.position.set(tx, C.y + h / 2, tz);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(7.5, 24, 10), iceDeep);
      sp.position.set(tx, C.y + h + 12, tz);
      root.add(tw, sp);
      solid(V3(tx, C.y, tz), 11, h, 11);
      // remparts entre les tours
      const a2 = ((k + 1) / 8) * Math.PI * 2;
      const nx = C.x + Math.cos(a2) * r,
        nz = C.z + Math.sin(a2) * r;
      if (k === 2) continue; // porte (côté sud : vers −z… ici sud-est)
      const len = Math.hypot(nx - tx, nz - tz);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 14, 3), ice);
      wall.position.set((tx + nx) / 2, C.y + 7, (tz + nz) / 2);
      wall.rotation.y = -Math.atan2(nz - tz, nx - tx);
      root.add(wall);
      for (let u = 0.1; u < 1; u += 0.2) solid(V3(tx + (nx - tx) * u, C.y, tz + (nz - tz) * u), 4, 14, 4);
    }
    // cristaux géants autour du château
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2,
        r = 70 + Math.random() * 120;
      const p = V3(C.x + Math.cos(a) * r, 0, C.z + Math.sin(a) * r);
      p.y = G.physics.terrain(p.x, p.z);
      const h = 4 + Math.random() * 12;
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), k % 3 ? ice : iceDeep);
      cr.scale.set(1.5 + Math.random() * 2, h, 1.5 + Math.random() * 2);
      cr.position.set(p.x, p.y + h * 0.6, p.z);
      cr.rotation.set(Math.random() * 0.3, Math.random() * 6, Math.random() * 0.3);
      root.add(cr);
    }
    // trône de glace devant le donjon
    const throne = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 2), iceDeep);
    throne.position.set(C.x, C.y + 3, C.z - 30);
    root.add(throne);
    G.world.markers.push({ id: "ice-castle", name: "Château de glace", pos: C.clone(), icon: "🏰", visible: () => true });
    this.frontPos = V3(C.x + Math.cos((2.5 / 8) * Math.PI * 2) * 80, 0, C.z + Math.sin((2.5 / 8) * Math.PI * 2) * 80);
    this.frontPos.y = G.physics.terrain(this.frontPos.x, this.frontPos.z) + 0.3;
    // ---------- lac gelé
    this.lakeC = at(-500, 400);
    const lake = new THREE.Mesh(new THREE.CircleGeometry(this.lakeR, 96), new THREE.MeshPhysicalMaterial({ color: 0xa8d8f0, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4 }));
    lake.rotation.x = -Math.PI / 2;
    lake.position.copy(this.lakeC).add(V3(0, 0.08, 0));
    root.add(lake);
    // fissures et bancs de neige autour
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.SphereGeometry(6 + (k % 4) * 2, 12, 8), snow);
      b.scale.y = 0.35;
      b.position.set(this.lakeC.x + Math.cos(a) * (this.lakeR + 6), this.lakeC.y, this.lakeC.z + Math.sin(a) * (this.lakeR + 6));
      root.add(b);
    }
    G.world.markers.push({ id: "ice-lake", name: "Lac gelé (patinage)", pos: this.lakeC.clone(), icon: "⛸", visible: () => true });
    // ---------- pingouins
    const black = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.6 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xf29a1a, roughness: 0.5 });
    for (let k = 0; k < 24; k++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.4, 6, 12), black);
      body.position.y = 0.55;
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), white);
      belly.position.set(0, 0.5, -0.12);
      belly.scale.set(0.9, 1.4, 0.6);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), black);
      head.position.y = 1.05;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), orange);
      beak.rotation.x = -Math.PI / 2;
      beak.position.set(0, 1.03, -0.22);
      for (const sx of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), white);
        e.position.set(sx * 0.08, 1.1, -0.16);
        const fl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.18), black);
        fl.position.set(sx * 0.3, 0.6, 0);
        fl.rotation.z = sx * 0.25;
        fl.userData.flip = sx;
        const ft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.2), orange);
        ft.position.set(sx * 0.1, 0.03, -0.05);
        g.add(e, fl, ft);
      }
      g.add(body, belly, head, beak);
      const col = k % 3;
      const cc = col === 0 ? this.lakeC.clone().add(V3(this.lakeR + 25, 0, 0)) : col === 1 ? C.clone().add(V3(-90, 0, 40)) : this.lakeC.clone().add(V3(-40, 0, this.lakeR + 30));
      const s = 0.8 + Math.random() * 0.5;
      g.scale.setScalar(s);
      root.add(g);
      this.penguins.push({ g, a: Math.random() * Math.PI * 2, r: 4 + Math.random() * 14, c: cc, s: 0.2 + Math.random() * 0.25 });
    }
    // ---------- traîneau + huskies
    this.sled = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.5, 2.4), wood);
    seat.position.y = 0.55;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1, 0.15), wood);
    back.position.set(0, 1.1, 1.1);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 1.6), new THREE.MeshStandardMaterial({ color: 0xa8101e }));
    blanket.position.set(0, 0.84, 0.2);
    this.sled.add(seat, back, blanket);
    for (const sx of [-1, 1]) {
      const run = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 6, 24, Math.PI * 0.6), new THREE.MeshStandardMaterial({ color: 0xc8ccd6, metalness: 0.9 }));
      run.rotation.set(0, Math.PI / 2, Math.PI * 0.2);
      run.position.set(sx * 0.6, 1.3, 0);
      this.sled.add(run);
    }
    const fur = new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 0.9 });
    const furW = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.9 });
    for (let k = 0; k < 4; k++) {
      const dog = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), fur);
      b.rotation.x = Math.PI / 2;
      b.position.y = 0.55;
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), furW);
      h.position.set(0, 0.8, -0.5);
      dog.add(b, h);
      for (const [lx, lz] of [[-0.12, -0.25], [0.12, -0.25], [-0.12, 0.25], [0.12, 0.25]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), furW);
        leg.position.set(lx, 0.2, lz);
        leg.userData.leg = lz;
        dog.add(leg);
      }
      dog.position.set((k % 2 ? 0.4 : -0.4), 0, -2.6 - Math.floor(k / 2) * 1.3);
      this.sled.add(dog);
    }
    root.add(this.sled);
    this.placeSled();
    G.interact.add({ id: "ice-sled", pos: () => this.sled.position.clone().add(V3(1.5, 1, 0)), radius: 3.5, enabled: () => G.mode === "foot" && !this.ride, label: () => "🛷 Monter dans le traîneau (huskies)", action: () => this.startRide() });
    // ---------- aurore boréale permanente
    this.aurora = new THREE.Mesh(
      new THREE.PlaneGeometry(4000, 700, 80, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: { t: { value: 0 }, a: { value: 1 } },
        vertexShader: `uniform float t; varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x*0.003 + t*0.4)*260.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
        fragmentShader: `uniform float t; uniform float a; varying vec2 vUv; void main(){ float band = smoothstep(0.0,0.3,vUv.y)*(1.0-smoothstep(0.5,1.0,vUv.y)); float rays = 0.5+0.5*sin(vUv.x*200.0+t*2.0)*sin(vUv.x*61.0-t); vec3 c = mix(vec3(0.1,1.0,0.6), vec3(0.7,0.3,1.0), vUv.y); gl_FragColor = vec4(c, band*rays*a*0.7); }`
      })
    );
    this.aurora.position.set(C.x - 200, C.y + 700, C.z - 1200);
    root.add(this.aurora);
    G.palace.updaters.push((dt) => this.update(dt));
    G.palace.updaters.push(() => (root.visible = G.camera.position.distanceToSquared(this.center.clone().setY(G.camera.position.y)) < 9000 * 9000));
  }

  private placeSled() {
    const r = this.lakeR + 28;
    const x = this.lakeC.x + Math.cos(this.sledA) * r,
      z = this.lakeC.z + Math.sin(this.sledA) * r;
    this.sled.position.set(x, G.physics.terrain(x, z) + 0.05, z);
    this.sled.rotation.y = Math.PI - this.sledA; // les huskies (−z) tirent dans le sens du parcours
  }

  startRide() {
    this.ride = true;
    this.exitPos.copy(G.player.position);
    G.mode = "ride" as any;
    bus.emit("mode");
    bus.emit("toast", { text: "🛷 En route ! Les huskies font le tour du lac gelé (E pour descendre)." });
    G.audio.tone(660, 0.2, "sine", 0.06, 990);
  }

  stopRide() {
    this.ride = false;
    G.mode = "foot";
    G.player.teleport(this.sled.position.clone().add(V3(2, 0.3, 0)), G.player.yaw);
    bus.emit("mode");
  }

  private update(dt: number) {
    this.t += dt;
    const pl = G.player;
    // lac gelé : on glisse
    pl.slippery = G.mode === "foot" && Math.hypot(pl.position.x - this.lakeC.x, pl.position.z - this.lakeC.z) < this.lakeR && pl.position.y < this.lakeC.y + 2;
    // aurore : visible la nuit (et un peu au crépuscule)
    (this.aurora.material as THREE.ShaderMaterial).uniforms.t.value = this.t;
    (this.aurora.material as THREE.ShaderMaterial).uniforms.a.value = 0.25 + G.env.nightFactor * 0.9;
    if (G.camera.position.distanceTo(this.lakeC) > 4000 && !this.ride) return;
    // pingouins qui se dandinent
    for (const p of this.penguins) {
      p.a += dt * p.s * 0.4;
      const x = p.c.x + Math.cos(p.a) * p.r,
        z = p.c.z + Math.sin(p.a) * p.r;
      p.g.position.set(x, G.physics.terrain(x, z), z);
      p.g.rotation.y = -p.a + Math.PI;
      p.g.rotation.z = Math.sin(this.t * 8 + p.r) * 0.12;
      p.g.children.forEach((ch) => ch.userData.flip && (ch.rotation.z = ch.userData.flip * (0.25 + Math.sin(this.t * 6 + p.r) * 0.2)));
    }
    // traîneau
    if (this.ride) {
      this.sledA += dt * 0.12;
      this.placeSled();
      this.sled.children.forEach((dog) => dog.children.forEach((l) => l.userData.leg !== undefined && (l.rotation.x = Math.sin(this.t * 14 + l.userData.leg * 10) * 0.6)));
      const seat = this.sled.position.clone().add(V3(0, 1.2, 0));
      pl.position.copy(seat);
      const fwd = V3(-Math.sin(this.sled.rotation.y), 0, -Math.cos(this.sled.rotation.y));
      const cam = G.camera;
      G.input.consumeMouse();
      cam.position.copy(seat).add(fwd.clone().multiplyScalar(-6)).add(V3(0, 2.4, 0));
      cam.lookAt(seat.clone().add(fwd.multiplyScalar(8)));
      if (G.input.hit("KeyE", "KeyF")) this.stopRide();
    }
  }
}
