// PvP ENTRE AMIS (mode amical, à activer soi-même) : on ne peut toucher que les joueurs qui ont AUSSI
// activé le PvP. Coup (F), tir d'énergie (Q ou clic), rafale de paumes de l'Œil Céleste et rayon de
// l'armure. 100 PV, réapparition, invulnérabilité 3 s, tableau des scores. L'Arène royale (île au large,
// à l'ouest) a 4 points de départ, des piliers pour se couvrir, des gradins, et 3 robots d'entraînement
// pour s'exercer seul.
import * as THREE from "three";
import { G, bus } from "../core";
import { ZONES } from "../world/terrain";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

interface Shot {
  m: THREE.Mesh;
  v: THREE.Vector3;
  life: number;
  dmg: number;
}
interface Bot {
  body: THREE.Group;
  hp: number;
  home: THREE.Vector3;
  phase: number;
  dead: number;
}

export class Pvp {
  on = false;
  hp = 100;
  kills = 0;
  deaths = 0;
  private inv = 0;
  private cd = 0;
  private shots: Shot[] = [];
  private hud!: HTMLElement;
  private flash!: HTMLElement;
  private bars = new Map<string, THREE.Sprite>();
  private spawns: THREE.Vector3[] = [];
  private bots: Bot[] = [];
  private hudT = 0;
  private seenOn = new Set<string>();

