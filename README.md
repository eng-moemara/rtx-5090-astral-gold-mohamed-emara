# RTX 5090 Astral Gold

**Scroll into the gold ROG Astral RTX 5090 Dhahab Edition, down to the 21,760 cores that draw the picture.**

Designed and developed by **Mohamed Emara**.

**[Open the live site](https://eng-moemara.github.io/rtx-5090-astral-gold-mohamed-emara/)**

![The graphics card split by a line: glowing mesh on the left, finished gold on the right](docs/preview.jpg)

## What it does

- **A render, live.** The line across the card follows your mouse. One side is the mesh, the other is the finished gold.
- **Deeper with every scroll:** four fans moving air, the cooler pulled open, 512 memory lines at work, the bare chip.
- **21,760 dots, one for each core,** in 170 groups of 128. Scroll on and they draw a picture of the card.
- **Take it apart.** A slider pulls the layers away from each other, a drag turns the card, and every part is explained.
- **A full table** of specifications.
- Works on phones and with a keyboard, starts still for visitors who prefer reduced motion, and has one button to pause everything.
- Every model is original and built in code. There are no 3D files to download.

| | | |
| --- | --- | --- |
| ![The cooler, pulled open](docs/cooler.jpg) | ![512 memory lines around the chip](docs/memory.jpg) | ![The parts and what they do](docs/parts.jpg) |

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
| `css/` | `base` type and header, `depth` the way into the card, `parts` the parts and specifications |
| `javascript/render.js` | The camera path and the mesh and render line |
| `javascript/flow.js` | Moving air and memory lines |
| `javascript/cores.js` | 21,760 cores that draw a picture |
| `javascript/kit.js` | Studio light, materials and helpers for 3D |
| `javascript/models/` | The card |

## Sources and license

Figures: [ASUS](https://rog.asus.com/eg-en/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-dhahab-edition/), [NVIDIA](https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/), [Notebookcheck](https://www.notebookcheck.net/Asus-announces-GeForce-RTX-5090-ROG-Astral-Dhahab-OC-Edition-graphics-card.957533.0.html) and [Wikipedia](https://en.wikipedia.org/wiki/GeForce_RTX_50_series).

Code: [MIT License](LICENSE). An independent fan project, not connected to ASUS or NVIDIA.
