// Compréhension locale des commandes (FR / EN / ES) — instantanée et hors-ligne.
// Les demandes qui ne sont pas des commandes du royaume partent vers le modèle d'IA.
import { normalize } from "../core";
import { COLORS, floorFromText, placeFromText } from "./actions";

export interface Intent {
  action: string;
  target?: string | null;
}

const V = {
  open: /\b(ouvr\w*|open\w*|abre|abrir|deverrouill\w*|unlock)\b/,
  close: /\b(ferm\w*|close|cierra|cerrar|verrouill\w*)\b/,
  go: /\b(va|vais|aller|allons|amene|emmene|conduis|monte|descends|go|take|bring|show|montre|affiche|ve|lleva|muestra|direction|rends|rejoins|teleport\w*)\b/,
  fly: /\b(emmene|amene|conduis|take me|fly|vole|volons|pilote|lleva|explor\w*|survol\w*|balade|voyag\w*|travel)\b/,
  ship: /\b(vaisseau|talon|ship|jet|avion|nave|chasseur|fighter|appareil|faucon)\b/,
  armor: /\b(armure|armor|armour|suit|combinaison|armadura|tenue de combat)\b/
};

function clause(raw: string): Intent | null {
  const t = normalize(raw).replace(/^(griot|grio|hey griot|ok griot|dis griot)[ ,]*/, "");
  if (!t) return null;

  // module de jeu AISAM (variantes fréquentes de la reconnaissance vocale)
  const AISAM = /\b(aisam|a isam|aissam|aysam|eisam|haisam|isam|issam|aizam|ai sam|a sam|et sam|hey sam)\b/;
  if (AISAM.test(t)) {
    if (/\b(desactiv\w*|ferme\w*|quitt\w*|arret\w*|stop|eteins|veille|close|exit|deactivate)\b/.test(t)) return { action: "aisam_off" };
    return { action: "aisam_on" };
  }
  if (/\b(passager|monte avec|monter avec|embarque avec|je viens avec|rejoins \w+ en passager)\b/.test(t)) return { action: "ride", target: t.replace(/.*\b(avec|rejoins)\b/, "") };
  if (/\b(multi ?joueurs?|multiplayer|joueurs connectes|qui est (la|connecte)|mes amis|jouer avec)\b/.test(t)) return { action: "multiplayer" };
  if (/\b(tais.toi|silence|chut|stop talking|arrete de parler|calla)\b/.test(t)) return { action: "stop_voice" };
  if (/\b(diagnostic|diagnostique|diag|teste ton (cerveau|moteur|ia)|teste l ia|pourquoi tu (ne )?reponds pas)\b/.test(t)) return { action: "diag" };
  if (/^(aide|help|ayuda|que peux.tu faire|what can you do|commandes)\b/.test(t)) return { action: "help" };
  if (/\b(sauvegard\w*|save|guardar)\b/.test(t) && !/projet/.test(t)) return { action: "save" };
  // --- majordome, journal, prof, traducteur ---
  if (/\b(traducteur|interprete|mode traduction|mode interprete)\b/.test(t)) {
    if (/\b(arrete|stop|desactiv\w*|coupe|quitte|enleve|fin)\b/.test(t)) return { action: "translator", target: "off" };
    return { action: "translator", target: t };
  }
  if (/\b(organise ma journee|mon planning|ma journee|majordome|mon programme|mon agenda|agenda|mes rappels|mes taches)\b/.test(t)) return { action: "butler", target: /\b(lis|dis|quel|c est quoi|annonce)\b/.test(t) ? "say" : "day" };
  if (/\b(journal intime|mon journal|journal secret|cher journal)\b/.test(t)) return { action: "butler", target: "journal" };
  if (/\b(prof|professeur|revisions?|reviser|quiz|interro|aide aux devoirs)\b/.test(t) && !/\b(armure|vaisseau)\b/.test(t))
    return { action: "prof", target: /\b(maths?|calcul|tables?)\b/.test(t) ? "maths" : /\b(anglais|english)\b/.test(t) ? "anglais" : /\b(francais|grammaire|conjugaison|orthographe)\b/.test(t) ? "francais" : "menu" };
  // --- cataclysmes, Titan, pilote de ligne ---
  if (/\b(meteor\w*|asteroide|comete)\b/.test(t)) return { action: "meteor" };
  if (/\b(tsunami|raz de maree|vague geante|vague gelee)\b/.test(t)) return { action: "tsunami" };
  if (/\b(titan|talon geant|vaisseau geant|grand royal talon|royal talon (tres )?grand|plus grand vaisseau)\b/.test(t)) return { action: "board_ship", target: "titan" };
  if (/\b(pilote\w*|conduire|commandes? de|je conduis)\b.*\b(avion|airbus|boeing|jet prive|avion de ligne)\b|\bcommandant de bord\b/.test(t))
    return { action: "pilot_plane", target: /\b(quitte|descends|arrete|sors)\b/.test(t) ? "off" : t };
  // --- éclipse, wingsuit, forêt, mini sous-marin, courses spéciales, wagon-salon ---
  // magie du givre
  if (/\b(robe|robes|tenue|tenues|habit|vetement|vetements)\b.*\b(glace|givre|neige)\b|\bgarde robe (givree|de glace)\b/.test(t)) return { action: "frost", target: "wardrobe" };
  if (/\bchateaux? de (glace|givre|cristal)\b/.test(t)) return { action: "frost", target: "castle" };
  if (/\b(pics? de cristal|montagnes? (vides?|de glace|de cristal))\b/.test(t)) return { action: "frost", target: "peaks" };
  if (/\b(cheval|destrier|jument|etalon|ecume)\b/.test(t) && !/\bcheval de troie\b/.test(t)) {
    if (/\b(descend|descendre|pied a terre)\b/.test(t)) return { action: "steed", target: "off" };
    if (/\b(glace|givre|solide|cristal)\b/.test(t)) return { action: "steed", target: "glace" };
    if (/\b(eau|liquide|vague|mer)\b/.test(t)) return { action: "steed", target: "eau" };
    if (/\b(monte|monter|chevauche|chevaucher|galope|galoper|selle)\b/.test(t)) return { action: "steed", target: "ride" };
    return { action: "steed", target: "summon" };
  }
  if (/\b(rempart|barrage|mur)\b.*\b(marees?|glace|givre|vague|tsunami)\b|\b(arrete|arreter|stoppe|stopper|gele|geler|bloque|bloquer)\b.*\b(la |une )?(vague|tsunami)\b/.test(t))
    return { action: "rampart", target: /\b(fond|fondre|enleve|retire|detruis)\b/.test(t) ? "melt" : "start" };
  if (/\btempete de neige\b/.test(t)) return { action: "frost", target: "storm" };
  if (/\bpont de glace\b/.test(t)) return { action: "frost", target: "bridge" };
  if (/\bsculptures? de glace\b/.test(t)) return { action: "frost", target: "sculpt" };
  if (/\b(marche|marcher|courir) sur (l eau|la mer)\b/.test(t)) return { action: "frost", target: "walk" };
  if (/\b(pouvoirs?|magie|magique)\b.*\b(glace|givre|neige)\b|\bmagie du givre\b/.test(t)) return { action: "frost", target: /\b(arrete|stop|enleve|retire|desactive)\b/.test(t) ? "off" : "on" };
  if (/\beclipse\b/.test(t)) return { action: "eclipse", target: /\b(arrete|stop|fin|coupe)\b/.test(t) ? "off" : "on" };
  if (/\b(classement|leaderboard|meilleurs temps|mes records)\b/.test(t)) return { action: "race", target: "board" };
  if (/\b(course|descente|parcours)\b.*\b(wingsuit|wing suit|planeur|chute libre)\b/.test(t)) return { action: "race", target: "planeur" };
  if (/\b(course|circuit|parcours)\b.*\b(sous.marine?|abysses|sous l eau)\b|\bcircuit des abysses\b/.test(t)) return { action: "race", target: "abysses" };
  if (/\b(wingsuit|wing suit|combinaison volante|chute libre|saute du palais|saut du palais|saute depuis le palais)\b/.test(t))
    return { action: "wingsuit", target: /\b(palais|remparts|forteresse)\b/.test(t) ? "palace" : /\b(arrete|stop|atterri\w*|enleve)\b/.test(t) ? "off" : "on" };
  if (/\b(foret des lucioles|foret lumineuse|foret magique|foret geante|foret enchantee|arbres geants|lucioles|cabanes? perchees?|foret bioluminescente)\b/.test(t)) return { action: "teleport", target: "forest" };
  if (/\b(palais sous.?marin|palais jumeau)\b/.test(t)) return { action: "teleport", target: "twin" };
  if (/\b(mini sous.marin|mon sous.marin|sous.marin perso\w*|petit sous.marin|pilote\w* (le |un |mon )?sous.marin|conduire (le |un )?sous.marin)\b/.test(t))
    return { action: "minisub", target: /\b(sors|sortir|quitte|descends|arrete)\b/.test(t) ? "off" : "on" };
  if (/\b(wagon.salon|wagon.restaurant|salon du train|bar du train)\b/.test(t)) return { action: "train_salon" };
  // --- loisirs : météo, feux d'artifice, trésor, parc, yacht, courses, visite ---
  if (/\b(feux? d artifice|fireworks?)\b/.test(t)) return { action: "fireworks" };
  if (/\b(meteo|pluie|pleu\w*|neige|neiger|orage|eclairs?|aurores? (boreales?)?|beau temps|il fait beau|arrete la pluie|arrete la neige)\b/.test(t) && !/\b(armure|vaisseau)\b/.test(t)) {
    const w = /\baurore/.test(t) ? "aurora" : /\b(orage|eclair)/.test(t) ? "storm" : /\bneig/.test(t) && !/arrete/.test(t) ? "snow" : /\b(pluie|pleu)/.test(t) && !/arrete/.test(t) ? "rain" : "clear";
    return { action: "weather", target: w };
  }
  if (/\b(chasse au tresor|tresor|joyaux?|indice)\b/.test(t)) return { action: "treasure", target: /\b(indice|ou est|aide.moi)\b/.test(t) ? "hint" : /\b(recommence|rejouer|reset)\b/.test(t) ? "reset" : "start" };
  if (/\b(grande roue|montagnes? russes?|carrousel|manege|parc d attractions?|ile des attractions|fete foraine)\b/.test(t)) return { action: "teleport", target: "park" };
  if (/\b(yacht|bateau|marina|regate|navire|croisiere)\b/.test(t) || (/\bvoyage\b/.test(t) && /\b(vers|a|en|au|aux)\b/.test(t))) {
    if (/\bregate\b/.test(t)) return { action: "race", target: "mer" };
    if (/\b(furtif|invisible)\b/.test(t)) return { action: "yacht", target: "stealth" };
    if (/\b(supersonique|supersonic|mach)\b/.test(t)) return { action: "yacht", target: "sonic" };
    if (/\b(vers|voyage|cap sur|direction|emmene|va)\b/.test(t) && !/\b(le|du|au) (yacht|bateau)$/.test(t)) return { action: "yacht", target: "voyage:" + t };
    return { action: "yacht" };
  }
  // --- emotes ---
  if (/\b(emotes?|emoticones?)\b/.test(t)) return { action: "emote", target: "menu" };
  if (/^(danse|dance|fais (une )?danse|fais la fete)\b|\bdanse\b.*\b(avatar|personnage)\b/.test(t)) return { action: "emote", target: "dance" };
  if (/^(fais coucou|coucou|salue|dis bonjour de la main|fais signe)\b/.test(t)) return { action: "emote", target: "wave" };
  if (/^(applaudis|applaudir|bravo)\b/.test(t)) return { action: "emote", target: "clap" };
  if (/^(fais (une )?reverence|reverence|incline.toi)\b/.test(t)) return { action: "emote", target: "bow" };
  if (/^(victoire|fais la victoire|leve les bras)\b/.test(t)) return { action: "emote", target: "victory" };
  if (/^(salut militaire|garde a vous|salut royal)\b/.test(t)) return { action: "emote", target: "salute" };
  if (/^(muscles|montre tes muscles|fais les muscles)\b/.test(t)) return { action: "emote", target: "flex" };
  if (/^(rigole|ris|eclate.toi de rire|fais rire)\b/.test(t)) return { action: "emote", target: "laugh" };
  if (/\b(course|contre la montre|chrono)\b/.test(t) && !/\b(courses? au|faire les courses|eclair)\b/.test(t)) return { action: "race", target: /\b(aerienne|ciel|anneaux|vaisseau)\b/.test(t) ? "ciel" : /\b(mer|bateau|yacht)\b/.test(t) ? "mer" : /\b(arrete|stop|abandonne)\b/.test(t) ? "stop" : "route" };
  if (/\b(visite guidee|fais.moi visiter|visite du royaume|guide.moi|fais.moi la visite|stop visite|arrete la visite)\b/.test(t)) return { action: "tour", target: /\b(stop|arrete)\b/.test(t) ? "stop" : "start" };

  // --- grand palais, dragons, désert, mode, concerts, événements, photo ---
  if (/\b(grand palais|interieur du palais imperial|ascenseurs? du palais|palais geant)\b/.test(t)) return { action: "teleport", target: "grand-palais" };
  if (/\b(dragons?|oeuf de dragon|nid des dragons)\b/.test(t)) return { action: "dragon", target: /\b(monte|chevauche|selle|vole avec|ride)\b/.test(t) ? "ride" : /\b(descend|pied a terre)\b/.test(t) ? "off" : /\b(feu|crache|souffle)\b/.test(t) ? "fire" : "nest" };
  if (/\b(pyramides?|desert|oasis|chameaux?|tempete de sable|sphinx|gardien des sables)\b/.test(t)) return { action: "desert", target: /tempete/.test(t) ? "storm" : /\b(entre|interieur|dans la)\b/.test(t) ? "inside" : "go" };
  if (/\b(garde.?robe|tenues?|habille.moi|change (ma|de) tenue|vetements|defile|defiler|podium|mode)\b/.test(t) && !/\b(mode (photo|aqua|furtif|supersonique|nuit|jour|local|sous))\b/.test(t)) return { action: "fashion", target: /\b(defile|defiler|podium)\b/.test(t) ? "runway" : "wardrobe" };
  if (/\b(concert|dj|musique|scene|danse avec la foule|boite de nuit|soiree)\b/.test(t) && !/\b(arrete|coupe|stop)\b.*\bmusique\b/.test(t)) return { action: "concert", target: /\bdj\b/.test(t) ? "dj" : /\b(afro|electro|pop|oriental|hip.?hop|valse)\b/.exec(t)?.[1]?.replace("-", "") ?? "go" };
  if (/\b(arrete|coupe|stop)\b.*\b(musique|concert)\b/.test(t)) return { action: "concert", target: "stop" };
  if (/\b(noel|halloween|aid|nouvel an|bonne annee|evenements?|fete)\b/.test(t)) return { action: "event", target: /noel/.test(t) ? "noel" : /halloween/.test(t) ? "halloween" : /\baid\b/.test(t) ? "aid" : /nouvel an|bonne annee/.test(t) ? "nouvelan" : "menu" };
  if (/\b(mode photo|prends? (une )?photo|selfie|galerie|appareil photo)\b/.test(t)) return { action: "photo", target: /galerie/.test(t) ? "gallery" : "on" };
  // --- vol, saisons, monde de glace, intérieurs ---
  if (/\b(ailes|cape|jet.?pack|voler|vole|vol libre|je veux voler|fais.moi voler)\b/.test(t) && !/\b(vaisseau|talon|avion|vol pour|vol vers|vers|jusqu|emmene)\b/.test(t)) {
    const k = /\bailes\b/.test(t) ? "ailes" : /\bcape\b/.test(t) ? "cape" : /jet.?pack/.test(t) ? "jetpack" : "";
    return { action: "fly", target: /\b(atterri\w*|arrete|stop)\b/.test(t) ? "off" : k || "on" };
  }
  if (/\b(printemps|ete|automne|hiver|saison)\b/.test(t) && !/\bhotel\b/.test(t)) {
    const s = /printemps/.test(t) ? "printemps" : /\bete\b/.test(t) ? "ete" : /automne/.test(t) ? "automne" : /hiver/.test(t) ? "hiver" : "next";
    return { action: "season", target: s };
  }
  if (/\b(monde de glace|royaume de givre|givre|chateau de glace|lac gele|patiner|patinage|pingouins?|traineau)\b/.test(t)) return { action: "teleport", target: /lac|patin/.test(t) ? "ice-lake" : "givre" };
  // --- métiers, argent, éléments, sous-marin, clans ---
  if (/\b(metiers?|travail|travailler|job|emploi|livreur|pilote de ligne|garde royal|medecin|chef cuisinier|gagner de l argent)\b/.test(t) && !/\b(vaisseau|talon)\b/.test(t)) {
    const j = /livr/.test(t) ? "livreur" : /pilote/.test(t) ? "pilote" : /garde/.test(t) ? "garde" : /medecin|docteur/.test(t) ? "medecin" : /chef|cuisin/.test(t) ? "chef" : /quitte|arrete|demissionne/.test(t) ? "quit" : "menu";
    return { action: "job", target: j };
  }
  if (/\b(boutique|magasin royal|acheter|mon argent|mes pieces|porte.monnaie|combien j ai)\b/.test(t) && !/\bmall\b/.test(t)) return { action: "job", target: /\b(argent|pieces|porte|combien)\b/.test(t) ? "wallet" : "shop" };
  if (/\b(element|elementaire|pouvoir (du|de la|de l) (feu|eau|glace|foudre|vent|terre)|maitre de l)/.test(t) || /\b(feu|eau|glace|foudre|vent|terre)\b.*\bpouvoir|\bpouvoir\b.*\b(feu|eau|glace|foudre|vent|terre)\b/.test(t)) {
    const e = /\bfeu\b/.test(t) ? "feu" : /\beau\b/.test(t) ? "eau" : /glace/.test(t) ? "glace" : /foudre|eclair/.test(t) ? "foudre" : /\bvent\b/.test(t) ? "vent" : /\bterre\b/.test(t) ? "terre" : "menu";
    return { action: "element", target: e };
  }
  if (/\b(temple des elements)\b/.test(t)) return { action: "teleport", target: "temple-elements" };
  if (/\b(mode aqua|aqua|mode sous.marin|vaisseau sous.marin|talon sous.marin|plonge avec le vaisseau|sous l eau avec le vaisseau)\b/.test(t)) return { action: "ship_sub", target: /\b(desactiv\w*|arrete|coupe|stop)\b/.test(t) ? "off" : "on" };
  if (/\b(sous.marin|atlantis|cite sous.marine|monde sous.marin|plonger|plongee|fond de la mer|fond de l ocean)\b/.test(t)) return { action: "dive" };
  if (/\b(clans?|territoires?|capturer)\b/.test(t)) return { action: "clan" };
  if (/\bma villa\b/.test(t)) return { action: "teleport", target: "villa" };
  // --- Bijoux Royaux (héros magiques) ---
  if (/\b(miraculous|bijoux? royaux?|bijou magique|transforme.moi|transformation|coccinelle|ladybug|chat (noir|de minuit)|chat noir|renarde|rena rouge|abeille|queen bee|detransform\w*)\b/.test(t) && !/\b(paon|paonne|mayura)\b/.test(t)) {
    if (/\bdetransform|\b(enleve|arrete) (la )?transformation/.test(t)) return { action: "hero", target: "off" };
    if (/\b(coup de chance|cataclysme|mirage|piqure|pouvoir)\b/.test(t)) return { action: "hero", target: "power" };
    const h = /coccinelle|ladybug/.test(t) ? "coccinelle" : /\bchat\b/.test(t) ? "chat" : /renard|rena/.test(t) ? "renarde" : /abeille|bee/.test(t) ? "abeille" : "menu";
    return { action: "hero", target: h };
  }
  if (/\b(coup de chance|cataclysme|mirage|piqure figee)\b/.test(t)) return { action: "hero", target: "power" };
  // --- Paonne Royale (héroïne au thème du paon) ---
  if (/\b(mayura|paonne|paon|plumes? de paon|transforme.moi en paon)\b/.test(t)) {
    if (/\b(creature|sentimonstre|allie|invoque)\b/.test(t)) return { action: "peacock", target: "summon" };
    if (/\b(eventail|lance)\b/.test(t)) return { action: "peacock", target: "fan" };
    if (/\b(roue|protege|bouclier)\b/.test(t)) return { action: "peacock", target: "wheel" };
    return { action: "peacock", target: /\b(detransform\w*|enleve|arrete|stop)\b/.test(t) ? "off" : "on" };
  }
  // --- PvP entre amis ---
  if (/\b(pvp|arene|duel|combat entre amis|joueur contre joueur)\b/.test(t)) return { action: "pvp", target: /\b(desactiv\w*|arrete|coupe|stop|enleve)\b/.test(t) ? "off" : /\b(arene|va|emmene|teleport\w*)\b/.test(t) ? "arena" : "on" };
  // --- Œil Céleste ---
  if (/\b(oeil celeste|byakugan|byakugane|vision celeste|active (mes|tes|les) yeux|vois a travers les murs)\b/.test(t)) return { action: "eye", target: /\b(desactiv\w*|arrete|coupe|eteins|stop)\b/.test(t) ? "off" : "on" };
  if (/\b(rafale de paumes|paumes)\b/.test(t)) return { action: "eye", target: "palms" };
  if (/\b(rotation celeste|tourbillon)\b/.test(t)) return { action: "eye", target: "spin" };
  if (/\b(medite|mediter|meditation)\b/.test(t)) return { action: "eye", target: "meditate" };
  if (/\b(sceaux?|sceau celeste|mission d equipe)\b/.test(t)) return { action: "eye", target: "seals" };
  if (/\b(cache.cache)\b/.test(t)) return { action: "eye", target: "hide" };
  if (/\b(identite secrete|masque.moi|cache mon (nom|pseudo)|incognito)\b/.test(t)) return { action: "eye", target: "secret" };
  if (/\bdojo\b/.test(t)) return { action: "teleport", target: "dojo" };
  // --- suite royale du méga-yacht ---
  if (/\b(cabine|suite|chambre)\b/.test(t) && /\b(yacht|bateau|etoile royale)\b/.test(t)) return { action: "cabin", target: (/\b(sors|sortir|quitte|quitter)\b/.test(t) ? "sors " : "") + "yacht" };
  // --- cabine habitable du Royal Talon ---
  if (/\b(cabine|interieur du (vaisseau|talon|royal talon)|salon du vaisseau|chambre du vaisseau|appartement du vaisseau|cabin)\b/.test(t) || (/\b(tele|television|tv|chaine)\b/.test(t) && /\b(allume|mets|change|chaine)\w*\b/.test(t)) || /\b(je veux dormir|va dormir|dors dans le vaisseau)\b/.test(t)) {
    if (/\b(sors|sortir|quitte|quitter|exit)\b/.test(t)) return { action: "cabin", target: "exit" };
    if (/\b(tele|television|tv|chaine)\b/.test(t)) return { action: "cabin", target: "tv" };
    if (/\b(dors|dormir|sommeil|coucher|lit)\b/.test(t)) return { action: "cabin", target: "sleep" };
    return { action: "cabin", target: "enter" };
  }
  if (/\b(tiktok|tik tok)\b/.test(t) || (/\b(filme|filmer|enregistre)\b/.test(t) && /\b(video|partie|jeu|clip)\b/.test(t))) return { action: "tiktok", target: /\b(filme|filmer|enregistre|video)\b/.test(t) ? "rec" : "open" };
  if (/\b(invite|inviter)\b/.test(t) && /\b(amis?|joueurs?|bord|vaisseau|talon|tout le monde)\b/.test(t)) return { action: "invite" };
  if (/\b(monter ensemble|montons ensemble|a bord ensemble|on monte ensemble)\b/.test(t)) return { action: "aboard" };
  if (/\b(telephone|portable|smartphone|mon phone|royal phone)\b/.test(t) && !/\b(boutique|magasin|achete|va|emmene)\b/.test(t)) return { action: "phone" };
  if (/\b(avion|vol|aeroport|decoller en avion)\b/.test(t) && /\b(prends|prendre|monte|embarque|reserve|vole|vol pour|vol vers|avion pour|avion vers|en avion|billet)\b/.test(t)) return { action: "flight", target: t };
  if (/\b(avatar|personnage|apparence|coiffure|tenue|habits?|vetements?)\b/.test(t) && /\b(change|modifie|personnalis\w*|choisis|ouvre|nouveau|nouvelle)\b/.test(t)) return { action: "avatar" };
  if (/\b(appel video|appelle.moi|on s appelle|facetime|mode appel|appel avec griot|passe.moi un appel)\b/.test(t)) return { action: "call" };
  if (/\b(reconnaissance faciale|face ?id|administrateurs?|admins?|verrou facial)\b/.test(t)) return { action: "faceid" };
  if (/\b(super ?vitesse|super speed|vitesse eclair|mode flash|course eclair)\b/.test(t)) return { action: "super_speed", target: /\b(arrete|desactive|stop|enleve|coupe)\b/.test(t) ? "off" : "on" };
  if (/\bpilote auto(matique)?\b|\bautopilot\b|\bconduis.moi\b/.test(t)) return { action: "autopilot", target: /\b(arrete|desactive|stop|coupe)\b/.test(t) ? "off" : t };
  if (/\b(sors|sortir|sort|amene|apporte|donne)\b.*\b(voiture|bagnole|auto)\b|\bgarage (auto|automatique|imperial)\b/.test(t)) return { action: "garage", target: t };
  if (/\bportail (royal|magique)\b/.test(t)) return { action: "portal" };
  if (/\b(prends|prendre|monte dans|je prends) (le )?train\b|\btrain (pour|vers|jusqu)/.test(t)) return { action: "train", target: t };
  // --- espace ---
  if (/\b(retourne sur terre|rentre sur terre|redescends sur terre|quitte l espace|rentree atmospherique)\b/.test(t)) return { action: "space", target: "exit" };
  const goWord = V.go.test(t) || V.fly.test(t) || /\b(decolle|part|partons|direction|envoie|vise|cap sur)\b/.test(t);
  if (/\b(espace|orbite|cosmos|les etoiles|space)\b/.test(t) && !/\b(lune|station)\b/.test(t) && goWord) return { action: "space", target: "enter" };
  if (/\b(lune|station spatiale|station orbitale)\b/.test(t) && (goWord || /teleport/.test(t))) return { action: /teleport/.test(t) ? "teleport" : "fly_to", target: /lune/.test(t) ? "moon" : "station" };
  // --- décoration du palais (atelier royal) ---
  if (/\b(atelier|decor\w*|personnalis\w*|amenag\w*)\b/.test(t) && !/\b(pose|mets|ajoute|installe)\b/.test(t)) return { action: "deco", target: "open" };
  if (/\btheme\b/.test(t) || /\b(palais|murs?) (en )?(or|noir|jade|rose|glace|rubis|blanc)\b/.test(t)) return { action: "deco", target: "theme:" + t };
  if (/\b(enleve|retire|supprime)\b.*\b(objet|meuble|deco\w*|ca)\b/.test(t)) return { action: "deco", target: "remove" };
  if (/\b(tourne|pivote)\b.*\b(objet|meuble)\b/.test(t)) return { action: "deco", target: "rotate" };
  if (/\b(pose|mets|ajoute|installe|place|construis)\b/.test(t) && /\b(canape|sofa|trone|statue|fontaine|plante|fleur|lampe|piano|aquarium|bibliotheque|tele|ecran|tapis|colonne|pilier|arbre|drapeau|lit|table)\b/.test(t)) return { action: "deco", target: t };
  // petits vaisseaux du Palais des Princesses
  if (/\b(amethyste|turquoise)\b/.test(t) && !/\b(chambre|salle)\b/.test(t) && /\b(monte|entre|embarque|pilote|prends|prepare|vole)\w*\b/.test(t)) return { action: /prepare/.test(t) ? "prepare_ship" : "board_ship", target: t };
  // --- vaisseau ---
  if (/\b(anti.?aerien\w*|defense aerienne|dca|tourelles?|radar)\b/.test(t)) {
    if (/\b(test\w*|tir\w*|demonstration|demo|feu|spectacle)\b/.test(t)) return { action: "antiair", target: "test" };
    if (/\b(desactiv\w*|coupe|arrete|eteins|off)\b/.test(t)) return { action: "antiair", target: "off" };
    if (/\b(etat|statut|rapport|status)\b/.test(t)) return { action: "antiair", target: "status" };
    return { action: "antiair", target: "on" };
  }
  if (/\b(super ?soni\w*|mach|vitesse du son|mur du son)\b/.test(t)) {
    const pl = placeFromText(t);
    if (pl && pl.outdoor) return { action: "fly_to", target: pl.id + "|super" };
    return { action: "toggle_supersonic", target: /\b(desactiv\w*|coupe|arrete|ralenti\w*|off)\b/.test(t) ? "off" : "on" };
  }
  // secrets du Palais Impérial : palais volant, palais de cristal, alerte royale
  if (/\balerte\b/.test(t) && /\b(royale|rouge|generale|maximum)\b|^alerte/.test(t)) return { action: "royal_alert", target: /\b(fin|stop|arrete|coupe|desactiv\w*|off|termine)\b/.test(t) ? "off" : "on" };
  if (/\bpalais\b/.test(t) && /\b(cristal|diamant|transparent)\b/.test(t)) return { action: "palace_crystal", target: /\b(desactiv\w*|coupe|arrete|normal|pierre|off|enleve)\b/.test(t) ? "off" : /\bauto\w*\b/.test(t) ? "auto" : "on" };
  if (/\bpalais\b/.test(t) && /\b(atterri\w*|pose|redescend\w*|repose|land)\b/.test(t)) return { action: "palace_fly", target: "down" };
  if (/\bpalais\b/.test(t) && /\b(decoll\w*|envol\w*|vole|voler|volant|leve|souleve|take ?off|fly)\b/.test(t) && !/sous.?marin/.test(t)) return { action: "palace_fly", target: "up" };
  if ((globalThis as any).__fortressFlying?.() && /\b(atterri\w*|land|pose.toi)\b/.test(t)) return { action: "palace_fly", target: "down" };
  if (/\b(furtif|furtivite|invisible|camouflage|cache)\w*\b/.test(t) && /\bpalais\b/.test(t)) return { action: "palace_stealth", target: /\b(desactiv\w*|coupe|arrete|visible|reapparai\w*|montre|off)\b/.test(t) ? "off" : "on" };
  if (/\b(furtif|furtivite|camouflage|stealth|cloak)\b/.test(t) || (/\binvisible\b/.test(t) && V.ship.test(t))) return { action: "toggle_stealth", target: /\b(desactiv\w*|coupe|arrete|enleve|visible|off)\b/.test(t) ? "off" : "on" };
  if (/\b(decoll\w*|take ?off|despeg\w*|leve|en l air)\b/.test(t)) return { action: "takeoff" };
  if (/\b(atterri\w*|land|landing|aterriz\w*|pose.toi|pose le vaisseau)\b/.test(t)) return { action: "land" };
  if (/\b(prepar\w*|ready|apresta|prepara)\b/.test(t) && V.ship.test(t)) return { action: "prepare_ship", target: t };
  if (/\b(moteur|engine|motor|reacteur)s?\b/.test(t)) return /\b(coupe|eteins|arrete|stop|apaga|off)\b/.test(t) ? { action: "stop_engines" } : { action: "start_engines" };
  if (/\b(lumiere|feux|lights?|luces|eclairage)s?\b/.test(t) && (V.ship.test(t) || /\b(vaisseau|systeme)/.test(t))) return { action: "toggle_ship_lights" };
  if (/\b(sors|sortir|descends|exit|get out|quitte|salir)\b/.test(t) && (V.ship.test(t) || /cockpit|vehicule/.test(t))) return { action: "exit_vehicle" };
  if (/\b(monte|entre|embarque|board|get in|sube|installe)\w*\b/.test(t) && (V.ship.test(t) || /cockpit/.test(t))) return { action: "board_ship", target: t };
  if (/\b(monte|entre|conduis|conduire|prends|drive|installe|essaye|essayer)\w*\b/.test(t) && /\b(voiture|auto|adamas|car|bolide|berline|suv|coupe)\b/.test(t)) return { action: "board_car", target: t };
  if (/\b(sors|sortir|descends|exit|quitte)\b/.test(t) && /\b(voiture|auto|car)\b/.test(t)) return { action: "exit_vehicle" };

  // --- armures spéciales ---
  if (/\b(sors du titan|descends du titan|quitte le titan|enleve le robot|plus de robot|redeviens visible|deviens visible)\b/.test(t)) return { action: "armor_variant", target: "off" };
  if (/\b(titan|robot geant|mecha|robot de combat|transforme.toi en robot)\b/.test(t)) return { action: "armor_variant", target: "titan" };
  if (/\b(spectre|invisible|invisibilite)\b/.test(t) && !/\b(vaisseau|talon)\b/.test(t)) return { action: "armor_variant", target: "spectre" };
  if (/\b(armure (d or|doree|en or|imperiale)|or imperial)\b/.test(t)) return { action: "armor_variant", target: "imperial" };
  // --- armure ---
  if (V.armor.test(t)) {
    if (/\b(retire|enleve|remove|desactive|range|quita|take off)\w*\b/.test(t)) return { action: "remove_armor" };
    const color = Object.keys(COLORS).find((c) => new RegExp(`\\b${c}\\b`).test(t));
    if (/\b(couleur|color|colour|teinte|peins)\b/.test(t) || (color && !/\b(active|mets|porte)\b/.test(t))) return { action: "armor_color", target: color ?? t };
    if (/\b(montre|inspect\w*|regarde|voir|show)\b/.test(t)) return { action: "go_to_floor", target: "6" };
    return { action: "equip_armor" };
  }
  if (/\b(masque|mask|casque|helmet|mascara)\b/.test(t)) return { action: "toggle_mask" };
  if (/\b(entrainement|cibles?|champ de tir|target practice)\b/.test(t) && !/\bmission/.test(t)) return { action: "armor_ability", target: "training" };
  if (/\b(tire|tirer|feu|rayon|blast|laser|attaque|attaquer|repulseur|fire|shoot)\b/.test(t) && !/\b(feux|lumiere)\b/.test(t)) return { action: "armor_ability", target: "blast" };
  if (/\b(impulsion|pulse|onde de choc|shockwave)\b/.test(t)) return { action: "armor_ability", target: "pulse" };
  if (/\b(bouclier|shield|escudo)\b/.test(t)) return { action: "armor_ability", target: "shield" };
  if (/\b(surcharge|boost|turbo)\b/.test(t)) return { action: "armor_ability", target: "boost" };
  if (/\bvision (tactique|nocturne)|night vision|tactical vision\b/.test(t)) return { action: "armor_ability", target: "vision" };

  // --- barrières : « active » = la lever (fermer le passage), « coupe » = l'abaisser
  if (/\bbarrieres?\b/.test(t) && /\b(active|activer|leve|lever|monte|allume|dresse|securise)\w*\b/.test(t)) return { action: "close_door", target: t };
  if (/\bbarrieres?\b/.test(t) && /\b(coupe|couper|baisse|baisser|desactive|eteins|abaisse)\w*\b/.test(t)) return { action: "open_door", target: t };
  // --- portes ---
  if (V.open.test(t) && /\b(porte|portes|door|doors|puerta|garage|hangar|terrasse|chambre|cinema|archives?|coffre|dressing|spa|ascenseur|elevator|barrieres?|remparts?|portails?|muraille|enceinte)\b/.test(t)) return { action: "open_door", target: t };
  if (V.close.test(t) && /\b(porte|portes|door|doors|puerta|garage|hangar|terrasse|chambre|cinema|archives?|coffre|dressing|spa|barrieres?|remparts?|portails?|muraille|enceinte)\b/.test(t)) return { action: "close_door", target: t };
  if (/\b(appelle|call)\b.*\b(ascenseur|elevator)/.test(t)) return { action: "open_door", target: "ascenseur" };

  // --- temps ---
  if (/\b(fais|mets|passe|make|set|change|pon)\b.*\b(nuit|night|jour|day|matin|soir|aube|coucher|midi|noche|dia)\b/.test(t) || /^(nuit|jour|night|day)$/.test(t)) return { action: "set_time", target: t };
  if (/\b(quelle heure|what time|que hora)\b/.test(t)) return { action: "status_report" };

  // --- carte & vues ---
  if (/\b(carte|map|mapa)\b/.test(t)) return { action: "show_map" };
  if (/\b(premiere personne|first person|vue fps|primera persona)\b/.test(t)) return { action: "set_view", target: "first" };
  if (/\b(troisieme personne|third person|tercera persona|vue exterieure)\b/.test(t)) return { action: "set_view", target: "third" };
  if (/\bvue (cockpit|cinematique)\b/.test(t)) return { action: "set_view", target: t };

  // --- rapports ---
  if (/\b(rapport|report|bilan|point|resume|informe)\b/.test(t) && /\b(projet|project|proyecto)s?\b/.test(t)) return { action: "project_report" };
  if (/\b(rapport|report|bilan|progression|informe)\b/.test(t) && /\bmissions?\b/.test(t)) return { action: "mission_report" };
  if (/\b(rapport|statut|status|etat)\b.*\b(royaume|systeme|situation|vaisseau|armure)\b/.test(t)) return { action: "status_report" };
  if (/^(ou suis.je|where am i|donde estoy)/.test(t)) return { action: "status_report" };

  // --- déplacements (phrases courtes uniquement, pour ne pas confondre avec une question) ---
  if (t.split(" ").length > 9) return null;
  const place = placeFromText(t);
  if (place && (V.fly.test(t) || V.go.test(t))) {
    if (/teleport/.test(t)) return { action: "teleport", target: place.id };
    if (place.outdoor && place.id !== "gardens" && V.fly.test(t)) return { action: "fly_to", target: place.id };
    return { action: "teleport", target: place.id };
  }
  if (V.go.test(t) || /\b(etage|niveau|floor|level|salle|room)\b/.test(t)) {
    const f = floorFromText(t);
    if (f >= 0 && (/\b(etage|niveau|floor|level|salle|room|piso)\b/.test(t) || V.go.test(t))) return { action: "go_to_floor", target: String(f + 1) };
  }
  return null;
}

/** Découpe « prépare le vaisseau et ouvre le garage » en plusieurs intentions. */
export function parseCommands(text: string): Intent[] {
  // rappel avec une heure : on garde la phrase entière (« rappelle-moi d'acheter du pain et du lait à 18h »)
  const n = normalize(text);
  if (/\b(rappelle.moi|rappel|n oublie pas|ajoute .*(planning|agenda|journee))\b/.test(n) && /\d{1,2}\s*(h|heures?|:)/.test(n)) return [{ action: "remind", target: text }];
  const parts = normalize(text).split(/\s*(?:,? et puis |,? puis |,? ensuite |,? et | then | and | y luego | y )\s*/);
  const out: Intent[] = [];
  for (const p of parts) {
    const i = clause(p);
    if (i) out.push(i);
  }
  // une phrase de conversation contenant un mot-clé isolé ne doit pas être volée au modèle
  if (out.length && parts.length > out.length + 1) return [];
  return out;
}
