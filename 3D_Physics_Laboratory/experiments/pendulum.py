"""
Experiment 1: 3D Pendulum Motion Simulation (VPython).

Demonstrates Computer Graphics concepts:
- 3D object creation (box, cylinder, sphere, curve, label)
- Translation and rotation of the bob around the fixed pivot
- Dynamic axis scaling of the suspension string
- Three-point lighting and metallic/matte material shading
- Interactive HCI parameter controls with real-time validation
"""

import math
import time
from vpython import (
    box,
    button,
    color,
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
    calculate_pendulum_period,
    pendulum_energies,
    pendulum_step_rk4,
)


class PendulumExperiment:
    """Interactive 3D Simple Pendulum Laboratory Experiment."""

    GRAVITY = 9.81
    BOB_MASS_KG = 1.0
    PIVOT_HEIGHT = 6.2

    def __init__(self, scene) -> None:
        self.scene = scene

        # Simulation parameters (defaults)
        self.length_m = 2.5
        self.initial_angle_deg = 30.0
        self.speed_multiplier = 1.0

        # Dynamic state
        self.theta_rad = math.radians(self.initial_angle_deg)
        self.omega_rad_s = 0.0
        self.elapsed_time = 0.0

        # Control flags
        self.is_running = False
        self.nav_action = None  # Set to "menu" when user exits experiment

        # 3D objects
        self.pivot_pos = vector(0, self.PIVOT_HEIGHT, 0)
        self.string_rod = None
        self.bob = None
        self.bob_collar = None
        self.arc_curve = None
        self.angle_label = None

        # UI widget references
        self.length_slider = None
        self.length_input = None
        self.angle_slider = None
        self.angle_input = None
        self.error_text = None
        self.metrics_text = None
        self.status_text = None

    def _build_3d_environment(self) -> None:
        """Construct the 3D pendulum apparatus, floor, reference lines, and lighting."""
        self.scene.background = vector(0.08, 0.11, 0.16)
        setup_lab_lighting(self.scene)
        create_grid_floor(
            self.scene, width=16.0, depth=12.0, step=2.0, y_level=0.0
        )

        # Support stand base, vertical post, horizontal arm, and pivot bearing
        box(
            canvas=self.scene,
            pos=vector(-2.4, 0.15, 0),
            size=vector(2.2, 0.3, 2.2),
            color=vector(0.28, 0.33, 0.42),
        )
        cylinder(
            canvas=self.scene,
            pos=vector(-2.4, 0.3, 0),
            axis=vector(0, self.PIVOT_HEIGHT + 0.15, 0),
            radius=0.14,
            color=vector(0.55, 0.62, 0.72),
        )
        box(
            canvas=self.scene,
            pos=vector(-1.1, self.PIVOT_HEIGHT + 0.15, 0),
            size=vector(3.0, 0.22, 0.28),
            color=vector(0.45, 0.52, 0.62),
        )
        cylinder(
            canvas=self.scene,
            pos=vector(0, self.PIVOT_HEIGHT, -0.22),
            axis=vector(0, 0, 0.44),
            radius=0.13,
            color=vector(0.85, 0.65, 0.22),
        )

        # Vertical equilibrium reference line (plumb line)
        curve(
            canvas=self.scene,
            pos=[
                self.pivot_pos,
                vector(0, max(0.3, self.PIVOT_HEIGHT - 5.4), 0),
            ],
            radius=0.015,
            color=vector(0.45, 0.65, 0.85),
        )
        label(
            canvas=self.scene,
            pos=vector(0, 0.45, 0.3),
            text="Equilibrium (0 deg)",
            box=False,
            opacity=0,
            color=vector(0.7, 0.85, 1.0),
            height=11,
        )

        # Reference angular arc around pivot
        self.arc_curve = curve(
            canvas=self.scene,
            radius=0.018,
            color=vector(0.95, 0.75, 0.28),
        )

        # Dynamic pendulum string (cylinder) and metallic bob (sphere + collar)
        self.string_rod = cylinder(
            canvas=self.scene,
            pos=self.pivot_pos,
            axis=vector(0, -self.length_m, 0),
            radius=0.032,
            color=vector(0.82, 0.86, 0.92),
        )
        self.bob_collar = cylinder(
            canvas=self.scene,
            pos=self.pivot_pos,
            axis=vector(0, 0.14, 0),
            radius=0.09,
            color=vector(0.85, 0.65, 0.22),
        )
        self.bob = sphere(
            canvas=self.scene,
            pos=self.pivot_pos + vector(0, -self.length_m, 0),
            radius=0.30,
            color=vector(0.18, 0.68, 0.92),
            shininess=0.85,
            make_trail=True,
            trail_type="curve",
            retain=90,
            trail_radius=0.02,
            trail_color=vector(0.25, 0.78, 0.98),
        )

        self.angle_label = label(
            canvas=self.scene,
            pos=self.pivot_pos + vector(0.9, -0.9, 0),
            text="30.0 deg",
            box=True,
            opacity=0.65,
            color=color.white,
            background=vector(0.1, 0.15, 0.22),
            height=12,
        )

        self._set_default_camera()
        self._update_3d_objects()

    def _set_default_camera(self) -> None:
        self.scene.center = vector(0, 3.6, 0)
        self.scene.forward = vector(-0.22, -0.18, -0.96)
        self.scene.range = 4.6

    def _set_front_camera(self) -> None:
        self.scene.center = vector(0, 3.6, 0)
        self.scene.forward = vector(0, 0, -1)
        self.scene.range = 4.5

    def _set_side_camera(self) -> None:
        self.scene.center = vector(0, 3.6, 0)
        self.scene.forward = vector(-1, -0.1, 0)
        self.scene.range = 4.5

    def _update_3d_objects(self) -> None:
        """Update 3D positions, orientations, and angle arc from current state."""
        bob_x = self.length_m * math.sin(self.theta_rad)
        bob_y = self.PIVOT_HEIGHT - self.length_m * math.cos(self.theta_rad)
        bob_pos = vector(bob_x, bob_y, 0)

        rod_vec = bob_pos - self.pivot_pos
        self.string_rod.pos = self.pivot_pos
        self.string_rod.axis = rod_vec

        # Position collar just above bob sphere aligned along the string
        rod_dir = rod_vec.norm()
        self.bob_collar.pos = bob_pos - rod_dir * 0.35
        self.bob_collar.axis = rod_dir * 0.14

        self.bob.pos = bob_pos

        # Redraw angle indicator arc near pivot
        arc_radius = min(1.15, self.length_m * 0.45)
        self.arc_curve.clear()
        steps = 20
        for i in range(steps + 1):
            a = (self.theta_rad * i) / steps
            ax = arc_radius * math.sin(a)
            ay = self.PIVOT_HEIGHT - arc_radius * math.cos(a)
            self.arc_curve.append(pos=vector(ax, ay, 0.04))

        angle_deg = math.degrees(self.theta_rad)
        self.angle_label.pos = self.pivot_pos + vector(
            arc_radius * 1.15 * math.sin(self.theta_rad * 0.5),
            -arc_radius * 1.15 * math.cos(self.theta_rad * 0.5),
            0.15,
        )
        self.angle_label.text = f"{angle_deg:+.1f} deg"

    def _build_ui(self) -> None:
        """Build consistent HCI control panel and educational readout in scene.caption."""
        self.scene.title = (
            f"{UI_STYLES}"
            "<div class='lab-shell'>"
            "<div class='lab-header'>"
            "<div>"
            "<h2 class='lab-title'>Experiment 1: Pendulum Motion</h2>"
            "<p class='lab-subtitle'>Simple harmonic &amp; nonlinear oscillation in 3D space. "
            "Drag with right mouse button to rotate; scroll wheel to zoom.</p>"
            "</div>"
            "</div>"
            "</div>"
        )

        self.scene.caption = ""
        self.scene.append_to_caption("<div class='lab-shell'>")

        # Action row: Play, Pause, Reset, Speed, Camera, Back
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
        button(canvas=self.scene, text="Front", bind=lambda _: self._set_front_camera())
        self.scene.append_to_caption(" ")
        button(canvas=self.scene, text="Side", bind=lambda _: self._set_side_camera())
        self.scene.append_to_caption("  |  ")
        button(canvas=self.scene, text="Back to Main Menu", bind=self._on_back_to_menu)

        self.scene.append_to_caption("<br><br>")
        self.status_text = wtext(canvas=self.scene, text="<b>Status:</b> Paused — Ready")
        self.scene.append_to_caption("<br>")
        self.error_text = wtext(canvas=self.scene, text="")
        self.scene.append_to_caption("<hr>")

        # Parameter controls
        self.scene.append_to_caption("<b>Pendulum Length (0.5 m to 5.0 m):</b> ")
        self.length_slider = slider(
            canvas=self.scene,
            min=0.5,
            max=5.0,
            value=self.length_m,
            step=0.1,
            length=260,
            bind=self._on_length_slider,
        )
        self.scene.append_to_caption("  Enter value (m): ")
        self.length_input = winput(
            canvas=self.scene,
            text=f"{self.length_m:.2f}",
            width=70,
            bind=self._on_length_input,
        )
        self.scene.append_to_caption("<br><br>")

        self.scene.append_to_caption("<b>Initial Angle (-75 deg to +75 deg):</b> ")
        self.angle_slider = slider(
            canvas=self.scene,
            min=-75,
            max=75,
            value=self.initial_angle_deg,
            step=1,
            length=260,
            bind=self._on_angle_slider,
        )
        self.scene.append_to_caption("  Enter value (deg): ")
        self.angle_input = winput(
            canvas=self.scene,
            text=f"{self.initial_angle_deg:.1f}",
            width=70,
            bind=self._on_angle_input,
        )

        self.scene.append_to_caption("<br><br>")
        self.metrics_text = wtext(canvas=self.scene, text="")

        self.scene.append_to_caption(
            "<div class='lab-note'>"
            "<b>Physics Concept &amp; Model Assumptions:</b><br>"
            "A simple pendulum exchanges gravitational potential energy and kinetic energy as "
            "gravity provides a restoring torque proportional to sin(&theta;).<br>"
            "&bull; <b>Theoretical Period (Small-Angle Approximation):</b> "
            "<code>T = 2&pi;&radic;(L / g)</code> assumes &theta; &le; 15&deg; "
            "(where sin(&theta;) &approx; &theta; in radians), a massless inextensible string, "
            "and zero air resistance.<br>"
            "&bull; <b>3D Motion Integration:</b> Uses 4th-order Runge-Kutta (RK4) on the exact "
            "nonlinear equation <code>d&sup2;&theta;/dt&sup2; = -(g/L)sin(&theta;)</code> for "
            "accurate large-angle oscillation."
            "</div></div>"
        )
        self._refresh_readout()

    # ------------------------------------------------------------------
    # Event Callbacks
    # ------------------------------------------------------------------

    def _set_error(self, msg: str) -> None:
        if msg:
            self.error_text.text = f"<div class='lab-error'>{msg}</div>"
        else:
            self.error_text.text = ""

    def _on_play(self, _) -> None:
        self.is_running = True
        self.status_text.text = "<b>Status:</b> Running"
        self._set_error("")

    def _on_pause(self, _) -> None:
        self.is_running = False
        self.status_text.text = "<b>Status:</b> Paused"

    def _on_reset(self, _) -> None:
        self.is_running = False
        self.elapsed_time = 0.0
        self.theta_rad = math.radians(self.initial_angle_deg)
        self.omega_rad_s = 0.0
        self.bob.clear_trail()
        self._update_3d_objects()
        self._refresh_readout()
        self.status_text.text = "<b>Status:</b> Reset to initial state"
        self._set_error("")

    def _on_speed_change(self, m) -> None:
        self.speed_multiplier = float(m.selected.replace("x", ""))

    def _on_length_slider(self, s) -> None:
        self.length_m = round(float(s.value), 2)
        self.length_input.text = f"{self.length_m:.2f}"
        self._set_error("")
        self._update_3d_objects()
        self._refresh_readout()

    def _on_length_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 0.5, 5.0, "Pendulum Length (m)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.length_m = round(val, 2)
        self.length_slider.value = self.length_m
        self._update_3d_objects()
        self._refresh_readout()

    def _on_angle_slider(self, s) -> None:
        self.initial_angle_deg = round(float(s.value), 1)
        self.angle_input.text = f"{self.initial_angle_deg:.1f}"
        self._set_error("")
        if not self.is_running:
            self.theta_rad = math.radians(self.initial_angle_deg)
            self.omega_rad_s = 0.0
            self.bob.clear_trail()
            self._update_3d_objects()
        self._refresh_readout()

    def _on_angle_input(self, w) -> None:
        ok, val, err = validate_float(w.text, -75.0, 75.0, "Initial Angle (deg)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.initial_angle_deg = round(val, 1)
        self.angle_slider.value = self.initial_angle_deg
        if not self.is_running:
            self.theta_rad = math.radians(self.initial_angle_deg)
            self.omega_rad_s = 0.0
            self.bob.clear_trail()
            self._update_3d_objects()
        self._refresh_readout()

    def _on_back_to_menu(self, _) -> None:
        self.is_running = False
        self.nav_action = "menu"

    def _refresh_readout(self) -> None:
        period = calculate_pendulum_period(self.length_m, self.GRAVITY)
        frequency = 1.0 / period
        energies = pendulum_energies(
            self.BOB_MASS_KG,
            self.length_m,
            self.theta_rad,
            self.omega_rad_s,
            self.GRAVITY,
        )
        angle_deg = math.degrees(self.theta_rad)
        small_angle_note = (
            "Within small-angle regime (&le; 15&deg;)"
            if abs(self.initial_angle_deg) <= 15.0
            else "Large-angle nonlinear regime (&gt; 15&deg;; true period slightly exceeds small-angle formula)"
        )
        self.metrics_text.text = (
            "<div class='lab-metrics'>"
            f"<b>Current Angle (&theta;):</b> {angle_deg:+7.2f} deg &nbsp;|&nbsp; "
            f"<b>Angular Velocity (&omega;):</b> {self.omega_rad_s:+6.3f} rad/s &nbsp;|&nbsp; "
            f"<b>Elapsed Time:</b> {self.elapsed_time:6.2f} s<br>"
            f"<b>Theoretical Period (T):</b> {period:6.3f} s &nbsp;|&nbsp; "
            f"<b>Frequency (f):</b> {frequency:5.3f} Hz &nbsp;|&nbsp; "
            f"<b>Linear Speed:</b> {energies['linear_speed']:5.2f} m/s<br>"
            f"<b>KE:</b> {energies['kinetic_energy']:5.2f} J &nbsp;|&nbsp; "
            f"<b>PE:</b> {energies['potential_energy']:5.2f} J &nbsp;|&nbsp; "
            f"<b>Total Energy:</b> {energies['total_energy']:5.2f} J<br>"
            f"<b>Model Note:</b> {small_angle_note}"
            "</div>"
        )

    def run(self) -> str:
        """Initialize the experiment scene and execute its real-time animation loop."""
        clear_scene(self.scene)
        self._build_3d_environment()
        self._build_ui()

        last_wall = time.perf_counter()
        ui_accum = 0.0

        while self.nav_action is None:
            rate(60)
            now = time.perf_counter()
            dt = min(0.05, now - last_wall)
            last_wall = now

            if self.is_running:
                sim_dt = dt * self.speed_multiplier
                # Sub-step RK4 for high numerical stability
                sub_steps = 4
                sub_dt = sim_dt / sub_steps
                for _ in range(sub_steps):
                    self.theta_rad, self.omega_rad_s = pendulum_step_rk4(
                        self.theta_rad,
                        self.omega_rad_s,
                        self.length_m,
                        self.GRAVITY,
                        sub_dt,
                    )
                self.elapsed_time += sim_dt
                self._update_3d_objects()

                ui_accum += dt
                if ui_accum >= 0.05:
                    self._refresh_readout()
                    ui_accum = 0.0

        return self.nav_action
