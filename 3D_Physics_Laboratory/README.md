# 3D Physics Laboratory

An interactive 3D educational physics laboratory built with **Python** and **VPython** for university **Human-Computer Interaction (HCI)** and **Computer Graphics** coursework.

---

## Project Overview

The **3D Physics Laboratory** allows students to select virtual physics experiments from a unified Main Menu, customize physical parameters with real-time input validation, control playback (`Play`, `Pause`, `Reset`, `Animation Speed`), rotate/zoom the 3D camera, and inspect live analytical calculations alongside short educational explanations.

### Included Experiments

1. **Pendulum Motion** — Fixed stand, dynamic suspension string, metallic bob with motion trail, equilibrium plumb line, angular arc, nonlinear RK4 simulation, and small-angle theoretical time period ($T = 2\pi\sqrt{L/g}$).
2. **Projectile Motion** — Launch platform with rotating barrel, 3D coordinate axes, calibrated distance markers, parabolic trajectory curve, real-time velocity vector arrow, peak height marker, and ideal kinematics calculations ($H_{\max}$, $R$, $T_{\text{flight}}$).
3. **Bouncing Ball** — Impact pad, 20 m calibrated height gauge pole, bouncing sphere with impact squash-and-stretch scaling, bounce counter, gravitational/kinetic energy readout, and energy loss per collision.

---

## Project Structure

```text
3D_Physics_Laboratory/
│
├── main.py                       # Application entry point, 3D Main Menu & navigation loop
├── requirements.txt              # Python dependency list (VPython)
├── README.md                     # Documentation, setup guide, & syllabus mapping
│
├── experiments/
│   ├── __init__.py               # Package exports
│   ├── pendulum.py               # Experiment 1: Pendulum Motion
│   ├── projectile.py             # Experiment 2: Projectile Motion
│   └── bouncing_ball.py          # Experiment 3: Bouncing Ball
│
├── utils/
│   ├── __init__.py               # Package exports
│   ├── physics_calculations.py   # Pure Python/math physics equations & RK4/Euler integrators
│   └── helpers.py                # Scene reset, 3-point lighting, axes, grid floor, input validation
│
└── tests/
    └── test_physics.py           # Unit tests for mathematical models and input validation
```

---

## Installation & Execution (Windows & VS Code)

### Prerequisites
- **Python 3.9 – 3.12** installed on Windows (during installation, check **"Add Python to PATH"**).
- **Visual Studio Code (VS Code)** with the official Python extension installed.

### Step-by-Step Terminal Commands

1. Open the `3D_Physics_Laboratory` folder in **VS Code** (`File -> Open Folder...`).
2. Open the VS Code integrated terminal (`Ctrl + ~` or `Terminal -> New Terminal`).
3. *(Recommended)* Create and activate a virtual environment:
   ```powershell
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   ```
   *(If PowerShell blocks activation, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` or use Command Prompt with `venv\Scripts\activate.bat`.)*
4. Install the required library (`vpython`):
   ```powershell
   pip install -r requirements.txt
   ```
5. Run the unit tests for the physics math module:
   ```powershell
   python -m unittest discover -s tests -v
   ```
6. Launch the 3D Physics Laboratory:
   ```powershell
   python main.py
   ```

### How VPython Opens in the Browser
When you run `python main.py`, VPython starts a lightweight local WebSocket/HTTP server on `localhost` and automatically opens your default web browser (Chrome, Edge, or Firefox) to render the interactive 3D WebGL scene. **No internet connection or database is required** once `vpython` is installed.

### 3D Camera Controls
- **Rotate Camera:** Right-drag (or `Ctrl` + Left-drag) anywhere inside the 3D canvas.
- **Zoom In / Out:** Scroll the mouse wheel.
- **Pan:** `Shift` + Left-drag.

---

## Teacher Demonstration Script

1. Run `python main.py` in VS Code and show the **Main Menu** with the three animated 3D miniature apparatuses and the **Instructions & About** toggle.
2. Click **Start Experiment 1: Pendulum Motion**:
   - Adjust the **Pendulum Length** and **Initial Angle** using sliders and numeric input boxes (demonstrate invalid input such as `999` or `"abc"` to show the HCI validation banner).
   - Click **Play**, adjust **Speed** (`0.5x` / `2.0x`), switch **Camera** presets, and compare the live oscillation with the theoretical period $T$.
   - Click **Back to Main Menu** to confirm clean scene isolation.
3. Click **Start Experiment 2: Projectile Motion**:
   - Change the **Launch Angle** and watch the 3D barrel **rotate** before firing.
   - Click **Launch / Play**, point out the parabolic curve, cyan velocity vector shrinking vertically at the green peak marker, and analytical range/height readouts.
4. Click **Start Experiment 3: Bouncing Ball**:
   - Adjust **Initial Height**, **Gravity**, and **Restitution ($e$)**.
   - Click **Play** and highlight the **squash-and-stretch scaling** on ground contact, increasing bounce count, and per-bounce energy loss percentage $(1 - e^2) \times 100\%$.

---

## HCI & Computer Graphics Syllabus Mapping

| Course Concept | Implementation in 3D Physics Laboratory |
| :--- | :--- |
| **3D Object Creation & Primitives** | `sphere`, `box`, `cylinder`, `arrow`, `curve`, and `label` in all experiments. |
| **Translation & Positioning** | Bob, projectile, and ball coordinates updated smoothly per frame in 3D space. |
| **Rotation** | Launch barrel orientation updated dynamically with trigonometric `axis` vector; pendulum arm rotates about fixed pivot. |
| **Scaling** | Dynamic string length (`axis` scaling) in Pendulum; squash-and-stretch `size` deformation on ground impact in Bouncing Ball. |
| **Animation & Timing** | Fixed-cap `dt` loop paced at `rate(60)` with adjustable speed multipliers (`0.25x`–`2.0x`). |
| **Lighting & Shading** | Three-point lighting rig (`distant_light` key, cool fill, rim + `scene.ambient`) and metallic `shininess`. |
| **3D Visualization & Camera** | Coordinate axes, ground grids, distance/height rulers, motion trails, orbit/zoom, and preset camera views. |
| **HCI Usability & Consistency** | Unified menu navigation, consistent Play/Pause/Reset placement, immediate visual feedback, readable contrast, and input validation with clear error messages. |
