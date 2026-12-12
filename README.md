# Atlas World

An original open-world block-building game for a dad and his daughter to explore together.
The world mixes four real places, rebuilt in voxels:

| Region | Landmarks you can visit |
| --- | --- |
| **Tallinn** (north-west) | Walled Old Town with red-roof towers, Town Hall Square with a Christmas market, St. Olaf's Church, Fat Margaret, Viru Gate, Kiek in de Kök, Toompea hill with the pink castle, Tall Hermann and its flag, Alexander Nevsky Cathedral, the harbour ferry, Kalamaja wooden houses |
| **Skopje** (north-east) | Vardar river, Stone Bridge, Art Bridge, Macedonia Square with the warrior statue and fountain, Porta Macedonia, Archaeological Museum, Kale Fortress, Old Bazaar with the mosque and hamam, Millennium Cross on Vodno (it glows at night) |
| **San Diego** (south-west) | Ocean Beach pier, lifeguard towers, Point Loma lighthouse, the bay, Coronado Bridge, Hotel del Coronado, carrier museum ship, downtown towers, Gaslamp Quarter, Balboa Park with the California Tower and Botanical Building |
| **Treasure Island, FL** (south-east) | The huge white Gulf beach with umbrellas and a sandcastle, pastel beach hotels, Gulf Boulevard, the causeway over Boca Ciega Bay, John's Pass Village boardwalk, a pirate ship, and buried treasure under the red X marks |

## Characters
- **Atlas**: a tall cat-girl with shoulder-length hair, orange ears and tail, and a striped purple, red, blue and pink dress.
- **Daddy**: tall, rugged, blue eyes, clean-shaven, plaid flannel and jeans.

## What's new
- **Minecraft-style hotbar**: whatever you hold is what you use. Pickaxes dig rock faster, swords hit harder, blocks get placed.
- **Backpack (E, P, Y or the iPad button)**: move things between your backpack and hotbar, and a crafting panel with **Make** buttons that shows what you can make right now.
- **First-time tutorial** worded for each player's controls.
- **iPad touch controls**: joystick, drag to look, tap to place, press and hold to dig.
- **Underground**: caves (some open to the surface), Deepstone, gravel, coal, copper, iron, gold and rare Starshine Gems, snow on high mountains, iron and Starshine tools. Caves get dark, so bring lanterns.
- **Online play**: run the server on a VPS and join from anywhere with a secret world code. See [DEPLOY.md](DEPLOY.md).
- **Cities and The Wilds**: a "Welcome to..." banner with the flag and a chime when you enter Tallinn, Skopje, San Diego or Treasure Island, and forest called The Wilds between them. The city you are in shows under your hearts, and you get a note when the other player arrives somewhere.
- **World map**: a small map of the whole world in the top right shows both players and the places you have found. Open the big map with M (or tap it on the iPad) and pick a city to travel there.

## How to play
Open `index.html` through any static web server (for example `python3 -m http.server`) and pick:
- **Together** (split screen, Daddy on the left, Atlas on the right), **Just Atlas**, or **Just Daddy**
- **Adventure** (gather, craft, gentle night monsters) or **Builder** (every block, no monsters)

| | Daddy (left) | Atlas (right) | Gamepad |
| --- | --- | --- | --- |
| Walk | W A S D | Arrow keys (left/right turn) | Left stick |
| Look | Mouse (click to capture) | `'` up, `/` down | Right stick |
| Jump | Space | Enter | A |
| Break / bonk | Left click (hold) | `.` (hold) | RT |
| Place | Right click or F | `,` | LT |
| Choose what you hold | 1-9, wheel | `[` / `]` | LB / RB |
| Backpack and crafting | E | P | Y |

`M` (or `T`) opens the world map, where you can click a city to travel there. On an iPad, tap the little map in the top right. `V` toggles the close-up camera, `Esc` pauses. The first gamepad drives Atlas, a second drives Daddy.

At night, **Gloomlings** come out. A bonk takes a heart; losing all hearts just hops you back to the nearest town square with all your stuff. Bonk them back to get **Glow Dust** for lanterns. Lanterns keep them away.

Progress saves automatically in the browser.

## Code layout
- `src/gen.js` terrain and world generation; `src/regions/*.js` landmarks per city
- `src/mesher.js` chunk meshing with ambient occlusion; `src/textures.js` procedural pixel textures
- `src/player.js` physics and inventory; `src/characters.js` Atlas and Daddy models; `src/monsters.js` Gloomlings
- `src/main.js` game loop, split screen, HUD, saving

Built with [three.js](https://threejs.org) (MIT, vendored in `vendor/`). All blocks, textures and characters are original.
