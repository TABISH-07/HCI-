"""
Pure Python mathematical physics models for the 3D Physics Laboratory.

All calculations use Python's built-in `math` module so they can be
tested independently of the VPython 3D rendering engine.
"""

import math
from typing import Dict, Tuple


# ---------------------------------------------------------------------------
# 1. Pendulum Motion Calculations
# ---------------------------------------------------------------------------

def calculate_pendulum_period(length_m: float, gravity: float = 9.81) -> float:
    """
    Calculate the theoretical time period of a simple pendulum using the
    small-angle approximation:
        T = 2 * pi * sqrt(L / g)

    Assumption: Valid for small angular displacements (theta <= 15 deg),
    massless inextensible string, and zero air resistance/pivot friction.
    """
    if length_m <= 0:
        raise ValueError("Pendulum length must be greater than zero.")
    if gravity <= 0:
        raise ValueError("Gravitational acceleration must be greater than zero.")
    return 2.0 * math.pi * math.sqrt(length_m / gravity)


def calculate_pendulum_angular_frequency(length_m: float, gravity: float = 9.81) -> float:
    """Calculate the natural angular frequency omega = sqrt(g / L) in rad/s."""
    if length_m <= 0 or gravity <= 0:
        raise ValueError("Length and gravity must be positive numbers.")
    return math.sqrt(gravity / length_m)


def pendulum_step_rk4(
    theta_rad: float,
    omega_rad_s: float,
    length_m: float,
    gravity: float,
    dt: float,
) -> Tuple[float, float]:
    """
    Advance the nonlinear pendulum state (theta, omega) by time step `dt`
    using 4th-order Runge-Kutta (RK4) integration.

    Governing differential equation:
        d(theta)/dt = omega
        d(omega)/dt = -(g / L) * sin(theta)
    """
    if length_m <= 0 or gravity <= 0:
        raise ValueError("Length and gravity must be positive.")

    def alpha(th: float) -> float:
        return -(gravity / length_m) * math.sin(th)

    k1_theta = omega_rad_s
    k1_omega = alpha(theta_rad)

    k2_theta = omega_rad_s + 0.5 * dt * k1_omega
    k2_omega = alpha(theta_rad + 0.5 * dt * k1_theta)

    k3_theta = omega_rad_s + 0.5 * dt * k2_omega
    k3_omega = alpha(theta_rad + 0.5 * dt * k2_theta)

    k4_theta = omega_rad_s + dt * k3_omega
    k4_omega = alpha(theta_rad + dt * k3_theta)

    next_theta = theta_rad + (dt / 6.0) * (
        k1_theta + 2.0 * k2_theta + 2.0 * k3_theta + k4_theta
    )
    next_omega = omega_rad_s + (dt / 6.0) * (
        k1_omega + 2.0 * k2_omega + 2.0 * k3_omega + k4_omega
    )
    return next_theta, next_omega


def pendulum_energies(
    mass_kg: float,
    length_m: float,
    theta_rad: float,
    omega_rad_s: float,
    gravity: float = 9.81,
) -> Dict[str, float]:
    """
    Compute kinetic energy, gravitational potential energy (relative to lowest point),
    and total mechanical energy of the pendulum bob.
    """
    linear_speed = abs(omega_rad_s) * length_m
    height_above_lowest = length_m * (1.0 - math.cos(theta_rad))
    ke = 0.5 * mass_kg * (linear_speed ** 2)
    pe = mass_kg * gravity * height_above_lowest
    return {
        "kinetic_energy": ke,
        "potential_energy": pe,
        "total_energy": ke + pe,
        "linear_speed": linear_speed,
    }


# ---------------------------------------------------------------------------
# 2. Projectile Motion Calculations (Ideal, Zero Air Resistance)
# ---------------------------------------------------------------------------

def calculate_projectile_metrics(
    v0: float,
    angle_deg: float,
    gravity: float = 9.81,
    y0: float = 0.0,
) -> Dict[str, float]:
    """
    Calculate ideal projectile motion analytical results without air resistance.

    Equations:
        vx0 = v0 * cos(theta)
        vy0 = v0 * sin(theta)
        H_max = y0 + vy0^2 / (2 * g)
        t_flight = (vy0 + sqrt(vy0^2 + 2 * g * y0)) / g
        Range = vx0 * t_flight
    """
    if v0 < 0:
        raise ValueError("Initial velocity cannot be negative.")
    if gravity <= 0:
        raise ValueError("Gravity must be positive.")
    if y0 < 0:
        raise ValueError("Initial height cannot be negative.")

    theta_rad = math.radians(angle_deg)
    vx0 = v0 * math.cos(theta_rad)
    vy0 = v0 * math.sin(theta_rad)

    time_to_peak = max(0.0, vy0 / gravity)
    max_height = y0 + (vy0 ** 2) / (2.0 * gravity) if vy0 > 0 else y0
    discriminant = max(0.0, (vy0 ** 2) + 2.0 * gravity * y0)
    total_flight_time = (vy0 + math.sqrt(discriminant)) / gravity
    horizontal_range = vx0 * total_flight_time

    return {
        "vx0": vx0,
        "vy0": vy0,
        "time_to_peak": time_to_peak,
        "max_height": max_height,
        "total_flight_time": total_flight_time,
        "horizontal_range": horizontal_range,
    }