  build() {
    this.buildArena();
    this.hud = document.createElement("div");
    this.hud.className = "pvp-hud";
    this.hud.hidden = true;
    document.body.appendChild(this.hud);
    this.hud.onclick = (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-pv]")?.dataset.pv;
      if (a === "shoot") this.shoot();
      if (a === "punch") this.punch();
      if (a === "off") this.toggle(false);
    };
    this.flash = document.createElement("div");
    this.flash.className = "pvp-flash";
    document.body.appendChild(this.flash);
    bus.on("mp:signal", (msg: { from: string; name: string; d: any }) => {
      const d = msg.d;
      if (!d || typeof d !== "object") return;
      if (d.t === "pvp-hit") this.takeHit(msg.from, msg.name, Number(d.dmg) || 0, String(d.k || ""));
      if (d.t === "pvp-ko") {
        this.kills++;
        bus.emit("toast", { text: `⚔️ Tu as mis ${msg.name} K.O. ! (${this.kills} K.O.)` });
        G.audio.tone(660, 0.2, "square", 0.08, 990);
      }
    });
    G.palace.updaters.push((dt) => this.update(dt));
  }

  // ---------------------------------------------------------------- arène
  private buildArena() {
    const { x: X, z: Z } = ZONES.arena;
    const Y = 3;
    const root = new THREE.Group();
    G.scene.add(root);
    const sand = new THREE.MeshStandardMaterial({ color: 0xcdb48a, roughness: 0.95 });
    const stone = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.75 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.8 });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64), sand);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(X, Y + 0.05, Z);
    floor.receiveShadow = true;
    root.add(floor);
    // enceinte à arcades (14 m) + gradins
    const N = 48;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2;
      const r = 72;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(2 * r * Math.sin(Math.PI / N) + 0.4, 14, 3), stone);
      seg.position.set(X + Math.cos(a) * r, Y + 7, Z + Math.sin(a) * r);
      seg.rotation.y = -a + Math.PI / 2;
      seg.castShadow = seg.receiveShadow = true;
      root.add(seg);
      if (k % 2 === 0) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7, 3.4), dark);
        arch.position.set(X + Math.cos(a) * (r - 0.05), Y + 3.5, Z + Math.sin(a) * (r - 0.05));
        arch.rotation.y = seg.rotation.y;
        root.add(arch);
      }
      for (let t = 0; t < 4; t++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(2 * (r + 4 + t * 4) * Math.sin(Math.PI / N) + 0.5, 1, 4), stone);
        st.position.set(X + Math.cos(a) * (r + 4 + t * 4), Y + 14 + t * 1.4, Z + Math.sin(a) * (r + 4 + t * 4));
        st.rotation.y = seg.rotation.y;
        root.add(st);
      }
      const x1 = X + Math.cos(a) * r,
        z1 = Z + Math.sin(a) * r;
      G.physics.addBox({ x: x1 - 2.2, y: Y, z: z1 - 2.2 }, { x: x1 + 2.2, y: Y + 14, z: z1 + 2.2 }, "arena");
    }
    // piliers pour se couvrir
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const r = k % 2 ? 22 : 40;
      const px = X + Math.cos(a) * r,
        pz = Z + Math.sin(a) * r;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 8, 20), stone);
      p.position.set(px, Y + 4, pz);
      p.castShadow = p.receiveShadow = true;
      root.add(p);
      G.physics.addBox({ x: px - 1.9, y: Y, z: pz - 1.9 }, { x: px + 1.9, y: Y + 8, z: pz + 1.9 }, "arena");
    }
    // points de départ
    const glow = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff5a3a, emissiveIntensity: 2 });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const s = V3(X + Math.cos(a) * 55, Y + 0.2, Z + Math.sin(a) * 55);
      this.spawns.push(s);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 32), glow);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.x, Y + 0.1, s.z);
      root.add(ring);
    }
    // entrée (ponton) + borne
    const pier = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 90), new THREE.MeshStandardMaterial({ color: 0x7a5a3a }));
    pier.position.set(X + 115, Y - 0.3, Z);
    pier.rotation.y = Math.PI / 2;
    root.add(pier);
    const cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 160;
    const c = cv.getContext("2d")!;
    c.fillStyle = "#2a0d0a";
    c.fillRect(0, 0, 1024, 160);
    c.fillStyle = "#ffd27a";
    c.font = "bold 80px Georgia, serif";
    c.textAlign = "center";
    c.fillText("⚔ ARÈNE ROYALE ⚔", 512, 108);
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(30, 4.7), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }));
    sign.position.set(X + 74, Y + 17, Z);
    sign.rotation.y = Math.PI / 2;
    root.add(sign);
    G.interact.add({ id: "arena-enter", pos: V3(X + 82, Y + 1, Z), radius: 5, enabled: () => G.mode === "foot", label: () => (this.on ? "⚔️ Retourner sur un point de départ" : "⚔️ Entrer dans l'arène (active le PvP)"), action: () => this.enterArena() });
    // robots d'entraînement (pour s'exercer seul)
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group();
      const met = new THREE.MeshStandardMaterial({ color: 0x8a96a8, metalness: 0.8, roughness: 0.3 });
      const eye = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff3a3a, emissiveIntensity: 2 });
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.8, 6, 12), met);
      torso.position.y = 1.2;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), met);
      head.position.y = 2.05;
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.1), eye);
      visor.position.set(0, 2.08, -0.24);
      const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.8, 10), met);
      legs.position.y = 0.4;
      g.add(torso, head, visor, legs);
      g.traverse((o) => ((o as THREE.Mesh).isMesh ? ((o as THREE.Mesh).castShadow = true) : null));
      const home = V3(X - 10 + k * 10, Y, Z - 12);
      g.position.copy(home);
      root.add(g);
      this.bots.push({ body: g, hp: 100, home, phase: k * 2, dead: 0 });
    }
    G.world.markers.push({ id: "arena", name: "Arène royale (PvP)", pos: V3(X, Y, Z), icon: "⚔", visible: () => true });
  }

  enterArena() {
    if (G.mode !== "foot") return "Descends d'abord du véhicule.";
    if (!this.on) this.toggle(true);
    const s = this.spawns[Math.floor(Math.random() * this.spawns.length)];
    bus.emit("fade");
    G.player.teleport(s.clone(), Math.atan2(-(ZONES.arena.x - s.x), -(ZONES.arena.z - s.z)));
    this.inv = 3;
    return "Bienvenue dans l'Arène royale ! F : coup · Q ou clic : tir d'énergie.";
  }

  // ---------------------------------------------------------------- activation
  toggle(on = !this.on) {
    this.on = on;
    this.hp = 100;
    this.inv = on ? 3 : 0;
    this.hud.hidden = !on;
    bus.emit("toast", {
      text: on
        ? "⚔️ PvP ACTIVÉ — tu peux toucher (et être touché par) les amis qui ont aussi activé le PvP. F : coup · Q ou clic : tir d'énergie."
        : "🕊 PvP désactivé — personne ne peut te toucher."
    });
    G.audio.tone(on ? 220 : 520, 0.3, "sawtooth", 0.06, on ? 440 : 260);
  }

  /** Peut-on frapper ce joueur ? (lui aussi en PvP, pas invulnérable) */
  private canHit(r: any) {
    return !!(r?.state?.pv && r.state.pv[0] > 0 && !r.state.pv[3]);
  }

  netState() {
    return this.on ? { pv: [Math.round(this.hp), this.kills, this.deaths, this.inv > 0 ? 1 : 0] as number[] } : {};
  }

  // ---------------------------------------------------------------- attaques
  /** Tir d'énergie (projectile). */
  shoot() {
    if (!this.on || this.cd > 0 || G.mode !== "foot") return;
    this.cd = 0.45;
    const dir = V3();
    G.camera.getWorldDirection(dir);
    const from = G.player.position.clone().add(V3(0, 1.45, 0)).addScaledVector(dir, 0.9);
    // visée assistée : joueur PvP ou robot le plus proche de l'axe
    let best: THREE.Vector3 | null = null,
      bd = 0.97;
    const consider = (p: THREE.Vector3) => {
      const to = p.clone().sub(from);
      const d = to.length();
      if (d > 140) return;
      const dot = to.normalize().dot(dir);
      if (dot > bd) (bd = dot), (best = p);
    };
    for (const [, r] of G.net?.peers ?? []) if (this.canHit(r)) consider((r as any).body.root.position.clone().add(V3(0, 1.2, 0)));
    for (const b of this.bots) if (!b.dead) consider(b.body.position.clone().add(V3(0, 1.2, 0)));
    if (best) dir.copy(best).sub(from).normalize();
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, blending: THREE.AdditiveBlending }));
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.02, 3, 8).rotateX(Math.PI / 2).translate(0, 0, 1.5), new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.add(trail);
    m.position.copy(from);
    m.lookAt(from.clone().sub(dir));
    G.scene.add(m);
    this.shots.push({ m, v: dir.multiplyScalar(90), life: 1.8, dmg: 12 });
    G.audio.tone(760, 0.12, "sawtooth", 0.06, 300);
    G.player.pose("palm");
  }

  /** Coup au corps à corps (3 m devant soi). */
  punch() {
    if (!this.on || this.cd > 0 || G.mode !== "foot") return;
    this.cd = 0.5;
    G.player.pose("palm");
    G.audio.whoosh(0.25, 500, 1500, 0.07);
    this.melee(3.2, 18, "coup");
  }

  /** Dégâts en zone devant le joueur (coup, rafale de paumes). */
  melee(range: number, dmg: number, kind: string) {
    if (!this.on) return;
    const p = G.player.position;
    const f = G.player.forward();
    for (const [id, r] of G.net?.peers ?? []) {
      if (!this.canHit(r)) continue;
      const rp = (r as any).body.root.position as THREE.Vector3;
      const to = rp.clone().sub(p);
      if (to.length() < range && to.setY(0).normalize().dot(f) > 0.3) this.hitPeer(id, dmg, kind);
    }
    for (const b of this.bots) {
      if (b.dead) continue;
      const to = b.body.position.clone().sub(p);
      if (to.length() < range && to.setY(0).normalize().dot(f) > 0.3) this.hitBot(b, dmg);
    }
  }

  private hitPeer(id: string, dmg: number, kind: string) {
    G.net.signal(id, { t: "pvp-hit", dmg, k: kind });
    bus.emit("shake", 0.15);
    G.audio.tone(180, 0.1, "square", 0.08, 90);
  }

  private hitBot(b: Bot, dmg: number) {
    b.hp -= dmg;
    b.body.position.y = b.home.y + 0.3;
    G.audio.tone(200, 0.1, "square", 0.07, 100);
    if (b.hp <= 0) {
      b.dead = 4;
      b.body.visible = false;
      this.kills++;
      bus.emit("toast", { text: `🤖 Robot d'entraînement K.O. ! (${this.kills} K.O.)` });
    }
  }

  private takeHit(from: string, name: string, dmg: number, kind: string) {
    if (!this.on || this.inv > 0 || this.hp <= 0) return;
    const shield = (G.armor as any)?.shieldT > 0;
    const real = Math.max(1, Math.min(40, dmg)) * (shield ? 0.4 : 1) * (G.armor?.worn ? 0.7 : 1) * (G.peacock?.damageFactor() ?? 1);
    this.hp = Math.max(0, this.hp - real);
    this.flash.classList.remove("hit");
    void this.flash.offsetWidth;
    this.flash.classList.add("hit");
    bus.emit("shake", 0.35);
    G.audio.tone(120, 0.15, "sawtooth", 0.08, 60);
    if (this.hp <= 0) {
      this.deaths++;
      G.net.signal(from, { t: "pvp-ko" });
      bus.emit("toast", { text: `💥 ${name} t'a mis K.O. (${kind === "coup" ? "coup" : kind === "paumes" ? "rafale de paumes" : "tir d'énergie"}) — réapparition…` });
      setTimeout(() => this.respawn(), 1500);
    }
  }

  private respawn() {
    this.hp = 100;
    this.inv = 3;
    const inArena = Math.hypot(G.player.position.x - ZONES.arena.x, G.player.position.z - ZONES.arena.z) < 120;
    if (inArena) {
      const s = this.spawns[Math.floor(Math.random() * this.spawns.length)];
      G.player.teleport(s.clone(), G.player.yaw);
    }
    bus.emit("fade");
  }

  // ---------------------------------------------------------------- mise à jour
  private update(dt: number) {
    this.cd = Math.max(0, this.cd - dt);
    this.inv = Math.max(0, this.inv - dt);
    const inp = G.input;
    if (this.on && G.mode === "foot") {
      if (inp.hit("KeyQ", "Mouse0") && !G.peacock?.active) this.shoot();
      if (inp.hit("KeyF")) this.punch();
    }
    // projectiles
    for (const s of this.shots) {
      s.life -= dt;
      const step = s.v.clone().multiplyScalar(dt);
      const n = Math.ceil(step.length() / 1.5);
      for (let i = 0; i < n && s.life > 0; i++) {
        s.m.position.addScaledVector(step, 1 / n);
        const p = s.m.position;
        for (const [id, r] of G.net?.peers ?? []) {
          if (!this.canHit(r)) continue;
          const rp = ((r as any).body.root.position as THREE.Vector3).clone().add(V3(0, 1, 0));
          if (rp.distanceTo(p) < 1.1) {
            this.hitPeer(id, s.dmg, "tir");
            s.life = 0;
            break;
          }
        }
        for (const b of this.bots)
          if (!b.dead && s.life > 0 && b.body.position.clone().add(V3(0, 1.1, 0)).distanceTo(p) < 1.1) {
            this.hitBot(b, s.dmg);
            s.life = 0;
          }
        if (s.life > 0 && (G.physics.pointInSolid(p) || p.y < G.physics.terrain(p.x, p.z) + 0.1)) s.life = 0;
      }
    }
    this.shots = this.shots.filter((s) => {
      if (s.life > 0) return true;
      G.scene.remove(s.m);
      return false;
    });
    // robots
    for (const b of this.bots) {
      if (b.dead > 0) {
        b.dead -= dt;
        if (b.dead <= 0) {
          b.dead = 0;
          b.hp = 100;
          b.body.visible = true;
        }
        continue;
      }
      b.phase += dt;
      b.body.position.x = b.home.x + Math.sin(b.phase * 0.8) * 6;
      b.body.position.y = Math.max(b.home.y, b.body.position.y - dt * 2);
      b.body.lookAt(G.player.position.x, b.body.position.y, G.player.position.z);
      b.body.rotateY(Math.PI);
    }
    // barres de vie au-dessus des amis en PvP + annonces
    for (const [id, r] of G.net?.peers ?? []) {
      const pv = (r as any).state?.pv as number[] | undefined;
      let bar = this.bars.get(id);
      if (pv) {
        if (!this.seenOn.has(id)) {
          this.seenOn.add(id);
          bus.emit("toast", { text: `⚔️ ${(r as any).state?.n ?? "Un ami"} a activé le PvP.` });
        }
        if (!bar) {
          bar = hpSprite();
          (r as any).body.root.add(bar);
          this.bars.set(id, bar);
        }
        drawHp(bar, pv[0]);
        bar.visible = true;
      } else {
        this.seenOn.delete(id);
        if (bar) bar.visible = false;
      }
    }
    // HUD
    this.hudT -= dt;
    if (this.on && this.hudT <= 0) {
      this.hudT = 0.2;
      const board = [...(G.net?.peers ?? [])]
        .filter(([, r]) => (r as any).state?.pv)
        .map(([, r]) => ({ n: (r as any).state.n as string, k: (r as any).state.pv[1] as number }))
        .concat([{ n: "Toi", k: this.kills }])
        .sort((a, b) => b.k - a.k)
        .slice(0, 5);
      this.hud.innerHTML = `<div class="pv-hp"><i style="width:${this.hp}%"></i><span>❤ ${Math.round(this.hp)}${this.inv > 0 ? " 🛡" : ""}</span></div>
        <div class="pv-kd">⚔ ${this.kills} K.O. · 💀 ${this.deaths}</div>
        <div class="pv-board">${board.map((b) => `<div>${b.n.replace(/[<>&]/g, "")}<b>${b.k}</b></div>`).join("")}</div>
        <div class="pv-btns"><button data-pv="punch">👊 Coup</button><button data-pv="shoot">🔥 Tir</button><button data-pv="off">🕊</button></div>
        <div class="pv-cross"></div>`;
    }
  }
}

function hpSprite() {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 16;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  sp.scale.set(1.1, 0.14, 1);
  sp.position.y = 2.62;
  return sp;
}
function drawHp(sp: THREE.Sprite, hp: number) {
  const tex = sp.material.map as THREE.CanvasTexture;
  const cv = tex.image as HTMLCanvasElement;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, 128, 16);
  c.fillStyle = "rgba(0,0,0,.6)";
  c.fillRect(0, 0, 128, 16);
  c.fillStyle = hp > 50 ? "#3bd86a" : hp > 25 ? "#ffd23b" : "#ff3b3b";
  c.fillRect(2, 2, (124 * Math.max(0, hp)) / 100, 12);
  tex.needsUpdate = true;
}
