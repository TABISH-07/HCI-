"""
Experiment 2: 3D Projectile Motion Simulation (VPython).

Demonstrates Computer Graphics concepts:
- 3D geometric primitives (box, cylinder, sphere, arrow, curve, label)
- Rotation of the launch barrel based on user launch angle
- Translation of the projectile along a parabolic 3D trajectory
- Real-time trajectory curve plotting and velocity vector visualization
- Coordinate axes, distance markers, lighting, and HCI validation
"""

import math
import time
from vpython import (
    arrow,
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
    create_coordinate_axes,
    create_grid_floor,
    setup_lab_lighting,
    validate_float,
)
from utils.physics_calculations import (
    calculate_projectile_metrics,
    projectile_state_at_time,
)


class ProjectileExperiment:
    """Interactive 3D Ideal Projectile Motion Simulation."""

    GRAVITY = 9.81
    LAUNCH_HEIGHT = 1.2

    def __init__(self, scene) -> None:
        self.scene = scene

        # Parameters
        self.initial_velocity = 24.0  # m/s
        self.launch_angle_deg = 45.0  # degrees
        self.speed_multiplier = 1.0

        # Simulation state
        self.elapsed_time = 0.0
        self.is_running = False
        self.has_landed = False
        self.nav_action = None

        # Current instantaneous state
        self.curr_x = 0.0
        self.curr_y = self.LAUNCH_HEIGHT
        self.curr_vx = 0.0
        self.curr_vy = 0.0

        # 3D objects
        self.barrel = None
        self.projectile = None
        self.velocity_arrow = None
        self.trajectory_curve = None
        self.peak_marker = None

        # UI elements
        self.vel_slider = None
        self.vel_input = None
        self.angle_slider = None
        self.angle_input = None
        self.error_text = None
        self.metrics_text = None
        self.status_text = None

    def _build_3d_environment(self) -> None:
        """Construct the 3D firing range, axes, launch platform, and projectile."""
        self.scene.background = vector(0.07, 0.10, 0.15)
        setup_lab_lighting(self.scene)

        # Ground plane centered along +X flight path
        create_grid_floor(
            self.scene,
            width=120.0,
            depth=18.0,
            step=5.0,
            y_level=0.0,
            center_x=50.0,
            center_z=0.0,
        )

        # Distance markers every 15 meters along X axis
        for dist in range(0, 106, 15):
            box(
                canvas=self.scene,
                pos=vector(dist, 0.03, 1.4),
                size=vector(0.25, 0.06, 0.9),
                color=vector(0.92, 0.72, 0.25),
            )
            label(
                canvas=self.scene,
                pos=vector(dist, 0.25, 2.3),
                text=f"{dist} m",
                box=False,
                opacity=0,
                color=vector(0.85, 0.90, 0.96),
                height=10,
            )

        # Coordinate axes at launch origin
        create_coordinate_axes(self.scene, length=4.5, origin=vector(0, 0.05, 0))

        # Launch platform base and pedestal
        box(
            canvas=self.scene,
            pos=vector(0, 0.35, 0),
            size=vector(2.6, 0.7, 2.0),
            color=vector(0.30, 0.36, 0.45),
        )
        cylinder(
            canvas=self.scene,
            pos=vector(0, 0.7, -0.45),
            axis=vector(0, 0, 0.9),
            radius=0.35,
            color=vector(0.55, 0.62, 0.72),
        )

        # Rotating launch barrel (cylinder pivoted at (0, LAUNCH_HEIGHT, 0))
        self.barrel = cylinder(
            canvas=self.scene,
            pos=vector(0, self.LAUNCH_HEIGHT, 0),
            axis=vector(2.0, 0, 0),
            radius=0.22,
            color=vector(0.82, 0.52, 0.18),
        )

        # Trajectory path curve
        self.trajectory_curve = curve(
            canvas=self.scene,
            radius=0.07,
            color=vector(0.98, 0.68, 0.20),
        )

        # Peak height indicator marker (hidden until peak reached)
        self.peak_marker = sphere(
            canvas=self.scene,
            pos=vector(0, self.LAUNCH_HEIGHT, 0),
            radius=0.25,
            color=vector(0.22, 0.85, 0.55),
            visible=False,
        )

        # Projectile sphere
        self.projectile = sphere(
            canvas=self.scene,
            pos=vector(0, self.LAUNCH_HEIGHT, 0),
            radius=0.35,
            color=vector(0.95, 0.32, 0.25),
            shininess=0.85,
        )

        # Real-time velocity vector arrow
        self.velocity_arrow = arrow(
            canvas=self.scene,
            pos=vector(0, self.LAUNCH_HEIGHT, 0),
            axis=vector(1, 1, 0),
            shaftwidth=0.11,
            color=vector(0.20, 0.82, 0.96),
        )

        self._reset_state_objects()
        self._set_default_camera()

    def _set_default_camera(self) -> None:
        self.scene.center = vector(24.0, 8.0, 0.0)
        self.scene.forward = vector(-0.15, -0.18, -0.97)
        self.scene.range = 24.0

    def _set_side_camera(self) -> None:
        self.scene.center = vector(24.0, 8.0, 0.0)
        self.scene.forward = vector(0, 0, -1)
        self.scene.range = 24.0

    def _set_top_camera(self) -> None:
        self.scene.center = vector(24.0, 0.0, 0.0)
        self.scene.forward = vector(0, -1, -0.05)
        self.scene.range = 26.0

    def _update_barrel_orientation(self) -> None:
        rad = math.radians(self.launch_angle_deg)
        barrel_len = 2.0
        self.barrel.axis = vector(
            barrel_len * math.cos(rad),
            barrel_len * math.sin(rad),
            0.0,
        )

    def _reset_state_objects(self) -> None:
        self.elapsed_time = 0.0
        self.has_landed = False
        self._update_barrel_orientation()

        rad = math.radians(self.launch_angle_deg)
        self.curr_x = 0.0
        self.curr_y = self.LAUNCH_HEIGHT
        self.curr_vx = self.initial_velocity * math.cos(rad)
        self.curr_vy = self.initial_velocity * math.sin(rad)

        start_pos = vector(0.0, self.LAUNCH_HEIGHT, 0.0)
        self.projectile.pos = start_pos
        self.trajectory_curve.clear()
        self.trajectory_curve.append(pos=start_pos)
        self.peak_marker.visible = False

        # Scale velocity arrow proportionally for clear 3D visual feedback
        self.velocity_arrow.pos = start_pos
        self.velocity_arrow.axis = vector(self.curr_vx, self.curr_vy, 0.0) * 0.14

    def _build_ui(self) -> None:
        self.scene.title = (
            f"{UI_STYLES}"
            "<div class='lab-shell'>"
            "<div class='lab-header'>"
            "<div>"
            "<h2 class='lab-title'>Experiment 2: Projectile Motion</h2>"
            "<p class='lab-subtitle'>Ideal parabolic 2D/3D kinematics without air resistance. "
            "Right-drag to rotate camera; scroll to zoom.</p>"
            "</div>"
            "</div>"
            "</div>"
        )

        self.scene.caption = ""
        self.scene.append_to_caption("<div class='lab-shell'>")

        button(canvas=self.scene, text="Launch / Play", bind=self._on_play)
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
        button(canvas=self.scene, text="Side View", bind=lambda _: self._set_side_camera())
        self.scene.append_to_caption(" ")
        button(canvas=self.scene, text="Top View", bind=lambda _: self._set_top_camera())
        self.scene.append_to_caption("  |  ")
        button(canvas=self.scene, text="Back to Main Menu", bind=self._on_back_to_menu)

        self.scene.append_to_caption("<br><br>")
        self.status_text = wtext(canvas=self.scene, text="<b>Status:</b> Ready to launch")
        self.scene.append_to_caption("<br>")
        self.error_text = wtext(canvas=self.scene, text="")
        self.scene.append_to_caption("<hr>")

        self.scene.append_to_caption("<b>Initial Velocity (5 m/s to 45 m/s):</b> ")
        self.vel_slider = slider(
            canvas=self.scene,
            min=5,
            max=45,
            value=self.initial_velocity,
            step=0.5,
            length=250,
            bind=self._on_vel_slider,
        )
        self.scene.append_to_caption("  Enter value (m/s): ")
        self.vel_input = winput(
            canvas=self.scene,
            text=f"{self.initial_velocity:.1f}",
            width=70,
            bind=self._on_vel_input,
        )
        self.scene.append_to_caption("<br><br>")

        self.scene.append_to_caption("<b>Launch Angle (5 deg to 85 deg):</b> ")
        self.angle_slider = slider(
            canvas=self.scene,
            min=5,
            max=85,
            value=self.launch_angle_deg,
            step=1,
            length=250,
            bind=self._on_angle_slider,
        )
        self.scene.append_to_caption("  Enter value (deg): ")
        self.angle_input = winput(
            canvas=self.scene,
            text=f"{self.launch_angle_deg:.1f}",
            width=70,
            bind=self._on_angle_input,
        )

        self.scene.append_to_caption("<br><br>")
        self.metrics_text = wtext(canvas=self.scene, text="")

        self.scene.append_to_caption(
            "<div class='lab-note'>"
            "<b>Physics Concept &amp; Equations (No Air Resistance):</b><br>"
            "Horizontal motion has constant velocity <code>v<sub>x</sub> = v<sub>0</sub>cos(&theta;)</code>, "
            "while vertical motion experiences constant downward acceleration <code>g = 9.81 m/s&sup2;</code>:<br>"
            "<code>x(t) = v<sub>x0</sub>&middot;t</code> &nbsp;|&nbsp; "
            "<code>y(t) = y<sub>0</sub> + v<sub>y0</sub>&middot;t - &frac12;gt&sup2;</code><br>"
            "Notice how the cyan velocity vector shrinks vertically until it is purely horizontal at the green peak marker."
            "</div></div>"
        )
        self._refresh_readout()

    def _set_error(self, msg: str) -> None:
        self.error_text.text = f"<div class='lab-error'>{msg}</div>" if msg else ""

    def _on_play(self, _) -> None:
        if self.has_landed:
            self._reset_state_objects()
        self.is_running = True
        self.status_text.text = "<b>Status:</b> In flight"
        self._set_error("")

    def _on_pause(self, _) -> None:
        self.is_running = False
        self.status_text.text = "<b>Status:</b> Paused"

    def _on_reset(self, _) -> None:
        self.is_running = False
        self._reset_state_objects()
        self._refresh_readout()
        self.status_text.text = "<b>Status:</b> Reset to launch pad"
        self._set_error("")

    def _on_speed_change(self, m) -> None:
        self.speed_multiplier = float(m.selected.replace("x", ""))

    def _on_vel_slider(self, s) -> None:
        self.initial_velocity = round(float(s.value), 1)
        self.vel_input.text = f"{self.initial_velocity:.1f}"
        self._set_error("")
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_state_objects()
        self._refresh_readout()

    def _on_vel_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 5.0, 45.0, "Initial Velocity (m/s)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.initial_velocity = round(val, 1)
        self.vel_slider.value = self.initial_velocity
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_state_objects()
        self._refresh_readout()

    def _on_angle_slider(self, s) -> None:
        self.launch_angle_deg = round(float(s.value), 1)
        self.angle_input.text = f"{self.launch_angle_deg:.1f}"
        self._set_error("")
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_state_objects()
        else:
            self._update_barrel_orientation()
        self._refresh_readout()

    def _on_angle_input(self, w) -> None:
        ok, val, err = validate_float(w.text, 5.0, 85.0, "Launch Angle (deg)")
        if not ok or val is None:
            self._set_error(err)
            return
        self._set_error("")
        self.launch_angle_deg = round(val, 1)
        self.angle_slider.value = self.launch_angle_deg
        if not self.is_running and self.elapsed_time == 0.0:
            self._reset_state_objects()
        else:
            self._update_barrel_orientation()
        self._refresh_readout()

    def _on_back_to_menu(self, _) -> None:
        self.is_running = False
        self.nav_action = "menu"

    def _refresh_readout(self) -> None:
        metrics = calculate_projectile_metrics(
            self.initial_velocity,
            self.launch_angle_deg,
            self.GRAVITY,
            self.LAUNCH_HEIGHT,
        )
        speed = math.hypot(self.curr_vx, self.curr_vy)
        self.metrics_text.text = (
            "<div class='lab-metrics'>"
            f"<b>Live Position (x, y):</b> ({self.curr_x:6.2f} m, {self.curr_y:5.2f} m) &nbsp;|&nbsp; "
            f"<b>Elapsed Time:</b> {self.elapsed_time:5.2f} s<br>"
            f"<b>Velocity (v<sub>x</sub>, v<sub>y</sub>):</b> ({self.curr_vx:5.2f}, {self.curr_vy:+6.2f}) m/s &nbsp;|&nbsp; "
            f"<b>Speed |v|:</b> {speed:5.2f} m/s<br>"
            f"<b>Theoretical Max Height:</b> {metrics['max_height']:6.2f} m &nbsp;|&nbsp; "
            f"<b>Horizontal Range:</b> {metrics['horizontal_range']:6.2f} m &nbsp;|&nbsp; "
            f"<b>Total Flight Time:</b> {metrics['total_flight_time']:5.2f} s"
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
            dt = min(0.05, now - last_wall)
            last_wall = now

            if self.is_running and not self.has_landed:
                sim_dt = dt * self.speed_multiplier
                self.elapsed_time += sim_dt

                metrics = calculate_projectile_metrics(
                    self.initial_velocity,
                    self.launch_angle_deg,
                    self.GRAVITY,
                    self.LAUNCH_HEIGHT,
                )

                if self.elapsed_time >= metrics["total_flight_time"]:
                    self.elapsed_time = metrics["total_flight_time"]
                    self.has_landed = True
                    self.is_running = False
                    self.status_text.text = "<b>Status:</b> Landed (Click Launch / Play to fire again)"

                state = projectile_state_at_time(
                    self.initial_velocity,
                    self.launch_angle_deg,
                    self.elapsed_time,
                    self.GRAVITY,
                    self.LAUNCH_HEIGHT,
                )
                self.curr_x = state["x"]
                self.curr_y = max(0.35, state["y"]) if not self.has_landed else 0.35
                self.curr_vx = state["vx"]
                self.curr_vy = state["vy"]

                pos = vector(self.curr_x, state["y"], 0.0)
                self.projectile.pos = vector(self.curr_x, max(0.35, state["y"]), 0.0)
                self.trajectory_curve.append(pos=pos)

                self.velocity_arrow.pos = self.projectile.pos
                self.velocity_arrow.axis = vector(self.curr_vx, self.curr_vy, 0.0) * 0.14

                if self.elapsed_time >= metrics["time_to_peak"] and not self.peak_marker.visible:
                    peak_x = metrics["vx0"] * metrics["time_to_peak"]
                    self.peak_marker.pos = vector(peak_x, metrics["max_height"], 0.0)
                    self.peak_marker.visible = True

                ui_accum += dt
                if ui_accum >= 0.04 or self.has_landed:
                    self._refresh_readout()
                    ui_accum = 0.0

        return self.nav_action
