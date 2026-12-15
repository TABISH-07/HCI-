"""Unit tests for pure Python physics models and input validation helpers."""

import math
import unittest

from utils.helpers import validate_float
from utils.physics_calculations import (
    bouncing_ball_step,
    calculate_bounce_energy_loss_pct,
    calculate_gravitational_pe,
    calculate_kinetic_energy,
    calculate_next_bounce_height,
    calculate_pendulum_period,
    calculate_projectile_metrics,
    pendulum_energies,
    pendulum_step_rk4,
    projectile_state_at_time,
)


class TestPhysicsCalculations(unittest.TestCase):
    def test_pendulum_period(self) -> None:
        # T = 2*pi*sqrt(L/g); for L = 9.81, g = 9.81 -> T = 2*pi
        period = calculate_pendulum_period(9.81, 9.81)
        self.assertAlmostEqual(period, 2.0 * math.pi, places=6)

    def test_pendulum_rk4_energy_conservation(self) -> None:
        theta = math.radians(25.0)
        omega = 0.0
        length = 2.0
        g = 9.81
        initial_e = pendulum_energies(1.0, length, theta, omega, g)["total_energy"]
        for _ in range(200):
            theta, omega = pendulum_step_rk4(theta, omega, length, g, 0.01)
        final_e = pendulum_energies(1.0, length, theta, omega, g)["total_energy"]
        self.assertAlmostEqual(initial_e, final_e, places=4)

    def test_projectile_45_degree_level_ground(self) -> None:
        v0 = 20.0
        g = 10.0
        metrics = calculate_projectile_metrics(v0, 45.0, gravity=g, y0=0.0)
        expected_range = (v0 ** 2) / g
        self.assertAlmostEqual(metrics["horizontal_range"], expected_range, places=5)
        self.assertAlmostEqual(metrics["max_height"], 10.0, places=5)
        state_mid = projectile_state_at_time(
            v0, 45.0, metrics["time_to_peak"], gravity=g, y0=0.0
        )
        self.assertAlmostEqual(state_mid["vy"], 0.0, places=5)

    def test_bouncing_ball_energy_loss_and_step(self) -> None:
        self.assertAlmostEqual(calculate_bounce_energy_loss_pct(0.8), 36.0, places=5)
        self.assertAlmostEqual(calculate_next_bounce_height(10.0, 0.8), 6.4, places=5)
        self.assertAlmostEqual(calculate_gravitational_pe(2.0, 5.0, 10.0), 100.0, places=5)
        self.assertAlmostEqual(calculate_kinetic_energy(2.0, 3.0), 9.0, places=5)

        res = bouncing_ball_step(0.01, -5.0, restitution_e=0.8, gravity=9.81, dt=0.02)
        self.assertTrue(res["bounced"])
        self.assertGreater(res["vy"], 0.0)
        self.assertAlmostEqual(float(res["energy_loss_pct"]), 36.0, places=4)

    def test_validate_float(self) -> None:
        ok, val, err = validate_float(" 12.5 ", 1.0, 20.0, "Height")
        self.assertTrue(ok)
        self.assertEqual(val, 12.5)
        self.assertEqual(err, "")

        ok_bad, val_bad, err_bad = validate_float("abc", 1.0, 20.0, "Height")
        self.assertFalse(ok_bad)
        self.assertIsNone(val_bad)
        self.assertIn("valid number", err_bad)

        ok_range, val_range, err_range = validate_float("25", 1.0, 20.0, "Height")
        self.assertFalse(ok_range)
        self.assertIsNone(val_range)
        self.assertIn("between", err_range)


if __name__ == "__main__":
    unittest.main()
