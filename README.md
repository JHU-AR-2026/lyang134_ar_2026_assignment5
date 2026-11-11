# Augmented Reality Assignment 5

Lance Yang

This repository contains a Blender robot, its animations, and a Babylon.js WebXR demo.

| Part | Files |
| --- | --- |
| Q1 | Separate Assignment 4 repository. |
| Q2.a | [Unshaded OBJ and materials](Q2a/) |
| Q2.b | [Colored OBJ and materials](Q2b/) |
| Q2.c | [Facial expression GLB and recording](Q2c/) |
| Q2.d | [Final Blender project](Q2d/robot_final.blend), [animated GLB](Q2d/robot_final.glb), and [walking recording](Q2d/Recording_2d.mp4) |
| Q3 | [WebXR source and assets](Q3/) and [simulated AR recording](Q3/Recording_3.mp4) |

## Run Q3

Open `Q3/index.html` directly in Chrome for the desktop preview. For WebXR simulation, open a terminal in the `Q3` folder and run:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000 in Chrome with Immersive Web Emulator enabled. Click Enter AR, then press and release the virtual right trigger to cycle through Smile, Surprise, and Walk.
