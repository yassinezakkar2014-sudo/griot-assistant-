// MAJORDOME ROYAL : GRIOT organise la journée (tâches à heure fixe, rappels à voix haute), tient un
// JOURNAL INTIME SECRET (ouvert uniquement avec le Face ID d'un administrateur), joue au PROF (quiz de
// maths, français et anglais qui rapportent des pièces) et sert d'INTERPRÈTE (mode traducteur).
// Tout reste dans l'appareil (stockage local), rien n'est envoyé ailleurs.
import { G, bus, normalize } from "../core";
import type { FaceID } from "./faceid";
import { LANGS } from "../ai/voice";

type Task = { id: number; time: string; text: string; done: boolean; day: string; rung?: boolean };
type Entry = { id: number; at: number; text: string; mood: string };
type Tab = "day" | "journal" | "prof" | "trad";

const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
};
const FR_LANG: Record<string, string> = { "en-US": "anglais", "es-ES": "espagnol", "pt-BR": "portugais", "de-DE": "allemand", "it-IT": "italien", "ar-SA": "arabe", "sw-KE": "swahili", "zh-CN": "chinois", "ja-JP": "japonais" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");

// ------------------------------------------------------------------ banque de questions du prof
type Q = { q: string; a: string[]; ok: number; why?: string };
const FR: Q[] = [
  { q: "Quel est le pluriel de « cheval » ?", a: ["chevals", "chevaux", "chevaus"], ok: 1 },
  { q: "« Nous ___ au palais. » (aller, présent)", a: ["allons", "allez", "vont"], ok: 0 },
  { q: "Quel mot est un adjectif ?", a: ["courir", "magnifique", "rapidement"], ok: 1 },
  { q: "« Ils ___ fini leurs devoirs. »", a: ["on", "ont", "onts"], ok: 1 },
  { q: "Le féminin de « roi » est…", a: ["reine", "roine", "royale"], ok: 0 },
  { q: "« Hier, je ___ au parc. » (aller, passé composé)", a: ["suis allé", "ai allé", "allais allé"], ok: 0 },
  { q: "Quel est le synonyme de « joyeux » ?", a: ["triste", "content", "fatigué"], ok: 1 },
  { q: "« Elle a ___ une lettre. »", a: ["écrire", "écrit", "écrite"], ok: 1 },
  { q: "Combien de syllabes dans « château » ?", a: ["1", "2", "3"], ok: 1 },
  { q: "Quel mot s'écrit correctement ?", a: ["aujourd'hui", "aujourdhui", "aujour d'hui"], ok: 0 },
  { q: "« Tu ___ très gentil. » (être, présent)", a: ["es", "est", "et"], ok: 0 },
  { q: "Le contraire de « grand » est…", a: ["petit", "gros", "long"], ok: 0 },
  { q: "« Les fleurs ___ belles. »", a: ["sont", "son", "sons"], ok: 0 },
  { q: "Quel est le nom dans la phrase « Le dragon vole » ?", a: ["vole", "dragon", "le"], ok: 1 },
  { q: "« Je ___ à la plage demain. » (aller, futur)", a: ["irai", "allerai", "vais aller-ai"], ok: 0 }
];
const EN: Q[] = [
  { q: "« Pomme » en anglais ?", a: ["apple", "pear", "orange"], ok: 0 },
  { q: "« I ___ a student. »", a: ["is", "am", "are"], ok: 1 },
  { q: "« Château » en anglais ?", a: ["castle", "house", "tower"], ok: 0 },
  { q: "Le passé de « go » ?", a: ["goed", "went", "gone"], ok: 1 },
  { q: "« Thank you » veut dire…", a: ["s'il te plaît", "merci", "bonjour"], ok: 1 },
  { q: "« She ___ two cats. »", a: ["have", "has", "having"], ok: 1 },
  { q: "« Rouge » en anglais ?", a: ["blue", "red", "green"], ok: 1 },
  { q: "« Where is the king? » veut dire…", a: ["Qui est le roi ?", "Où est le roi ?", "Quand est le roi ?"], ok: 1 },
  { q: "Le pluriel de « child » ?", a: ["childs", "children", "childes"], ok: 1 },
  { q: "« Mercredi » en anglais ?", a: ["Wednesday", "Thursday", "Tuesday"], ok: 0 },
  { q: "« They ___ playing football. »", a: ["is", "are", "am"], ok: 1 },
  { q: "« Couronne » en anglais ?", a: ["crown", "queen", "throne"], ok: 0 },
  { q: "« I can swim » veut dire…", a: ["Je peux nager", "Je vais nager", "J'ai nagé"], ok: 0 },
  { q: "Le contraire de « hot » ?", a: ["warm", "cold", "big"], ok: 1 },
  { q: "« Dix-sept » en anglais ?", a: ["seventy", "seventeen", "seven"], ok: 1 }
];
function mathQ(level: number): Q {
  const r = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
  const kind = r(0, level > 1 ? 3 : 1);
  let q: string, ans: number;
  if (kind === 0) {
    const a = r(10, 99 * level),
      b = r(10, 99 * level);
    (q = `${a} + ${b} = ?`), (ans = a + b);
  } else if (kind === 1) {
    const a = r(20, 99 * level),
      b = r(5, a);
    (q = `${a} − ${b} = ?`), (ans = a - b);
  } else if (kind === 2) {
    const a = r(2, 9 + level),
      b = r(2, 10);
    (q = `${a} × ${b} = ?`), (ans = a * b);
  } else {
    const b = r(2, 9),
      ans2 = r(2, 12);
    (q = `${b * ans2} ÷ ${b} = ?`), (ans = ans2);
  }
  const wrong = new Set<number>();
  while (wrong.size < 2) {
    const w = ans + r(-10, 10);
    if (w !== ans && w >= 0) wrong.add(w);
  }
  const a = [ans, ...wrong].sort(() => Math.random() - 0.5);
  return { q, a: a.map(String), ok: a.indexOf(ans) };
}

export class Butler {
  private tab: Tab = "day";
  private unlocked = false;
  private quiz: { subject: string; n: number; score: number; cur: Q; level: number; answered: boolean } | null = null;
  /** langue du mode interprète (null = désactivé) ; lue par GRIOT */
  translateTo: string | null = null;

  constructor(
    private openModal: (id: string, html: string, cls?: string) => HTMLElement,
    private onClose: (fn: () => void) => void,
    private faceid: FaceID,
    private isOpen: () => boolean
  ) {
    bus.on("ui:butler", (tab?: Tab) => this.open(tab ?? "day"));
    // les rappels sonnent toutes les 20 s si l'heure est passée
    setInterval(() => this.ring(), 20000);
    setTimeout(() => this.ring(), 4000);
  }

  // ---------------------------------------------------------------- données
  get tasks(): Task[] {
    return store.get<Task[]>("griot-day", []).filter((t) => t.day >= today());
  }
  private saveTasks(list: Task[]) {
    store.set("griot-day", list.sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time)));
  }
  addTask(time: string, text: string): string {
    const list = this.tasks;
    const now = new Date();
    const [h, m] = time.split(":").map(Number);
    // une heure déjà passée aujourd'hui → demain
    const day = h * 60 + m < now.getHours() * 60 + now.getMinutes() - 1 ? new Date(Date.now() + 864e5).toISOString().slice(0, 10) : today();
    list.push({ id: Date.now(), time, text, done: false, day });
    this.saveTasks(list);
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    if (this.isOpen() && this.tab === "day") this.render();
    return `C'est noté, Majesté : « ${text} » ${day === today() ? "aujourd'hui" : "demain"} à ${time.replace(":", " h ")}. Je vous le rappellerai.`;
  }

  /** « rappelle-moi de faire mes devoirs à 17h30 » */
  parseReminder(raw: string): string | null {
    const t = raw.replace(/^(griot|dis griot|ok griot)[ ,]*/i, "");
    const tm = /(?:à|a|vers|pour)?\s*(\d{1,2})\s*(?:h|heures?|:)\s*(\d{2})?/i.exec(t);
    if (!tm) return null;
    const h = Math.min(23, +tm[1]),
      m = Math.min(59, +(tm[2] ?? 0));
    let what = t
      .replace(tm[0], " ")
      .replace(/\b(rappelle[- ]?moi|rappel|n'oublie pas|pense a|pense à|ajoute|note|à mon planning|dans mon planning|à ma journée|de|d'|que je dois|qu'il faut)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!what) what = "Rappel royal";
    return this.addTask(`${pad(h)}:${pad(m)}`, what.charAt(0).toUpperCase() + what.slice(1));
  }

  summary(): string {
    const list = this.tasks.filter((t) => t.day === today() && !t.done);
    if (!list.length) return "Votre journée est libre, Majesté. Dites par exemple « rappelle-moi de faire mes devoirs à 17h30 ».";
    return `Votre programme, Majesté : ${list.map((t) => `${t.time.replace(":", " h ")}, ${t.text}`).join(" ; ")}.`;
  }

  private ring() {
    const now = new Date();
    const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const list = store.get<Task[]>("griot-day", []);
    let changed = false;
    for (const t of list) {
      if (t.rung || t.done || t.day !== today() || t.time > hm) continue;
      t.rung = true;
      changed = true;
      const msg = `⏰ Majesté, il est ${t.time.replace(":", " h ")} : ${t.text}.`;
      bus.emit("griot:say", { text: msg });
      bus.emit("toast", { text: msg, kind: "gold" });
      G.audio?.tone(880, 0.25, "sine", 0.1);
      setTimeout(() => G.audio?.tone(1175, 0.35, "sine", 0.1), 260);
      try {
        if ("Notification" in window && Notification.permission === "granted" && document.hidden) new Notification("GRIOT — rappel royal", { body: `${t.time} · ${t.text}` });
      } catch {}
    }
    if (changed) this.saveTasks(list);
  }

  // ---------------------------------------------------------------- interface
  open(tab: Tab) {
    this.tab = tab;
    this.render();
  }

  private render() {
    const tabs: [Tab, string][] = [
      ["day", "📅 Ma journée"],
      ["journal", "📔 Journal"],
      ["prof", "🎓 Prof"],
      ["trad", "🌍 Traducteur"]
    ];
    const card = this.openModal(
      "butler",
      `<h2>🎩 Majordome royal</h2>
       <div class="tabs inline">${tabs.map(([id, l]) => `<button data-bt="${id}" class="${id === this.tab ? "on" : ""}">${l}</button>`).join("")}</div>
       <div class="butler-body">${this.body()}</div>`,
      "butler"
    );
    this.onClose(() => {
      this.unlocked = false;
      this.faceid.stopCamera();
    });
    card.querySelectorAll<HTMLElement>("[data-bt]").forEach((b) => (b.onclick = () => ((this.tab = b.dataset.bt as Tab), this.render())));
    this.wire(card);
  }

  private body(): string {
    if (this.tab === "day") {
      const list = this.tasks;
      const rows = list.length
        ? list
            .map(
              (t) => `<div class="bt-task ${t.done ? "done" : ""}"><button class="bt-check" data-done="${t.id}">${t.done ? "✅" : "⬜"}</button>
                <b>${t.day === today() ? "" : "Demain · "}${t.time}</b><span>${esc(t.text)}</span><button class="icon" data-del="${t.id}">🗑</button></div>`
            )
            .join("")
        : `<p class="muted">Aucune tâche. Ajoutez-en une ci-dessous, ou dites « rappelle-moi de … à 17h ».</p>`;
      return `<p class="muted">GRIOT vous rappelle chaque tâche à voix haute, à l'heure dite.</p>
        <div class="bt-list">${rows}</div>
        <div class="row bt-add"><input type="time" data-f="time" value="${pad((new Date().getHours() + 1) % 24)}:00"><input data-f="text" placeholder="Ex. : devoirs de maths" maxlength="80"><button class="btn primary" data-f="add">Ajouter</button></div>
        <div class="row"><button class="btn" data-f="plan">✨ Journée type</button><button class="btn" data-f="say">🔊 Lire mon programme</button><button class="btn" data-f="clear">Effacer les tâches faites</button></div>`;
    }
    if (this.tab === "journal") {
      const admins = this.faceid.admins.length;
      if (!admins)
        return `<p>📔 Le journal intime est protégé par <b>Face ID</b>. Enregistrez d'abord votre visage (administrateur) pour l'ouvrir.</p>
          <button class="btn primary" data-f="enroll">🙂 Configurer Face ID</button>`;
      if (!this.unlocked)
        return `<p>🔒 Journal secret — seul un visage administrateur peut l'ouvrir.</p>
          <div class="fid-cam bt-cam"><video playsinline muted></video></div>
          <div class="fid-status">Touchez « Ouvrir » puis regardez la caméra.</div>
          <button class="btn primary" data-f="unlock">🙂 Ouvrir avec mon visage</button>`;
      const entries = store.get<Entry[]>("griot-journal", []);
      return `<p class="muted">🔓 Ouvert — il se reverrouille dès que vous fermez cette fenêtre. Rien ne quitte l'appareil.</p>
        <div class="row bt-moods">${["😀", "🙂", "😐", "😢", "😡", "😴", "🤩"].map((m, i) => `<button class="${i === 1 ? "on" : ""}" data-mood="${m}">${m}</button>`).join("")}</div>
        <textarea data-f="entry" rows="4" placeholder="Cher journal, aujourd'hui…" maxlength="4000"></textarea>
        <div class="row"><button class="btn primary" data-f="write">Écrire</button></div>
        <div class="bt-entries">${entries
          .slice()
          .reverse()
          .map((e) => `<div class="bt-entry"><small>${e.mood} ${new Date(e.at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</small><p>${esc(e.text).replace(/\n/g, "<br>")}</p><button class="icon" data-jdel="${e.id}">🗑</button></div>`)
          .join("") || '<p class="muted">Aucune page pour l\'instant.</p>'}</div>`;
    }
    if (this.tab === "prof") {
      const best = store.get<Record<string, number>>("griot-prof", {});
      if (!this.quiz)
        return `<p>🎓 GRIOT professeur : 10 questions, <b>+5 pièces</b> par bonne réponse, <b>+25</b> si 10/10.</p>
          <div class="bt-subjects">
            <button class="btn" data-sub="maths">➗ Maths<small>record ${best.maths ?? 0}/10</small></button>
            <button class="btn" data-sub="francais">📖 Français<small>record ${best.francais ?? 0}/10</small></button>
            <button class="btn" data-sub="anglais">🇬🇧 Anglais<small>record ${best.anglais ?? 0}/10</small></button>
          </div>`;
      const z = this.quiz;
      if (z.n >= 10)
        return `<div class="bt-result"><div class="big">${z.score}/10</div><p>${z.score === 10 ? "🏆 Parfait, Majesté !" : z.score >= 7 ? "👏 Très bien !" : z.score >= 4 ? "🙂 Pas mal, on continue !" : "💪 On révise et on recommence !"}</p>
          <button class="btn primary" data-sub="${z.subject}">Rejouer</button><button class="btn" data-f="quizback">Autre matière</button></div>`;
      return `<div class="bt-quiz"><small>${z.subject.toUpperCase()} · question ${z.n + 1}/10 · score ${z.score}</small>
        <h3 class="bt-q">${esc(z.cur.q)}</h3>
        <div class="bt-answers">${z.cur.a.map((a, i) => `<button class="btn" data-ans="${i}">${esc(a)}</button>`).join("")}</div>
        <div class="bt-feedback"></div></div>`;
    }
    // traducteur
    const on = this.translateTo;
    return `<p>🌍 <b>Mode interprète</b> : tout ce que vous dites ou écrivez à GRIOT est traduit et prononcé dans la langue choisie.</p>
      <div class="row"><select data-f="lang">${LANGS.filter((l) => !l.code.startsWith("fr")).map((l) => `<option value="${l.code}" ${l.code === on ? "selected" : ""}>${l.label}</option>`).join("")}</select>
      <button class="btn ${on ? "" : "primary"}" data-f="tron">${on ? "Changer de langue" : "Activer l'interprète"}</button>${on ? '<button class="btn" data-f="troff">Arrêter</button>' : ""}</div>
      <p class="muted">${on ? `✅ Actif : ${LANGS.find((l) => l.code === on)?.label}. Parlez avec le micro ou écrivez dans le chat. Dites « arrête le traducteur » pour finir.` : "Il faut le cerveau IA de GRIOT (clé ou serveur) pour traduire."}</p>
      <h3>Traduction rapide</h3>
      <div class="row"><input data-f="quick" placeholder="Texte à traduire…"><button class="btn primary" data-f="go">Traduire</button></div>`;
  }

  private wire(card: HTMLElement) {
    const q = <T extends HTMLElement>(s: string) => card.querySelector<T>(s);
    // --- journée
    q<HTMLButtonElement>('[data-f="add"]')?.addEventListener("click", () => {
      const time = q<HTMLInputElement>('[data-f="time"]')!.value || "12:00";
      const text = q<HTMLInputElement>('[data-f="text"]')!.value.trim();
      if (!text) return;
      bus.emit("toast", { text: this.addTask(time, text) });
      this.render();
    });
    q<HTMLButtonElement>('[data-f="plan"]')?.addEventListener("click", () => {
      const plan: [string, string][] = [
        ["07:30", "Réveil royal et petit-déjeuner"],
        ["12:30", "Déjeuner"],
        ["17:00", "Devoirs (30 min avec le Prof GRIOT)"],
        ["18:00", "Temps libre : AISAM"],
        ["19:30", "Dîner"],
        ["21:00", "Préparer le sac et se coucher"]
      ];
      const list = this.tasks;
      for (const [time, text] of plan) if (!list.some((t) => t.day === today() && t.time === time)) this.addTask(time, text);
      this.render();
    });
    q<HTMLButtonElement>('[data-f="say"]')?.addEventListener("click", () => bus.emit("griot:say", { text: this.summary() }));
    q<HTMLButtonElement>('[data-f="clear"]')?.addEventListener("click", () => (this.saveTasks(store.get<Task[]>("griot-day", []).filter((t) => !t.done && t.day >= today())), this.render()));
    card.querySelectorAll<HTMLElement>("[data-done]").forEach(
      (b) =>
        (b.onclick = () => {
          const list = store.get<Task[]>("griot-day", []);
          const t = list.find((x) => x.id === +b.dataset.done!);
          if (t) t.done = !t.done;
          this.saveTasks(list);
          if (t?.done) G.audio?.reward?.();
          this.render();
        })
    );
    card.querySelectorAll<HTMLElement>("[data-del]").forEach((b) => (b.onclick = () => (this.saveTasks(store.get<Task[]>("griot-day", []).filter((x) => x.id !== +b.dataset.del!)), this.render())));
    // --- journal
    q<HTMLButtonElement>('[data-f="enroll"]')?.addEventListener("click", () => bus.emit("ui:faceid"));
    q<HTMLButtonElement>('[data-f="unlock"]')?.addEventListener("click", async () => {
      const status = q<HTMLElement>(".fid-status")!;
      const name = await this.faceid.recognize(q<HTMLVideoElement>("video")!, status, 25000);
      this.faceid.stopCamera();
      if (name) {
        this.unlocked = true;
        bus.emit("toast", { text: `📔 Journal ouvert pour ${name}.` });
        this.render();
      }
    });
    let mood = "🙂";
    card.querySelectorAll<HTMLElement>("[data-mood]").forEach(
      (b) =>
        (b.onclick = () => {
          mood = b.dataset.mood!;
          card.querySelectorAll("[data-mood]").forEach((x) => x.classList.toggle("on", x === b));
        })
    );
    q<HTMLButtonElement>('[data-f="write"]')?.addEventListener("click", () => {
      const text = q<HTMLTextAreaElement>('[data-f="entry"]')!.value.trim();
      if (!text || !this.unlocked) return;
      const list = store.get<Entry[]>("griot-journal", []);
      list.push({ id: Date.now(), at: Date.now(), text, mood });
      store.set("griot-journal", list);
      this.render();
    });
    card.querySelectorAll<HTMLElement>("[data-jdel]").forEach(
      (b) =>
        (b.onclick = () => {
          if (!this.unlocked || !confirm("Supprimer cette page du journal ?")) return;
          store.set("griot-journal", store.get<Entry[]>("griot-journal", []).filter((e) => e.id !== +b.dataset.jdel!));
          this.render();
        })
    );
    // --- prof
    card.querySelectorAll<HTMLElement>("[data-sub]").forEach((b) => (b.onclick = () => this.startQuiz(b.dataset.sub!)));
    q<HTMLButtonElement>('[data-f="quizback"]')?.addEventListener("click", () => ((this.quiz = null), this.render()));
    card.querySelectorAll<HTMLElement>("[data-ans]").forEach((b) => (b.onclick = () => this.answer(+b.dataset.ans!, card)));
    // --- traducteur
    const lang = () => q<HTMLSelectElement>('[data-f="lang"]')!.value;
    q<HTMLButtonElement>('[data-f="tron"]')?.addEventListener("click", () => {
      bus.emit("toast", { text: this.setTranslate(lang()) });
      this.render();
    });
    q<HTMLButtonElement>('[data-f="troff"]')?.addEventListener("click", () => {
      bus.emit("toast", { text: this.setTranslate(null) });
      this.render();
    });
    q<HTMLButtonElement>('[data-f="go"]')?.addEventListener("click", () => {
      const text = q<HTMLInputElement>('[data-f="quick"]')!.value.trim();
      if (!text) return;
      const L = LANGS.find((l) => l.code === lang())?.label ?? "anglais";
      bus.emit("griot:command", `Traduis en ${L} (réponds uniquement par la traduction) : ${text}`);
      bus.emit("toast", { text: "Traduction envoyée à GRIOT (voir le chat)." });
    });
  }

  setTranslate(code: string | null): string {
    this.translateTo = code;
    bus.emit("griot:translate", code);
    if (!code) return "Mode interprète arrêté. Je reparle français.";
    return `🌍 Interprète activé : je traduis tout en ${FR_LANG[code] ?? code}. Dites « arrête le traducteur » pour finir.`;
  }

  /** « traducteur en espagnol » → code de langue */
  static langFrom(text: string): string | null {
    const t = normalize(text);
    const map: [RegExp, string][] = [
      [/anglais|english/, "en-US"],
      [/espagnol|spanish/, "es-ES"],
      [/portugais/, "pt-BR"],
      [/allemand|german/, "de-DE"],
      [/italien/, "it-IT"],
      [/arabe/, "ar-SA"],
      [/swahili/, "sw-KE"],
      [/chinois|mandarin/, "zh-CN"],
      [/japonais/, "ja-JP"]
    ];
    return map.find(([r]) => r.test(t))?.[1] ?? null;
  }

  // ---------------------------------------------------------------- quiz
  startQuiz(subject: string) {
    const level = Math.min(3, 1 + Math.floor((store.get<Record<string, number>>("griot-prof", {})[subject] ?? 0) / 4));
    this.quiz = { subject, n: 0, score: 0, level, cur: this.next(subject, level), answered: false };
    this.tab = "prof";
    this.render();
  }
  private used = new Set<string>();
  private next(subject: string, level: number): Q {
    if (subject === "maths") return mathQ(level);
    const bank = subject === "anglais" ? EN : FR;
    let q = bank[Math.floor(Math.random() * bank.length)];
    for (let i = 0; i < 20 && this.used.has(q.q); i++) q = bank[Math.floor(Math.random() * bank.length)];
    this.used.add(q.q);
    if (this.used.size > bank.length - 3) this.used.clear();
    // mélange des réponses
    const order = q.a.map((_, i) => i).sort(() => Math.random() - 0.5);
    return { q: q.q, a: order.map((i) => q.a[i]), ok: order.indexOf(q.ok) };
  }
  private answer(i: number, card: HTMLElement) {
    const z = this.quiz;
    if (!z || z.answered) return;
    z.answered = true;
    const good = i === z.cur.ok;
    const btns = card.querySelectorAll<HTMLElement>("[data-ans]");
    btns.forEach((b, k) => b.classList.add(k === z.cur.ok ? "good" : k === i ? "bad" : "dim"));
    const fb = card.querySelector<HTMLElement>(".bt-feedback")!;
    if (good) {
      z.score++;
      G.economy?.add?.(5, "Prof GRIOT");
      G.audio?.tone(880, 0.15, "sine", 0.08);
      fb.textContent = ["Bravo !", "Exact !", "Parfait !", "Excellent, Majesté !"][Math.floor(Math.random() * 4)] + " +5 pièces";
    } else {
      G.audio?.tone(220, 0.25, "triangle", 0.06);
      fb.textContent = `Presque ! La bonne réponse : ${z.cur.a[z.cur.ok]}`;
    }
    setTimeout(() => {
      z.n++;
      if (z.n >= 10) {
        const best = store.get<Record<string, number>>("griot-prof", {});
        if ((best[z.subject] ?? 0) < z.score) (best[z.subject] = z.score), store.set("griot-prof", best);
        if (z.score === 10) G.economy?.add?.(25, "10/10 au Prof GRIOT"), G.fireworks?.show?.(10);
      } else {
        z.cur = this.next(z.subject, z.level);
        z.answered = false;
      }
      if (this.isOpen()) this.render();
    }, good ? 900 : 1800);
  }
}
