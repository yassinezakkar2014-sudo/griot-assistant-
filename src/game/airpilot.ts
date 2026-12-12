// PILOTE DE LIGNE : on prend les commandes d'un avion de ligne (ou du jet impérial) depuis le bout de
// piste. Pilotage simple : Espace / C = gaz + / −, W / S = monter / descendre (tangage), A / D = virer,
// G = train d'atterrissage, V = caméra (extérieur / cockpit), R = retour sur la piste, E = quitter (à l'arrêt).
// Pas d'accident : un atterrissage trop dur rebondit simplement (« atterrissage musclé »), l'eau ramène à la piste.
import * as THREE from "three";
import { G, bus, clamp, damp } from "../core";
import { SEA } from "../world/terrain";
import type { Airliner } from "./airliner";

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class AirPilot {
  active = false;
  private plane: Airliner | null = null;
  private port: any = null;
  private pos = V3();
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private v = 0;
  private vy = 0;
  private throttle = 0;
  private gear = 1;
  private gearDown = true;
  private onGround = true;
  private cam = 0;
  private camPos = V3();
  private snap = true;
  private hud!: HTMLElement;
  private info!: HTMLElement;
  private t = 0;

  build() {
    this.hud = document.createElement("div");
    this.hud.className = "flight-hud pilot-hud";
    this.hud.hidden = true;
    this.info = document.createElement("div");
    this.info.style.display = "grid";
    this.info.style.gap = "6px";
    const btns = document.createElement("div");
    btns.className = "fh-row pilot-btns";
    btns.innerHTML = `<button data-pv="cam">📷 Caméra</button><button data-pv="gear">⚙️ Train</button><button data-pv="rwy">↩ Piste</button><button data-pv="exit">🚪 Quitter</button>`;
    btns.querySelectorAll<HTMLElement>("[data-pv]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = b.dataset.pv;
          if (k === "cam") this.cam = (this.cam + 1) % 2;
          if (k === "gear" && !this.onGround) this.gearDown = !this.gearDown;
          if (k === "rwy") (bus.emit("fade"), this.toRunway());
          if (k === "exit") bus.emit("toast", { text: this.leave() });
        })
    );
    this.hud.append(this.info, btns);
    document.body.appendChild(this.hud);
    for (const port of (G.airports as any).ports as any[]) {
      if (port.def.private) continue;
      const kiosk = port.W(-port.def.len / 2 + 60, 0, 80);
      kiosk.y = G.physics.terrain(kiosk.x, kiosk.z) + 1;
      G.interact.add({ id: "pilot-" + port.def.id, pos: kiosk, radius: 10, enabled: () => G.mode === "foot" && !this.active, label: () => "🧑‍✈️ Piloter un avion de ligne", action: () => bus.emit("toast", { text: this.start(port.def.id) }) });
    }
    G.palace.updaters.push((dt) => this.update(dt));
  }

  /** prend les commandes sur la piste de l'aéroport le plus proche (ou celui demandé) */
  start(portId?: string): string {
    const ap = G.airports as any;
    if (this.active) return "Vous êtes déjà aux commandes.";
    if (ap.flight) return "Un vol est déjà en cours : attendez l'arrivée.";
    if (G.mode !== "foot") return "Descendez d'abord du véhicule.";
    const ports = ap.ports as any[];
    const p = G.player.position;
    const port = ports.find((x) => x.def.id === portId) ?? ports.filter((x) => !x.def.private).sort((a, b) => a.W(0, 0, 0).distanceTo(p) - b.W(0, 0, 0).distanceTo(p))[0];
    this.port = port;
    this.plane = port.def.private ? ap.jet : ap.plane;
    this.toRunway();
    this.active = true;
    (G as any).mode = "plane";
    G.player.hideBody = true;
    this.hud.hidden = false;
    this.cam = 0;
    this.snap = true;
    bus.emit("mode");
    bus.emit("fade");
    G.audio.whoosh(2, 100, 600, 0.15);
    return `🧑‍✈️ Commandant de bord ! Piste de ${port.def.short}. Espace : plein gaz · à 280 km/h, S pour tirer le manche et décoller · A/D virer · G train · V caméra · R retour piste · E quitter à l'arrêt.`;
  }

  private toRunway() {
    const port = this.port;
    const L = port.def.len;
    const a = port.W(-L / 2 + 120, 0, 0),
      b = port.W(L / 2, 0, 0);
    const dir = b.clone().sub(a).normalize();
    this.pos.copy(a);
    this.pos.y = G.physics.terrain(a.x, a.z);
    this.yaw = Math.atan2(-dir.x, -dir.z);
    this.pitch = this.roll = this.v = this.vy = this.throttle = 0;
    this.gear = 1;
    this.gearDown = true;
    this.onGround = true;
    this.snap = true;
    this.plane!.root.visible = true;
  }

  leave(force = false): string {
    if (!this.active) return "";
    if (!force && (!this.onGround || this.v > 8)) return "Posez l'avion et arrêtez-vous avant de quitter le poste de pilotage.";
    this.active = false;
    this.hud.hidden = true;
    G.mode = "foot";
    G.player.hideBody = false;
    // l'avion retourne à sa porte
    const ap = G.airports as any;
    ap.parkAt(this.plane, this.port, this.port.gateStand);
    G.player.teleport(this.port.hall.clone(), 0);
    bus.emit("mode");
    bus.emit("fade");
    return "Moteurs coupés. Bravo commandant, l'avion retourne à sa porte.";
  }

  private ground(x: number, z: number) {
    return Math.max(G.physics.terrain(x, z), SEA);
  }

  private update(dt: number) {
    if (!this.active || !this.plane) return;
    if ((G.mode as string) !== "plane") return void this.leave(true);
    this.t += dt;
    const inp = G.input;
    const thrIn = inp.axis(["KeyC", "ControlLeft", "TouchDown", "TouchThrottleDown"], ["Space", "TouchUp", "TouchThrottleUp", "TouchJump"]);
    const pitchIn = inp.axis(["KeyW", "ArrowUp"], ["KeyS", "ArrowDown"]) + inp.touchMove.y; // S / tirer = cabrer
    const turnIn = clamp(inp.axis(["KeyD", "ArrowRight"], ["KeyA", "ArrowLeft"]) - inp.touchMove.x, -1, 1);
    if (inp.hit("KeyV")) this.cam = (this.cam + 1) % 2;
    if (inp.hit("KeyG") && !this.onGround) {
      this.gearDown = !this.gearDown;
      bus.emit("toast", { text: this.gearDown ? "⚙️ Train sorti" : "⚙️ Train rentré" });
    }
    if (inp.hit("KeyR")) {
      bus.emit("fade");
      this.toRunway();
      bus.emit("toast", { text: "↩ Retour en bout de piste." });
    }
    if (inp.hit("KeyE", "KeyF")) {
      const r = this.leave();
      if (this.active) bus.emit("toast", { text: r });
      return;
    }
    this.throttle = clamp(this.throttle + thrIn * dt * 0.5, 0, 1);
    this.gear = damp(this.gear, this.gearDown ? 1 : 0, 2, dt);
    // vitesse : poussée − traînée (train sorti = plus de traînée), freins au sol si gaz à zéro
    const thrust = this.throttle * 9.5;
    const drag = 0.00018 * this.v * this.v * (1 + this.gear * 0.35) + (this.onGround ? (this.throttle < 0.05 ? 3.5 : 0.25) : 0);
    this.v = Math.max(0, this.v + (thrust - drag + (this.onGround ? 0 : -Math.sin(this.pitch) * 9.8)) * dt);
    const lift = clamp((this.v - 62) / 30, 0, 1); // décollage vers 75 m/s (≈ 270 km/h)
    if (this.onGround) {
      // au sol : on roule, on peut tourner doucement, cabrer seulement avec assez de vitesse
      this.yaw += turnIn * dt * clamp(this.v / 30, 0, 0.6) * 0.6;
      this.roll = damp(this.roll, 0, 4, dt);
      const wantPitch = pitchIn > 0 ? 0.16 * lift : 0;
      this.pitch = damp(this.pitch, wantPitch, 2, dt);
      this.vy = lift > 0.5 && this.pitch > 0.08 ? this.v * Math.sin(this.pitch) * 0.6 : 0;
      if (this.vy > 0.5) (this.onGround = false), G.audio.whoosh(2, 300, 1200, 0.12);
    } else {
      // en vol : roulis → virage, tangage → montée / descente, décrochage si trop lent
      this.roll = damp(this.roll, -turnIn * 0.6, 1.6, dt);
      this.yaw += -this.roll * dt * 0.55;
      this.pitch = clamp(this.pitch + pitchIn * dt * 0.45, -0.45, 0.4);
      if (Math.abs(pitchIn) < 0.05) this.pitch = damp(this.pitch, this.pitch * 0.7, 0.3, dt);
      if (lift < 0.6) {
        this.pitch = damp(this.pitch, -0.25, 0.8, dt); // décrochage : le nez tombe
        if (Math.random() < dt) bus.emit("toast", { text: "⚠️ DÉCROCHAGE — mettez les gaz (Espace) !", kind: "warn" });
      }
      this.vy = damp(this.vy, this.v * Math.sin(this.pitch) - (1 - lift) * 12, 2, dt);
    }
    const fwd = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.pos.addScaledVector(fwd, this.v * Math.cos(this.pitch) * dt);
    this.pos.y += this.vy * dt;
    this.pos.y = Math.min(this.pos.y, 4500);
    const g = this.ground(this.pos.x, this.pos.z);
    if (this.pos.y <= g && !this.onGround) {
      if (g <= SEA + 0.01 && G.physics.terrain(this.pos.x, this.pos.z) < SEA - 1) {
        bus.emit("toast", { text: "🌊 Amerrissage ! La garde côtière vous ramène sur la piste.", kind: "warn" });
        bus.emit("fade");
        this.toRunway();
        return;
      }
      const hard = this.vy < -7 || Math.abs(this.roll) > 0.35 || !this.gearDown;
      this.onGround = true;
      this.pos.y = g;
      bus.emit("shake", hard ? 0.9 : 0.3);
      G.audio.tone(90, 0.4, "sawtooth", 0.08, 50);
      if (hard) {
        this.v *= 0.5;
        this.gearDown = true;
        bus.emit("toast", { text: "💥 Atterrissage musclé… mais tout le monde va bien ! Gardez le train sorti et descendez doucement.", kind: "warn" });
      } else bus.emit("toast", { text: "🛬 Kiss landing ! Atterrissage parfait, commandant." });
      this.vy = 0;
      this.pitch = 0;
    }
    if (this.onGround) this.pos.y = this.ground(this.pos.x, this.pos.z);
    // avion
    const pl = this.plane;
    pl.root.position.copy(this.pos);
    pl.root.rotation.order = "YXZ";
    pl.root.rotation.set(this.pitch, this.yaw, this.roll);
    pl.update(dt, this.t, this.gear);
    // son moteur
    if (Math.random() < dt * 2) G.audio.whoosh(0.6, 120 + this.throttle * 300, 400 + this.throttle * 900, 0.02 + this.throttle * 0.04);
    // caméra
    pl.root.updateMatrixWorld();
    const want = this.cam === 0 ? pl.root.localToWorld(V3(0, 16, 78)) : pl.root.localToWorld(V3(0, 3.9, -16.6));
    const look = this.cam === 0 ? pl.root.localToWorld(V3(0, 4, -30)) : pl.root.localToWorld(V3(0, 3.2, -60));
    if (this.snap || this.cam === 1) (this.camPos.copy(want), (this.snap = false));
    else this.camPos.lerp(want, 1 - Math.exp(-dt * 5));
    const cg = G.physics.terrain(this.camPos.x, this.camPos.z) + 2;
    if (this.camPos.y < cg) this.camPos.y = cg;
    G.camera.position.copy(this.camPos);
    if (this.cam === 1) G.camera.up.copy(V3(0, 1, 0).applyQuaternion(pl.root.quaternion));
    G.camera.lookAt(look);
    G.camera.up.set(0, 1, 0);
    G.player.position.copy(this.pos);
    // tableau de bord
    if (Math.floor(this.t * 6) !== Math.floor((this.t - dt) * 6)) {
      const alt = Math.max(0, Math.round(this.pos.y - G.physics.terrain(this.pos.x, this.pos.z)));
      const hdg = Math.round(((-this.yaw * 180) / Math.PI + 360) % 360);
      this.info.innerHTML = `<div class="fh-row"><b>🧑‍✈️ Commandant de bord</b> · ${this.port.def.short}</div>
        <div class="fh-row"><span>${Math.round(this.v * 3.6)} km/h</span><span>ALT ${alt} m</span><span>V/S ${this.vy > 0 ? "+" : ""}${Math.round(this.vy)} m/s</span><span>CAP ${hdg}°</span><span>GAZ ${Math.round(this.throttle * 100)} %</span><span>${this.gearDown ? "⚙️ train sorti" : "train rentré"}</span></div>`;
    }
  }
}
