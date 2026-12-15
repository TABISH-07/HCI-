"""Utility modules for the 3D Physics Laboratory."""

from .physics_calculations import (
    calculate_pendulum_period,
    calculate_pendulum_angular_frequency,
    pendulum_step_rk4,
    pendulum_energies,
    calculate_projectile_metrics,
    projectile_state_at_time,
    calculate_gravitational_pe,
    calculate_kinetic_energy,
    calculate_bounce_energy_loss_pct,
    calculate_next_bounce_height,
    bouncing_ball_step,
)
from .helpers import (
    validate_float,
    clear_scene,
    setup_lab_lighting,
    create_coordinate_axes,
    create_grid_floor,
    UI_STYLES,
)

__all__ = [
    "calculate_pendulum_period",
    "calculate_pendulum_angular_frequency",
    "pendulum_step_rk4",
    "pendulum_energies",
    "calculate_projectile_metrics",
    "projectile_state_at_time",
    "calculate_gravitational_pe",
    "calculate_kinetic_energy",
    "calculate_bounce_energy_loss_pct",
    "calculate_next_bounce_height",
    "bouncing_ball_step",
    "validate_float",
    "clear_scene",
    "setup_lab_lighting",
    "create_coordinate_axes",
    "create_grid_floor",
    "UI_STYLES",
]
