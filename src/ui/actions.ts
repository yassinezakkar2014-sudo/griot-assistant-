// MENU D'ACTIONS (touche Tab, bouton ⋯ sur téléphone, bouton Y à la manette) : toutes les actions du mode
// en cours au même endroit — plus besoin de retenir des dizaines de touches.
import { G, bus } from "../core";

interface Act {
  icon: string;
  label: string;
  key?: string; // touche simulée
  fn?: () => void;
}

/** Simule une touche (le jeu ET l'interface la reçoivent, comme un vrai clavier). */
export function pressKey(code: string, hold = 90) {
  const key = code === "Escape" ? "Escape" : code === "Enter" ? "Enter" : code === "Tab" ? "Tab" : "";
  document.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true }));
  setTimeout(() => document.dispatchEvent(new KeyboardEvent("keyup", { code, key, bubbles: true })), hold);
}

function list(): Act[] {
  const mode = G.mode as string;
  const common: Act[] = [
    { icon: "🗺", label: "Carte", key: "KeyM" },
    { icon: "🎙", label: "Parler à GRIOT (micro)", key: "KeyT" },
    { icon: "🎯", label: "Missions", key: "KeyJ" },
    { icon: "☰", label: "Menu", key: "KeyP" }
  ];
  if (mode === "ship")
    return [
      { icon: "⏻", label: "Moteurs", key: "KeyR" },
      { icon: "🛬", label: "Atterrir", key: "KeyH" },
      { icon: "🚀", label: "Supersonique", key: "KeyB" },
      { icon: "🌊", label: G.ship?.submarine ? "Désactiver le Mode Aqua" : "Mode Aqua (sous-marin)", key: "KeyN" },
      ...(G.ship?.submarine ? [{ icon: "📡", label: "Sonar à trésors", key: "KeyG" }] : []),
      { icon: "👁‍🗨", label: "Furtif", key: "KeyK" },
      { icon: "🛋", label: "Cabine", key: "KeyI" },
      { icon: "🌌", label: "Aller dans l'espace", key: "KeyO" },
      { icon: "💡", label: "Feux", key: "KeyL" },
      { icon: "🎥", label: "Changer de vue", key: "KeyV" },
      { icon: "⇲", label: "Sortir du vaisseau", key: "KeyE" },
      ...common
    ];
  if (mode === "car")
    return [
      { icon: "🤖", label: "Pilote automatique", key: "KeyY" },
      { icon: "💡", label: "Phares", key: "KeyL" },
      { icon: "📯", label: "Klaxon", key: "KeyH" },
      { icon: "🎥", label: "Changer de vue", key: "KeyV" },
      { icon: "⇲", label: "Sortir de la voiture", key: "KeyE" },
      ...common
    ];
  if (mode === "boat")
    return [
      { icon: "🌍", label: "Voyage vers une nation", fn: () => G.yacht.voyagePanel() },
      { icon: "⚡", label: "Supersonique", key: "KeyB" },
      { icon: "👁", label: "Furtif", key: "KeyK" },
      { icon: "🎥", label: "Changer de vue", key: "KeyV" },
      { icon: "🛏", label: "Suite royale (cabine)", fn: () => G.yachtCabin.enter() },
      { icon: "🚶", label: "Aller sur le pont", key: "KeyE" },
      { icon: "🛥", label: "Débarquer", fn: () => void G.yacht.disembark() },
      ...common
    ];
  if (mode === "ride" && G.dragons?.riding) return [{ icon: "🔥", label: "Souffle de feu (F)", key: "KeyF" }, { icon: "⇲", label: "Descendre du dragon", key: "KeyK" }, ...common];
  if (mode === "ride" && (G as any).steed?.riding) return [{ icon: (G as any).steed.form === "eau" ? "🧊" : "🌊", label: "Changer de forme (R)", key: "KeyR" }, { icon: "🐎", label: (G as any).steed.gallop ? "Ralentir (trot)" : "Galop", fn: () => ((G as any).steed.gallop = !(G as any).steed.gallop) }, { icon: "⤴", label: "Sauter", key: "Space" }, { icon: "⇲", label: "Descendre", key: "KeyE" }, ...common];
  if (mode === "ride") return [{ icon: "⇲", label: "Descendre", key: "KeyE" }, ...common];
  const eye = G.eye?.active;
  const pvp = G.pvp?.on;
  const pk = G.peacock?.active;
  const mq = G.miraculous?.hero;
  const el = G.elements?.elem;
  const fl = G.flight?.active;
  const foot: Act[] = [
    ...((G as any).rampart?.phase === "rise" || (G as any).rampart?.phase === "run" ? [{ icon: "❄️", label: "GELER LA VAGUE (G)", key: "KeyG" }] : []),
    { icon: "🪽", label: fl ? "Atterrir" : "Voler (Y)", key: "KeyY" },
    { icon: "🪽", label: "Ailes d'ange", fn: () => G.flight.setKind("ailes") },
    { icon: "🦸", label: "Cape royale", fn: () => G.flight.setKind("cape") },
    { icon: "🚀", label: "Jet-pack turbo", fn: () => G.flight.setKind("jetpack") },
    ...(fl ? [{ icon: "🌀", label: "Tonneau (X)", key: "KeyX" }, { icon: "➰", label: "Looping", fn: () => G.flight.looping() }] : []),
    { icon: "🐉", label: G.dragons?.model ? `Chevaucher mon dragon (K) · niv. ${G.dragons.level()}` : "Dragons : aller au Nid", fn: () => (G.dragons?.model ? G.dragons.toggleRide() : bus.emit("griot:say", { text: "emmène-moi au nid des dragons" })) },
    { icon: "👗", label: "Garde-robe", fn: () => G.fashion.open() },
    { icon: "📸", label: "Mode photo", fn: () => G.photo.toggle(true) },
    { icon: "🖼", label: "Ma galerie photo", fn: () => G.photo.openGallery() },
    { icon: "🎉", label: G.events?.active ? `Événement : ${G.events.active}` : "Événements spéciaux", fn: () => G.events.open() },
    { icon: "🎧", label: "Concert / DJ", fn: () => G.concert.openPanel() },
    { icon: "🌪", label: "Tempête de sable", fn: () => G.desert.sandstorm() },
    { icon: "🍂", label: `Saison suivante (${G.seasons?.season ?? ""})`, fn: () => G.seasons.next() },
    { icon: "💼", label: G.economy?.job ? `Métier : ${G.economy.job.name}` : "Métiers et argent", fn: () => G.economy.jobsPanel() },
    { icon: "🛍", label: "Boutique royale", fn: () => G.economy.shopPanel() },
    { icon: el ? el.icon : "🔥", label: el ? `Élément ${el.name} (niv. ${G.elements.level()})` : "Pouvoirs élémentaires", fn: () => G.elements.panelOpen() },
    ...(el ? [{ icon: el.icon, label: el.shot, key: "KeyG" }, { icon: "🌀", label: el.move, key: "KeyH" }, { icon: "💥", label: el.burst, key: "KeyN" }] : []),
    { icon: "🚩", label: G.clans?.clan ? `Clan ${G.clans.clan.emblem} ${G.clans.clan.name}` : "Clans et territoires", fn: () => G.clans.open() },
    { icon: "🐠", label: "Plonger vers Atlantis Royale", fn: () => bus.emit("toast", { text: G.underwater.dive() }) },
    { icon: "💎", label: mq ? `Bijoux Royaux (${mq.name})` : "Bijoux Royaux : se transformer en héros", fn: () => G.miraculous.choose() },
    ...(mq
      ? [
          { icon: "🪀", label: mq.tool, key: "KeyR" },
          { icon: "✨", label: mq.power, fn: () => G.miraculous.power() },
          { icon: "↩️", label: "Détransformation", fn: () => G.miraculous.detransform() }
        ]
      : []),
    { icon: "🦚", label: pk ? "Détransformation (Paonne Royale)" : "Transformation : Paonne Royale", fn: () => G.peacock.toggle() },
    ...(pk
      ? [
          { icon: "🪭", label: "Éventail-lames", key: "KeyQ" },
          { icon: "🛡", label: "Roue de plumes (protection)", fn: () => G.peacock.wheel() },
          { icon: "🐦", label: "Créature-plume alliée", fn: () => G.peacock.summon() }
        ]
      : []),
    ...(pvp ? [{ icon: "👊", label: "Coup (PvP)", key: "KeyF" }, { icon: "🔥", label: "Tir d'énergie (PvP)", key: "KeyQ" }] : []),
    { icon: "⚔️", label: pvp ? "Désactiver le PvP" : "Activer le PvP (entre amis)", fn: () => G.pvp.toggle() },
    { icon: "🏟", label: "Aller à l'Arène royale", fn: () => bus.emit("toast", { text: G.pvp.enterArena() }) },
    { icon: "👁", label: eye ? "Désactiver l'Œil Céleste" : "Œil Céleste", key: "KeyO" },
    ...(eye
      ? [
          { icon: "🔭", label: "Zoom lointain", key: "KeyZ" },
          { icon: "👐", label: "Rafale de paumes", key: "KeyR" },
          { icon: "🌀", label: "Rotation céleste", key: "KeyC" }
        ]
      : []),
    { icon: "🧘", label: "Méditer (recharger l'énergie)", fn: () => G.eye.meditate() },
    { icon: "🔱", label: "Mission d'équipe : Sceaux célestes", fn: () => bus.emit("toast", { text: G.eye.sealHint() }) },
    { icon: "🙈", label: "Lancer un cache-cache", fn: () => bus.emit("toast", { text: G.eye.startHide() }) },
    { icon: "🎭", label: G.player.secret ? "Retirer l'identité secrète" : "Identité secrète", fn: () => (G.player.setSecret(!G.player.secret), bus.emit("toast", { text: G.player.secret ? "🎭 Identité secrète : les autres joueurs voient « Héros masqué »." : "Identité révélée." })) },
    { icon: "❄️", label: (G as any).frost?.on ? "Endormir la magie du givre" : "Magie du givre", fn: () => bus.emit("toast", { text: (G as any).frost.toggle() }) },
    ...((G as any).frost?.on
      ? [
          { icon: "💠", label: "Rafale de givre", key: "KeyG" },
          { icon: "👣", label: "Pas de givre (marcher sur l'eau)", key: "KeyH" },
          { icon: "🌨️", label: "Tempête de neige", key: "KeyN" },
          { icon: "❄️", label: "Sculpture de glace", key: "Digit1" },
          { icon: "🌉", label: "Pont de glace", key: "Digit2" },
          { icon: "👗", label: "Robes de givre", key: "Digit3" },
          { icon: "🏔️", label: "Pics de Cristal / château", key: "Digit4" },
          { icon: "🐎", label: (G as any).steed?.model ? "Écume : eau ↔ glace" : "Appeler Écume (cheval)", key: "Digit5" },
          { icon: "🌊", label: (G as any).rampart?.phase === "frozen" ? "Faire fondre le rempart" : "Rempart des marées", key: "Digit6" }
        ]
      : []),
    { icon: "⚡", label: "Super vitesse", key: "KeyU" },
    { icon: "😀", label: "Emotes", key: "KeyB" },
    { icon: "🎥", label: "Vue 1re / 3e personne", key: "KeyV" }
  ];
  if (G.mecha?.active) foot.push({ icon: "💥", label: "Canon du Titan", key: "KeyG" }, { icon: "🌋", label: "Frappe au sol", key: "Digit1" });
  else if (G.armor?.worn)
    foot.push(
      { icon: "🔆", label: "Rayon", key: "KeyG" },
      { icon: "🌀", label: "Onde de choc", key: "Digit1" },
      { icon: "🛡", label: "Bouclier", key: "Digit2" },
      { icon: "⚡", label: "Surcharge", key: "Digit3" },
      { icon: "👁", label: "Vision", key: "Digit4" },
      { icon: "🎭", label: "Masque", key: "KeyX" }
    );
  return [...foot, ...common];
}

