# AISAM sur Roblox

Version Roblox d'AISAM, prête à ouvrir dans **Roblox Studio** (gratuit, Mac et PC).

## Contenu
- 🏰 Palais impérial (marbre, verre, or, dôme, tours, trône, jardins, fontaine)
- 🏙️ Ville : 12 bâtiments avec **portes lumineuses** → intérieurs (maison, appartement, villa, boutique, restaurant, café)
- ❄️ **Royaume de Givre** (à l'est) : château de glace, lac gelé glissant, pingouins, traîneau à huskies, aurore boréale, chalets
- 🪽 **Vol** : ailes, cape ou jet-pack · tonneau · traînée lumineuse
- 🍂 **Saisons** : printemps, été, automne, hiver (neige, feuilles, pétales), toutes les 6 minutes
- 💰 Pièces d'or (+10 par minute) pour la boutique et le restaurant

## Touches
| Action | Clavier | Manette | Téléphone |
|---|---|---|---|
| Voler / atterrir | Y | Y | bouton 🪽 |
| Monter / descendre | Espace / C | R2 / L2 | ⬆ / ⬇ |
| Vitesse | Maj | L3 | — |
| Tonneau | X | X | bouton 🌀 |
| Entrer / interagir | E | X (invite) | toucher l'invite |

## Publier sur Roblox
1. Installer Roblox Studio : https://create.roblox.com
2. Télécharger `AISAM.rbxlx` et l'ouvrir (Fichier → Ouvrir depuis un fichier).
3. Appuyer sur **Play** pour tester (le monde se construit au lancement).
4. **Fichier → Publier sur Roblox**, choisir un nom, puis dans *Game Settings → Permissions* mettre le jeu en **Public**.

## Modifier
Les scripts sont dans `src/` (compatibles Rojo via `default.project.json`).
Après modification : `python3 tools/build_rbxlx.py` régénère `AISAM.rbxlx`.
