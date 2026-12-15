"""
Experiment 3: 3D Bouncing Ball Simulation (VPython).

Demonstrates Computer Graphics concepts:
- 3D geometric objects (sphere, box, cylinder, arrow, curve, label)
- Calibrated height ruler markings in 3D space
- Dynamic squash-and-stretch scaling on ground impact
- Illumination, shading, trail curves, and interactive HCI validation
"""

import time
from vpython import (
    arrow,
    box,
    button,
    curve,
    cylinder,
    label,
    menu,
    rate,
    slider,
    sphere,
    vector,
    winput,
    wtext,
)

from utils.helpers import (
    UI_STYLES,
    clear_scene,
    create_grid_floor,
    setup_lab_lighting,
    validate_float,
)
from utils.physics_calculations import (
    bouncing_ball_step,
    calculate_bounce_energy_loss_pct,
    calculate_gravitational_pe,
    calculate_kinetic_energy,
    calculate_next_bounce_height,
)


class BouncingBallExperiment:
    """Interactive 3D Inelastic Bouncing Ball Simulation."""

    BALL_RADIUS = 0.55
    BALL_MASS_KG = 1.0

    def __init__(self, scene) -> None:
        self.scene = scene

        # Parameters
        self.initial_height = 10.0  # meters (height of bottom of ball above floor)
        self.gravity = 9.81         # m/s^2
        self.restitution = 0.80     # coefficient of restitution e in [0.1, 0.98]
        self.speed_multiplier = 1.0

        # Simulation state
        self.curr_height = self.initial_height
        self.curr_vy = 0.0
        self.elapsed_time = 0.0
        self.bounce_count = 0
        self.last_energy_loss_j = 0.0
        self.last_energy_loss_pct = 0.0
        self.current_peak_height = self.initial_height
        self.squash_timer = 0.0

        self.is_running = False
        self.at_rest = False
        self.nav_action = None

        # 3D objects
        self.ball = None
        self.velocity_arrow = None
        self.drop_marker = None
        self.motion_trail = None

        # UI controls
        self.height_slider = None
        self.height_input = None
        self.gravity_slider = None
        self.gravity_input = None
        self.restitution_slider = None
        self.restitution_input = None
        self.error_text = None
        self.metrics_text = None
        self.status_text = None

    def _build_3d_environment(self) -> None:
        """Build the 3D drop chamber, height gauge pole, impact pad, and ball."""
        self.scene.background = vector(0.08, 0.10, 0.15)
        setup_lab_lighting(self.scene)
        create_grid_floor(
            self.scene, width=16.0, depth=14.0, step=2.0, y_level=0.0
        )

        # Impact pad
        box(
            canvas=self.scene,
            pos=vector(0, 0.04, 0),
            size=vector(4.2, 0.08, 4.2),
            color=vector(0.24, 0.31, 0.42),
        )

        # Vertical height gauge pole with meter ticks
        cylinder(
            canvas=self.scene,
            pos=vector(-2.6, 0.0, 0),
            axis=vector(0, 21.0, 0),
            radius=0.10,
            color=vector(0.55, 0.62, 0.72),
        )
        for h in range(0, 21, 2):
            box(
                canvas=self.scene,
                pos=vector(-2.25, h, 0),
                size=vector(0.55, 0.06, 0.12),
                color=vector(0.92, 0.74, 0.25),
            )
            label(
                canvas=self.scene,
                pos=vector(-3.2, h, 0),
                text=f"{h} m",
                box=False,
                opacity=0,
                color=vector(0.85, 0.90, 0.96),
                height=11,
            )

        # Horizontal initial drop height guide line
        self.drop_marker = curve(
            canvas=self.scene,
            pos=[
                vector(-2.0, self.initial_height + self.BALL_RADIUS, 0),
                vector(2.0, self.initial_height + self.BALL_RADIUS, 0),
            ],
            radius=0.025,
            color=vector(0.25, 0.85, 0.60),
        )

        # Bouncing sphere
        self.ball = sphere(
            canvas=self.scene,
            pos=vector(0, self.initial_height + self.BALL_RADIUS, 0),
            radius=self.BALL_RADIUS,
            color=vector(0.96, 0.48, 0.18),
            shininess=0.85,
        )

        self.motion_trail = curve(
            canvas=self.scene,
            radius=0.025,
            color=vector(0.98, 0.68, 0.35),
        )

        self.velocity_arrow = arrow(
            canvas=self.scene,
            pos=self.ball.pos,
            axis=vector(0, 0, 0),
            shaftwidth=0.09,
            color=vector(0.20, 0.82, 0.96),
        )

        self._set_default_camera()

    def _set_default_camera(self) -> None:
        self.scene.center = vector(-0.4, 6.2, 0)
        self.scene.forward = vector(-0.18, -0.15, -0.97)
        self.scene.range = 10.5

    def _set_front_camera(self) -> None:
        self.scene.center = vector(-0.4, 6.2, 0)
        self.scene.forward = vector(0, 0, -1)
        self.scene.range = 10.5

    def _update_drop_marker(self) -> None:
        y = self.initial_height + self.BALL_RADIUS
        self.drop_marker.clear()
        self.drop_marker.append(pos=vector(-2.0, y, 0))
        self.drop_marker.append(pos=vector(2.0, y, 0))

    def _update_ball_visuals(self) -> None:
        # Apply subtle squash-and-stretch scaling right after ground impact
        if self.squash_timer > 0.0:
            squash_factor = 0.72
            stretch_xz = 1.0 / (squash_factor ** 0.5)
            d = self.BALL_RADIUS * 2.0
            self.ball.size = vector(d * stretch_xz, d * squash_factor, d * stretch_xz)
            center_y = self.curr_height + self.BALL_RADIUS * squash_factor
        else:
            d = self.BALL_RADIUS * 2.0
            self.ball.size = vector(d, d, d)
            center_y = self.curr_height + self.BALL_RADIUS

        self.ball.pos = vector(0, center_y, 0)
        self.velocity_arrow.pos = self.ball.pos
        self.velocity_arrow.axis = vector(0, self.curr_vy * 0.16, 0)

    def _reset_simulation(self) -> None:
        self.is_running = False
        self.at_rest = False
        self.curr_height = self.initial_height
        self.curr_vy = 0.0
        self.elapsed_time = 0.0
        self.bounce_count = 0
        self.last_energy_loss_j = 0.0
        self.last_energy_loss_pct = 0.0
        self.current_peak_height = self.initial_height
        self.squash_timer = 0.0
        self.motion_trail.clear()
        self._update_drop_marker()
        self._update_ball_visuals()
        self._refresh_readout()

    def _build_ui(self) -> None:
        self.scene.title = (
            f"{UI_STYLES}"
            "<div class='lab-shell'>"
            "<div class='lab-header'>"
            "<div>"
            "<h2 class='lab-title'>Experiment 3: Bouncing Ball</h2>"
            "<p class='lab-subtitle'>Gravitational free-fall and inelastic ground collisions "
            "governed by coefficient of restitution (e). Right-drag to rotate; scroll to zoom.</p>"
            "</div>"
            "</div>"
            "</div>"
        )

        self.scene.caption = ""
        self.scene.append_to_caption("<div class='lab-shell'>")

        button(canvas=self.scene, text="Play", bind=self._on_play)
        self.scene.append_to_caption(" ")
        button(canvas=self.scene, text="Pause", bind=self._on_pause)
        self.scene.append_to_caption(" ")
        button(canvas=self.scene, text="Reset", bind=self._on_reset)
        self.scene.append_to_caption("  |  Speed: ")
        menu(
            canvas=self.scene,
            choices=["0.25x", "0.5x", "1.0x", "1.5x", "2.0x"],
            index=2,
            bind=self._on_speed_change,
        )
        self.scene.append_to_caption("  |  Camera: ")
        button(canvas=self.scene, text="3D View", bind=lambda _: self._set_default_camera())
        self.scene.append_to_caption(" ")
        button(canvas=self.scene, text="Front View", bind=lambda _: self._set_front_camera())
        self.scene.append_to_caption("  |  ")
        button(canvas=self.scene, text="Back to Main Menu", bind=self._on_back_to_menu)

        self.scene.append_to_caption("<br><br>")
        self.status_text = wtext(canvas=self.scene, text="<b>Status:</b> Paused — Ready to drop")
        self.scene.append_to_caption("<br>")
        self.error_text = wtext(canvas=self.scene, text="")
        self.scene.append_to_caption("<hr>")

        # Initial Height
        self.scene.append_to_caption("<b>Initial Height (1.0 m to 20.0 m):</b> ")
        self.height_slider = slider(
            canvas=self.scene,
            min=1.0,
            max=20.0,
            value=self.initial_height,
            step=0.5,
            length=240,
            bind=self._on_height_slider,
        )
        self.scene.append_to_caption("  Enter value (m): ")
        self.height_input = winput(
            canvas=self.scene,
            text=f"{self.initial_height:.1f}",
            width=70,
            bind=self._on_height_input,
        )
        self.scene.append_to_caption("<br><br>")

        # Gravity
        self.scene.append_to_caption("<b>Gravity g (1.6 m/s&sup2; to 25.0 m/s&sup2;):</b> ")
        self.gravity_slider = slider(
            canvas=self.scene,
            min=1.6,
            max=25.0,
            value=self.gravity,
            step=0.1,
            length=240,
            bind=self._on_gravity_slider,
        )
        self.scene.append_to_caption("  Enter value (m/s&sup2;): ")
        self.gravity_input = winput(
            canvas=self.scene,
            text=f"{self.gravity:.2f}",
            width=70,
            bind=self._on_gravity_input,
        )
        self.scene.append_to_caption("<br><br>")

        # Coefficient of Restitution
        self.scene.append_to_caption("<b>Restitution e (0.10 to 0.98):</b> ")
        self.restitution_slider = slider(
            canvas=self.scene,
            min=0.10,
            max=0.98,
            value=self.restitution,
            step=0.02,
            length=240,
            bind=self._on_restitution_slider,
        )
        self.scene.append_to_caption("  Enter value: ")
        self.restitution_input = winput(
            canvas=self.scene,
            text=f"{self.restitution:.2f}",
            width=70,
            bind=self._on_restitution_input,
        )

        self.scene.append_to_caption("<br><br>")
        self.metrics_text = wtext(canvas=self.scene, text="")

        self.scene.append_to_caption(
            "<div class='lab-note'>"
            "<b>Physics Concept &amp; Collision Model:</b><br>"
            "During each impact with the ground, the rebound speed scales by the coefficient of "
            "restitution <code>e = |v<sub>after</sub>| / |v<sub>before</sub>|</code>. "
            "Because kinetic energy is proportional to v&sup2;, each bounce retains "
            "<code>e&sup2;</code> of its energy and loses <code>(1 - e&sup2;) &times; 100%</code> "
            "to heat, sound, and deformation."
            "</div></div>"
        )
        self._refresh_readout()

    def _set_error(self, msg: str) -> None:
        self.error_text.text = f"<div class='lab-error'>{msg}</div>" if msg else ""

    def _on_play(self, _) -> None:
        if self.at_rest:
            self._reset_simulation()
        self.is_running = True
        self.status_text.text = "<b>Status:</b> Running"
        self._set_error("")

    def _on_pause(self, _) -> None:
        self.is_running = False
        self.status_text.text = "<b>Status:</b> Paused"

    def _on_reset(self, _) -> None:
        self._reset_simulation()
        self.status_text.text = "<b>Status:</b> Reset to initial drop height"
        self._set_error("")

    def _on_speed_change(self, m) -> None:
        self.speed_multiplier = float(m.selected.replace("x", ""))

    def _on_height_slider(self, s) -> None:
        self.initial_height = round(float(s.value), 1)
        self.height_input.text = f"{self.initial_height:.1f}"
        self._set_error("")
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_simulation()
        else:
            self._update_drop_marker()
            self._refresh_readout()

    def _on_height_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 1.0, 20.0, "Initial Height (m)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.initial_height = round(val, 1)
        self.height_slider.value = self.initial_height
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_simulation()
        else:
            self._update_drop_marker()
            self._refresh_readout()

    def _on_gravity_slider(self, s) -> None:
        self.gravity = round(float(s.value), 2)
        self.gravity_input.text = f"{self.gravity:.2f}"
        self._set_error("")
        self._refresh_readout()

    def _on_gravity_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 1.6, 25.0, "Gravity (m/s^2)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.gravity = round(val, 2)
        self.gravity_slider.value = self.gravity
        self._refresh_readout()

    def _on_restitution_slider(self, s) -> None:
        self.restitution = round(float(s.value), 2)
        self.restitution_input.text = f"{self.restitution:.2f}"
        self._set_error("")
        self._refresh_readout()

    def _on_restitution_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 0.10, 0.98, "Coefficient of Restitution (e)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.restitution = round(val, 2)
        self.restitution_slider.value = self.restitution
        self._refresh_readout()

    def _on_back_to_menu(self, _) -> None:
        self.is_running = False
        self.nav_action = "menu"

    def _refresh_readout(self) -> None:
        pe = calculate_gravitational_pe(
            self.BALL_MASS_KG, self.curr_height, self.gravity
        )
        ke = calculate_kinetic_energy(self.BALL_MASS_KG, self.curr_vy)
        total_e = pe + ke
        theo_loss_pct = calculate_bounce_energy_loss_pct(self.restitution)
        next_peak = calculate_next_bounce_height(
            self.current_peak_height, self.restitution
        )

        self.metrics_text.text = (
            "<div class='lab-metrics'>"
            f"<b>Current Height (h):</b> {self.curr_height:6.2f} m &nbsp;|&nbsp; "
            f"<b>Vertical Velocity (v<sub>y</sub>):</b> {self.curr_vy:+6.2f} m/s &nbsp;|&nbsp; "
            f"<b>Bounces:</b> {self.bounce_count:2d} &nbsp;|&nbsp; "
            f"<b>Time:</b> {self.elapsed_time:5.2f} s<br>"
            f"<b>Potential Energy:</b> {pe:6.2f} J &nbsp;|&nbsp; "
            f"<b>Kinetic Energy:</b> {ke:6.2f} J &nbsp;|&nbsp; "
            f"<b>Total Mechanical Energy:</b> {total_e:6.2f} J<br>"
            f"<b>Last Bounce Energy Loss:</b> {self.last_energy_loss_j:5.2f} J ({self.last_energy_loss_pct:4.1f}%) &nbsp;|&nbsp; "
            f"<b>Theoretical Loss/Bounce:</b> {theo_loss_pct:4.1f}% &nbsp;|&nbsp; "
            f"<b>Next Peak Estimate:</b> {next_peak:5.2f} m"
            "</div>"
        )

    def run(self) -> str:
        clear_scene(self.scene)
        self._build_3d_environment()
        self._build_ui()

        last_wall = time.perf_counter()
        ui_accum = 0.0

        while self.nav_action is None:
            rate(60)
            now = time.perf_counter()
            dt = min(0.04, now - last_wall)
            last_wall = now

            if self.is_running and not self.at_rest:
                sim_dt = dt * self.speed_multiplier
                if self.squash_timer > 0.0:
                    self.squash_timer = max(0.0, self.squash_timer - dt)

                # Sub-step integration for clean collision detection
                sub_steps = 4
                sub_dt = sim_dt / sub_steps
                for _ in range(sub_steps):
                    res = bouncing_ball_step(
                        self.curr_height,
                        self.curr_vy,
                        self.restitution,
                        self.gravity,
                        sub_dt,
                        self.BALL_MASS_KG,
                    )
                    self.curr_height = float(res["height"])
                    self.curr_vy = float(res["vy"])

                    if res["bounced"]:
                        self.bounce_count += 1
                        self.last_energy_loss_j = float(res["energy_loss_j"])
                        self.last_energy_loss_pct = float(res["energy_loss_pct"])
                        self.current_peak_height = calculate_next_bounce_height(
                            self.current_peak_height, self.restitution
                        )
                        self.squash_timer = 0.09
                    elif self.curr_height == 0.0 and self.curr_vy == 0.0:
                        self.at_rest = True
                        self.is_running = False
                        self.status_text.text = "<b>Status:</b> Ball came to rest"
                        break

                self.elapsed_time += sim_dt
                self._update_ball_visuals()
                self.motion_trail.append(pos=vector(0, self.curr_height + self.BALL_RADIUS, 0))

                ui_accum += dt
                if ui_accum >= 0.05 or self.at_rest:
                    self._refresh_readout()
                    ui_accum = 0.0

        return self.nav_action
