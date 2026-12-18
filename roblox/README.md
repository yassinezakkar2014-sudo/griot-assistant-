# AISAM sur Roblox

Version Roblox d'AISAM, prête à ouvrir dans **Roblox Studio** (gratuit, Mac et PC).

## Contenu
- 🏰 Palais impérial (marbre, verre, or, dôme, tours, trône, jardins, fontaine)
- 🏙️ Ville : 12 bâtiments avec **portes lumineuses** → intérieurs (maison, appartement, villa, boutique, restaurant, café)
- ❄️ **Royaume de Givre** (à l'est) : château de glace, lac gelé glissant, pingouins, traîneau à huskies, aurore boréale, chalets
- 🪽 **Vol** : ailes, cape ou jet-pack · tonneau · traînée lumineuse
- 🍂 **Saisons** : printemps, été, automne, hiver (neige, feuilles, pétales), toutes les 6 minutes
- 🛸 **Royal Talon** (même modèle que la version web) sur la plateforme royale derrière le palais : pilotable, 3 caméras, phares, train, boost
- 🌤️ **Rendu réaliste** : éclairage Future, vrais nuages, océan à reflets et vagues, herbe animée, cycle jour / nuit
- 🎵 **Écran de chargement avec musique d'attente** pendant que le royaume se construit
- 🎡 **Zone Loisirs** (à l'ouest, bouton rose au point d'apparition) : terrain vide + trampoline d'exemple
- 💰 Pièces d'or (+10 par minute) pour la boutique et le restaurant

## Touches
| Action | Clavier | Manette | Téléphone |
|---|---|---|---|
| Voler / atterrir | Y | Y | bouton 🪽 |
| Monter / descendre | Espace / C | R2 / L2 | ⬆ / ⬇ |
| Vitesse | Maj | L3 | — |
| Tonneau | X | X | bouton 🌀 |
| Entrer / interagir | E | X (invite) | toucher l'invite |

## 🛸 Piloter le Royal Talon
Borne lumineuse à gauche du vaisseau (ou bouton bleu au point d'apparition) → **Piloter**.
| Action | Clavier | Manette | iPad / téléphone |
|---|---|---|---|
| Avancer / reculer | W / S | joystick gauche | joystick |
| Virer | A / D | joystick gauche | joystick |
| Monter / descendre | Espace / C | R2 / L2 | ⬆ / ⬇ |
| Boost | Maj | L3 | — |
| Caméra | V | Y | 📷 |
| Phares / train | L / G | — | 💡 / ⚙️ |
| Retour plateforme | R | — | ↩ |
| Descendre | F | B | 🚪 |

## 🎡 Ajouter tes loisirs
Dans Studio, panneau **Explorer → Workspace → Loisirs** : tout ce que tu mets dans ce dossier
(sur le « Terrain de loisirs ») est sauvegardé avec le jeu. Pour un trampoline de plus :
sélectionne *Trampoline*, **Ctrl/Cmd + D** pour le dupliquer, puis déplace-le.
Toolbox (Boîte à outils) → Modèles : toboggans, manèges, piscines gratuits à glisser dans le dossier.

## 🎵 Changer la musique d'attente
Explorer → **ReplicatedFirst → AisamChargement**, ligne `local MUSIQUE_ID = ""` :
colle l'ID d'une musique gratuite de la Toolbox (onglet Audio, clic droit → Copier l'ID).
Vide = boîte à musique intégrée.

## Publier sur Roblox
1. Installer Roblox Studio : https://create.roblox.com
2. Télécharger `AISAM.rbxlx` et l'ouvrir (Fichier → Ouvrir depuis un fichier).
3. Appuyer sur **Play** pour tester (le monde se construit au lancement).
4. **Fichier → Publier sur Roblox**, choisir un nom, puis dans *Game Settings → Permissions* mettre le jeu en **Public**.

## Modifier
Les scripts sont dans `src/` (compatibles Rojo via `default.project.json`).
Après modification : `python3 tools/build_rbxlx.py` régénère `AISAM.rbxlx`.
