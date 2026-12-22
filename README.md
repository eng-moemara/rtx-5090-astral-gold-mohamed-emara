# RTX 5090 Astral Gold

**Open the gold ROG Astral RTX 5090 Dhahab Edition in 3D and see every component under the shroud.**

Designed and developed by **Mohamed Emara**.

**[Open the live site](https://eng-moemara.github.io/rtx-5090-astral-gold-mohamed-emara/)**

![The gold graphics card open over a glass tank of molten gold](docs/preview.jpg)

## What it does

- **One long pour.** The card opens, its chips and screws fall into a tank and melt to gold, the gold runs over the cooler into a mould, then a crucible plates the finished card.
- **The card in 3D,** at its real size: shroud, four turning fans, fins, heat pipes, vapor chamber, board, GPU, memory and backplate.
- **Take it apart.** One click pulls the layers away from each other.
- **Every part explained,** with a full table of specifications.
- Works on phones and with a keyboard, starts still for visitors who prefer reduced motion, and has one button to pause everything.
- Every model is original and built in code. There are no 3D files to download.

| | | |
| --- | --- | --- |
| ![Scene 2](docs/pour.jpg) | ![Scene 3](docs/ribbon.jpg) | ![Scene 4](docs/finished.jpg) |

## Built with

HTML, CSS and JavaScript with [Three.js](https://threejs.org) for 3D and [Lenis](https://lenis.darkroom.engineering) for smooth scrolling. Both are bundled in `javascript/vendor/three.js` under their MIT licenses.

## Run it

The page uses JavaScript modules, so it needs a small web server:

```powershell
python -m http.server 8000
```

Then open http://localhost:8000.

## Files

| Path | What is in it |
| --- | --- |
| `index.html` | The page and all specifications |
| `css/` | `tokens` colours and type, `base` header and buttons, `pour` the four scenes, `site` everything specific to this page |
| `javascript/pour.js` | The scroll choreography |
| `javascript/stage.js` | 3D stage, liquid streams, falling parts, glass, ribbon |
| `javascript/models/` | The models |

## Sources and license

Figures: [ASUS](https://rog.asus.com/eg-en/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-dhahab-edition/), [NVIDIA](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/), [Notebookcheck](https://www.notebookcheck.net/Asus-announces-GeForce-RTX-5090-ROG-Astral-Dhahab-OC-Edition-graphics-card.957533.0.html) and [Wikipedia](https://en.wikipedia.org/wiki/GeForce_RTX_50_series).

Code: [MIT License](LICENSE). An independent fan project, not connected to ASUS or NVIDIA.
