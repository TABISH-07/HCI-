"""
3D Physics Laboratory - Main Application Entry Point.

An interactive 3D educational physics laboratory built with Python and VPython
for university Human-Computer Interaction (HCI) and Computer Graphics coursework.

Experiments included:
1. Pendulum Motion
2. Projectile Motion
3. Bouncing Ball
"""

import math
import time
from vpython import (
    box,
    button,
    canvas,
    curve,
    cylinder,
    label,
    rate,
    sphere,
    vector,
    wtext,
)

from experiments import (
    BouncingBallExperiment,
    PendulumExperiment,
    ProjectileExperiment,
)
from utils.helpers import (
    UI_STYLES,
    clear_scene,
    create_grid_floor,
    setup_lab_lighting,
)


def show_main_menu(scene) -> str:
    """
    Display the Main Menu with an animated 3D laboratory showcase and
    consistent HCI experiment selection controls.

    Returns:
        Selected action string: "pendulum", "projectile", "bouncing_ball", or "exit".
    """
    clear_scene(scene)
    scene.background = vector(0.07, 0.10, 0.15)
    setup_lab_lighting(scene)
    create_grid_floor(scene, width=18.0, depth=12.0, step=2.0, y_level=0.0)

    # ------------------------------------------------------------------
    # Animated 3D Showcase Diorama (Three Mini Apparatuses)
    # ------------------------------------------------------------------
    # 1. Left: Mini Pendulum Rig
    pivot = vector(-4.8, 4.6, 0)
    box(
        canvas=scene,
        pos=vector(-4.8, 0.15, 0),
        size=vector(2.2, 0.3, 1.8),
        color=vector(0.28, 0.34, 0.44),
    )
    cylinder(
        canvas=scene,
        pos=vector(-5.7, 0.3, 0),
        axis=vector(0, 4.4, 0),
        radius=0.08,
        color=vector(0.55, 0.62, 0.72),
    )
    box(
        canvas=scene,
        pos=vector(-5.25, 4.7, 0),
        size=vector(1.1, 0.14, 0.2),
        color=vector(0.55, 0.62, 0.72),
    )
    mini_rod = cylinder(
        canvas=scene,
        pos=pivot,
        axis=vector(0, -2.5, 0),
        radius=0.03,
        color=vector(0.85, 0.88, 0.94),
    )
    mini_bob = sphere(
        canvas=scene,
        pos=pivot + vector(0, -2.5, 0),
        radius=0.28,
        color=vector(0.18, 0.68, 0.92),
        shininess=0.85,
    )
    label(
        canvas=scene,
        pos=vector(-4.8, 5.25, 0),
        text="1. Pendulum Motion",
        box=False,
        opacity=0,
        color=vector(0.75, 0.90, 1.0),
        height=12,
    )

    # 2. Center: Mini Projectile Parabola
    box(
        canvas=scene,
        pos=vector(0, 0.15, 0),
        size=vector(3.4, 0.3, 1.8),
        color=vector(0.28, 0.34, 0.44),
    )
    arc_pts = []
    for i in range(25):
        u = i / 24.0
        px = -1.3 + 2.6 * u
        py = 0.45 + 3.0 * (4.0 * u * (1.0 - u))
        arc_pts.append(vector(px, py, 0))
    curve(
        canvas=scene,
        pos=arc_pts,
        radius=0.03,
        color=vector(0.98, 0.68, 0.20),
    )
    mini_proj = sphere(
        canvas=scene,
        pos=arc_pts[0],
        radius=0.22,
        color=vector(0.95, 0.32, 0.25),
        shininess=0.85,
    )
    label(
        canvas=scene,
        pos=vector(0, 5.25, 0),
        text="2. Projectile Motion",
        box=False,
        opacity=0,
        color=vector(1.0, 0.85, 0.65),
        height=12,
    )

    # 3. Right: Mini Bouncing Ball Pedestal
    box(
        canvas=scene,
        pos=vector(4.8, 0.15, 0),
        size=vector(2.2, 0.3, 1.8),
        color=vector(0.28, 0.34, 0.44),
    )
    mini_ball = sphere(
        canvas=scene,
        pos=vector(4.8, 2.0, 0),
        radius=0.32,
        color=vector(0.96, 0.48, 0.18),
        shininess=0.85,
    )
    label(
        canvas=scene,
        pos=vector(4.8, 5.25, 0),
        text="3. Bouncing Ball",
        box=False,
        opacity=0,
        color=vector(0.65, 0.95, 0.78),
        height=12,
    )

    scene.center = vector(0, 2.4, 0)
    scene.forward = vector(0.0, -0.18, -0.98)
    scene.range = 6.2

    # ------------------------------------------------------------------
    # Main Menu UI
    # ------------------------------------------------------------------
    selection = {"choice": None}
    show_about = {"visible": False}

    scene.title = (
        f"{UI_STYLES}"
        "<div class='lab-shell'>"
        "<div class='lab-header'>"
        "<div>"
        "<h1 class='lab-title'>3D Physics Laboratory</h1>"
        "<p class='lab-subtitle'>Welcome to the interactive 3D educational physics workbench. "
        "Select an experiment below to configure parameters, observe real-time 3D motion, "
        "and inspect analytical physics results.</p>"
        "</div>"
        "</div>"
        "</div>"
    )

    scene.caption = ""
    scene.append_to_caption("<div class='lab-shell'>")
    scene.append_to_caption("<div class='lab-grid'>")

    # Card 1
    scene.append_to_caption(
        "<div class='lab-card'>"
        "<h4>1. Pendulum Motion</h4>"
        "<p>Investigate periodic oscillation, restoring torque, energy exchange, "
        "and the small-angle time period formula <code>T = 2&pi;&radic;(L/g)</code>.</p>"
        "</div>"
    )
    # Card 2
    scene.append_to_caption(
        "<div class='lab-card'>"
        "<h4>2. Projectile Motion</h4>"
        "<p>Launch a 3D projectile at adjustable speed and angle to analyze parabolic "
        "trajectories, velocity vectors, peak height, and horizontal range.</p>"
        "</div>"
    )
    # Card 3
    scene.append_to_caption(
        "<div class='lab-card'>"
        "<h4>3. Bouncing Ball</h4>"
        "<p>Drop a ball under customizable gravity and coefficient of restitution "
        "to observe bounce counts, squash deformation, and energy loss.</p>"
        "</div>"
    )
    scene.append_to_caption("</div><br>")

    def choose(name: str) -> None:
        selection["choice"] = name

    button(
        canvas=scene,
        text="Start Experiment 1: Pendulum Motion",
        bind=lambda _: choose("pendulum"),
    )
    scene.append_to_caption("  ")
    button(
        canvas=scene,
        text="Start Experiment 2: Projectile Motion",
        bind=lambda _: choose("projectile"),
    )
    scene.append_to_caption("  ")
    button(
        canvas=scene,
        text="Start Experiment 3: Bouncing Ball",
        bind=lambda _: choose("bouncing_ball"),
    )
    scene.append_to_caption("<br><br>")

    about_panel = wtext(canvas=scene, text="")

    def toggle_about(_) -> None:
        show_about["visible"] = not show_about["visible"]
        if show_about["visible"]:
            about_panel.text = (
                "<div class='lab-note'>"
                "<b>Instructions &amp; About 3D Physics Laboratory</b><br>"
                "&bull; <b>Camera Rotation:</b> Hold the right mouse button (or Ctrl + Left-drag) and move the mouse.<br>"
                "&bull; <b>Zoom In / Out:</b> Use the mouse scroll wheel or pinch gesture.<br>"
                "&bull; <b>Pan Camera:</b> Hold Shift + Left-drag.<br>"
                "&bull; <b>Experiment Controls:</b> Every simulation provides Play, Pause, Reset, Animation Speed, "
                "sliders, validated numeric inputs, and real-time physical calculations.<br>"
                "&bull; <b>Course Context:</b> Built with Python and VPython to demonstrate HCI usability "
                "and 3D Computer Graphics primitives, transforms, animation, lighting, and shading."
                "</div>"
            )
        else:
            about_panel.text = ""

    button(
        canvas=scene,
        text="Instructions & About",
        bind=toggle_about,
    )
    scene.append_to_caption("  ")
    button(
        canvas=scene,
        text="Exit Laboratory",
        bind=lambda _: choose("exit"),
    )
    scene.append_to_caption("<br>")
    scene.append_to_caption("</div>")

    t = 0.0
    last_time = time.perf_counter()

    while selection["choice"] is None:
        rate(60)
        now = time.perf_counter()
        dt = min(0.05, now - last_time)
        last_time = now
        t += dt

        # Animate miniature showcase objects smoothly
        angle = 0.45 * math.sin(t * 2.1)
        bob_x = pivot.x + 2.5 * math.sin(angle)
        bob_y = pivot.y - 2.5 * math.cos(angle)
        mini_bob.pos = vector(bob_x, bob_y, 0)
        mini_rod.axis = mini_bob.pos - pivot

        u = (t * 0.45) % 1.0
        mini_proj.pos = vector(
            -1.3 + 2.6 * u,
            0.45 + 3.0 * (4.0 * u * (1.0 - u)),
            0,
        )

        bounce_phase = abs(math.sin(t * 2.6))
        mini_ball.pos = vector(4.8, 0.62 + 2.8 * bounce_phase, 0)

    return selection["choice"]


def main() -> None:
    """Create the primary VPython canvas and run the menu-experiment navigation loop."""
    lab_canvas = canvas(
        width=1080,
        height=520,
        title="3D Physics Laboratory",
        background=vector(0.07, 0.10, 0.15),
    )

    while True:
        choice = show_main_menu(lab_canvas)

        if choice == "pendulum":
            experiment = PendulumExperiment(lab_canvas)
            result = experiment.run()
        elif choice == "projectile":
            experiment = ProjectileExperiment(lab_canvas)
            result = experiment.run()
        elif choice == "bouncing_ball":
            experiment = BouncingBallExperiment(lab_canvas)
            result = experiment.run()
        else:
            clear_scene(lab_canvas)
            lab_canvas.title = (
                f"{UI_STYLES}"
                "<div class='lab-shell'>"
                "<h2 class='lab-title'>3D Physics Laboratory Closed</h2>"
                "<p class='lab-subtitle'>Thank you for using the 3D Physics Laboratory. "
                "You may now close this browser tab.</p>"
                "</div>"
            )
            break

        if result == "exit":
            break


if __name__ == "__main__":
    main()
