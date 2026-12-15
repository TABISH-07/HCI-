"""Experiment simulation modules for the 3D Physics Laboratory."""

from .pendulum import PendulumExperiment
from .projectile import ProjectileExperiment
from .bouncing_ball import BouncingBallExperiment

__all__ = [
    "PendulumExperiment",
    "ProjectileExperiment",
    "BouncingBallExperiment",
]
