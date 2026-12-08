// Contexte partagé du jeu. Les modules lisent G à l'exécution (jamais au chargement),
// ce qui évite les dépendances circulaires.
import type * as THREE from "three";
import type { Physics } from "./engine/physics";
import type { Input } from "./engine/input";
import type { AudioFX } from "./engine/audio";
import type { Interactions } from "./game/interact";
import type { Player } from "./game/player";
import type { Ship } from "./game/ship";
import type { ArmorSystem } from "./game/armor";
import type { Palace } from "./world/palace";
import type { Environment } from "./engine/environment";
import type { Missions } from "./game/missions";
import type { World } from "./world/world";
import type { Multiplayer } from "./net/multiplayer";
import type { CarSystem } from "./game/car";
import type { Autopilot } from "./game/autopilot";
import type { Weather, Fireworks } from "./game/weather";
import type { Traffic, Treasure, ThemePark, Races, Tour } from "./game/leisure";
import type { Yacht } from "./game/megayacht";
import type { YachtCabin } from "./game/yachtcabin";
import type { CelestialEye } from "./game/celestialeye";
import type { Pvp } from "./game/pvp";
import type { Peacock } from "./game/peacock";
import type { Miraculous } from "./game/miraculous";
import type { Economy } from "./game/economy";
import type { Elements } from "./game/elements";
import type { Underwater } from "./game/underwater";
import type { Clans } from "./game/clans";
import type { FlightPowers } from "./game/flight";
import type { Seasons } from "./game/seasons";
import type { IceKingdom } from "./game/ice";
import type { Interiors } from "./game/interiors";
import type { GrandPalace } from "./world/grandpalace";
import type { Dragons } from "./game/dragons";
import type { Desert } from "./game/desert";
import type { Fashion } from "./game/fashion";
import type { Concert } from "./game/concert";
import type { SpecialEvents } from "./game/events";
import type { PhotoMode } from "./game/photo";
import type { EmoteWheel } from "./ui/emotes";
import type { ActionMenu } from "./ui/actions";
import type { Gamepads } from "./engine/gamepad";
import type { ImperialGarage } from "./game/garage";
import type { AntiAir } from "./world/antiair";
import type { Passenger } from "./net/passenger";
import type { Cabin } from "./game/cabin";
import type { Combat } from "./game/combat";
import type { Space } from "./game/space";
import type { Deco } from "./game/deco";
import type { Mecha } from "./game/mecha";
import type { Train } from "./game/train";
import type { Airports } from "./game/airport";
import type { ImperialPalace } from "./world/imperial";
import type { AirCabin } from "./game/aircabin";

export type Mode = "foot" | "ship" | "inspect" | "cinematic" | "car" | "passenger" | "ride" | "boat";

export interface GameContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  physics: Physics;
  input: Input;
  audio: AudioFX;
  interact: Interactions;
  player: Player;
  ship: Ship; // vaisseau actif (celui qu'on pilote ou le dernier utilisé)
  ships: Ship[];
  armor: ArmorSystem;
  palace: Palace;
  env: Environment;
  missions: Missions;
  world: World;
  net: Multiplayer;
  cars: CarSystem;
  autopilot: Autopilot;
  weather: Weather;
  fireworks: Fireworks;
  traffic: Traffic;
  treasure: Treasure;
  park: ThemePark;
  yacht: Yacht;
  yachtCabin: YachtCabin;
  eye: CelestialEye;
  pvp: Pvp;
  peacock: Peacock;
  miraculous: Miraculous;
  economy: Economy;
  elements: Elements;
  underwater: Underwater;
  clans: Clans;
  flight: FlightPowers;
  seasons: Seasons;
  ice: IceKingdom;
  interiors: Interiors;
  grand: GrandPalace;
  dragons: Dragons;
  desert: Desert;
  fashion: Fashion;
  concert: Concert;
  events: SpecialEvents;
  photo: PhotoMode;
  emotes: EmoteWheel;
  actions: ActionMenu;
  gamepad: Gamepads;
  races: Races;
  tour: Tour;
  garage: ImperialGarage;
  antiair: AntiAir;
  passenger: Passenger;
  cabin: Cabin;
  combat: Combat;
  space: Space;
  deco: Deco;
  mecha: Mecha;
  train: Train;
  airports: Airports;
  imperial: ImperialPalace;
  airCabin: AirCabin;
  mode: Mode;
  time: number; // secondes écoulées
  uiFocus: boolean; // vrai quand un champ texte / menu a le focus
  mobile: boolean;
}

export const G = {} as GameContext;

// Petit bus d'événements typé de façon souple.
type Handler = (data?: any) => void;
const handlers = new Map<string, Set<Handler>>();
export const bus = {
  on(evt: string, fn: Handler) {
    if (!handlers.has(evt)) handlers.set(evt, new Set());
    handlers.get(evt)!.add(fn);
    return () => handlers.get(evt)!.delete(fn);
  },
  emit(evt: string, data?: any) {
    handlers.get(evt)?.forEach((fn) => {
      try {
        fn(data);
      } catch (e) {
        console.error(`[bus:${evt}]`, e);
      }
    });
  }
};

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