export class ActionMenu {
  open = false;
  private el!: HTMLElement;
  private sel = 0;
  private acts: Act[] = [];

  build() {
    this.el = document.createElement("div");
    this.el.className = "action-menu";
    this.el.hidden = true;
    document.body.appendChild(this.el);
    this.el.onclick = (e) => {
      const i = (e.target as HTMLElement).closest<HTMLElement>("[data-i]")?.dataset.i;
      if (i !== undefined) this.run(Number(i));
      else if ((e.target as HTMLElement).closest("[data-close]")) this.toggle(false);
    };
    // clavier : Tab ouvre/ferme ; quand le menu est ouvert, flèches / Entrée / Échap / chiffres le pilotent
    addEventListener(
      "keydown",
      (e) => {
        if (G.uiFocus || !document.body.classList.contains("aisam")) return;
        if (e.code === "Tab") {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.toggle();
          return;
        }
        if (!this.open) return;
        const nav = ["ArrowUp", "ArrowDown", "Enter", "Escape", "NumpadEnter"].includes(e.code) || /^Digit[1-9]$/.test(e.code);
        if (!nav) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.code === "ArrowUp") this.move(-1);
        else if (e.code === "ArrowDown") this.move(1);
        else if (e.code === "Enter" || e.code === "NumpadEnter") this.run(this.sel);
        else if (e.code === "Escape") this.toggle(false);
        else this.run(Number(e.code.slice(5)) - 1);
      },
      true
    );
    bus.on("mode", () => this.open && this.render());
  }

  toggle(on = !this.open) {
    this.open = on;
    this.el.hidden = !on;
    if (on) {
      this.acts = list();
      this.sel = 0;
      this.render();
      G.input.unlock();
    }
  }

  private move(d: number) {
    this.sel = (this.sel + d + this.acts.length) % this.acts.length;
    this.render();
  }

  private render() {
    this.acts = list();
    this.el.innerHTML = `<div class="am-title">Actions <small>Tab · ▲▼ · Entrée</small><button data-close="1">✕</button></div>${this.acts
      .map((a, i) => `<button data-i="${i}" class="${i === this.sel ? "sel" : ""}"><span>${a.icon}</span>${a.label}${i < 9 ? `<kbd>${i + 1}</kbd>` : ""}</button>`)
      .join("")}`;
  }

  private run(i: number) {
    const a = this.acts[i];
    if (!a) return;
    this.toggle(false);
    if (a.fn) a.fn();
    else if (a.key) setTimeout(() => pressKey(a.key!), 30);
  }
}