def projectile_state_at_time(
    v0: float,
    angle_deg: float,
    t: float,
    gravity: float = 9.81,
    y0: float = 0.0,
) -> Dict[str, float]:
    """
    Compute instantaneous position (x, y) and velocity (vx, vy, speed) at time t.
    """
    t_clamped = max(0.0, t)
    theta_rad = math.radians(angle_deg)
    vx0 = v0 * math.cos(theta_rad)
    vy0 = v0 * math.sin(theta_rad)

    x = vx0 * t_clamped
    y = y0 + vy0 * t_clamped - 0.5 * gravity * (t_clamped ** 2)
    vx = vx0
    vy = vy0 - gravity * t_clamped
    speed = math.hypot(vx, vy)

    return {
        "x": x,
        "y": max(0.0, y),
        "vx": vx,
        "vy": vy,
        "speed": speed,
    }


# ---------------------------------------------------------------------------
# 3. Bouncing Ball Calculations (Simplified Restitution Collision Model)
# ---------------------------------------------------------------------------

def calculate_gravitational_pe(
    mass_kg: float, height_m: float, gravity: float = 9.81
) -> float:
    """Compute gravitational potential energy PE = m * g * h."""
    return mass_kg * gravity * max(0.0, height_m)


def calculate_kinetic_energy(mass_kg: float, velocity_mps: float) -> float:
    """Compute translational kinetic energy KE = 0.5 * m * v^2."""
    return 0.5 * mass_kg * (velocity_mps ** 2)


def calculate_bounce_energy_loss_pct(restitution_e: float) -> float:
    """
    Compute percentage of mechanical energy lost per bounce:
        Loss (%) = (1 - e^2) * 100
    """
    e_clamped = max(0.0, min(1.0, restitution_e))
    return (1.0 - (e_clamped ** 2)) * 100.0


def calculate_next_bounce_height(
    current_peak_height: float, restitution_e: float
) -> float:
    """Compute theoretical next peak height h_{n+1} = e^2 * h_n."""
    e_clamped = max(0.0, min(1.0, restitution_e))
    return max(0.0, current_peak_height) * (e_clamped ** 2)


def bouncing_ball_step(
    height_above_ground: float,
    vy: float,
    restitution_e: float,
    gravity: float,
    dt: float,
    mass_kg: float = 1.0,
) -> Dict[str, float | bool]:
    """
    Advance a vertically bouncing ball by time step `dt` using semi-implicit Euler
    integration and an inelastic impulse collision model at y = 0.

    Returns updated height, vertical velocity, whether a bounce occurred,
    and energy dissipated during the bounce.
    """
    if gravity <= 0:
        raise ValueError("Gravity must be positive.")

    next_vy = vy - gravity * dt
    next_height = height_above_ground + next_vy * dt

    bounced = False
    energy_before = 0.0
    energy_after = 0.0
    energy_loss_j = 0.0
    energy_loss_pct = 0.0

    if next_height <= 0.0 and next_vy < 0.0:
        # Interpolate impact speed cleanly from conservation across the small step
        impact_speed = abs(next_vy)
        next_height = 0.0

        # Threshold to bring micro-bounces cleanly to rest
        if impact_speed < 0.12:
            next_vy = 0.0
        else:
            bounced = True
            energy_before = 0.5 * mass_kg * (impact_speed ** 2)
            rebound_speed = restitution_e * impact_speed
            next_vy = rebound_speed
            energy_after = 0.5 * mass_kg * (rebound_speed ** 2)
            energy_loss_j = max(0.0, energy_before - energy_after)
            energy_loss_pct = (
                (energy_loss_j / energy_before) * 100.0 if energy_before > 0 else 0.0
            )

    return {
        "height": next_height,
        "vy": next_vy,
        "bounced": bounced,
        "energy_loss_j": energy_loss_j,
        "energy_loss_pct": energy_loss_pct,
    }
