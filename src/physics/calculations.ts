export type ExperimentId = 'pendulum' | 'projectile' | 'bouncing_ball';

export interface ValidationResult {
  ok: boolean;
  value: number | null;
  error: string;
}

export function validateFloat(
  raw: string,
  min: number,
  max: number,
  fieldLabel: string
): ValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, value: null, error: `${fieldLabel} cannot be empty.` };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      value: null,
      error: `Invalid input for ${fieldLabel}: please enter a valid number.`,
    };
  }
  if (parsed < min || parsed > max) {
    return {
      ok: false,
      value: null,
      error: `${fieldLabel} must be between ${min} and ${max}.`,
    };
  }
  return { ok: true, value: parsed, error: '' };
}

// ---------------------------------------------------------------------------
// 1. Pendulum Motion (Matches utils/physics_calculations.py)
// ---------------------------------------------------------------------------

export function calculatePendulumPeriod(lengthM: number, gravity = 9.81): number {
  return 2 * Math.PI * Math.sqrt(lengthM / gravity);
}

export function pendulumStepRK4(
  thetaRad: number,
  omegaRadS: number,
  lengthM: number,
  gravity: number,
  dt: number
): [number, number] {
  const alpha = (th: number) => -(gravity / lengthM) * Math.sin(th);

  const k1Theta = omegaRadS;
  const k1Omega = alpha(thetaRad);

  const k2Theta = omegaRadS + 0.5 * dt * k1Omega;
  const k2Omega = alpha(thetaRad + 0.5 * dt * k1Theta);

  const k3Theta = omegaRadS + 0.5 * dt * k2Omega;
  const k3Omega = alpha(thetaRad + 0.5 * dt * k2Theta);

  const k4Theta = omegaRadS + dt * k3Omega;
  const k4Omega = alpha(thetaRad + dt * k3Theta);

  const nextTheta =
    thetaRad + (dt / 6) * (k1Theta + 2 * k2Theta + 2 * k3Theta + k4Theta);
  const nextOmega =
    omegaRadS + (dt / 6) * (k1Omega + 2 * k2Omega + 2 * k3Omega + k4Omega);

  return [nextTheta, nextOmega];
}

export function pendulumEnergies(
  massKg: number,
  lengthM: number,
  thetaRad: number,
  omegaRadS: number,
  gravity = 9.81
) {
  const linearSpeed = Math.abs(omegaRadS) * lengthM;
  const heightAboveLowest = lengthM * (1 - Math.cos(thetaRad));
  const ke = 0.5 * massKg * linearSpeed * linearSpeed;
  const pe = massKg * gravity * heightAboveLowest;
  return {
    kineticEnergy: ke,
    potentialEnergy: pe,
    totalEnergy: ke + pe,
    linearSpeed,
  };
}

// ---------------------------------------------------------------------------
// 2. Projectile Motion (Ideal, Zero Air Resistance)
// ---------------------------------------------------------------------------

export function calculateProjectileMetrics(
  v0: number,
  angleDeg: number,
  gravity = 9.81,
  y0 = 1.2
) {
  const rad = (angleDeg * Math.PI) / 180;
  const vx0 = v0 * Math.cos(rad);
  const vy0 = v0 * Math.sin(rad);
  const timeToPeak = Math.max(0, vy0 / gravity);
  const maxHeight = vy0 > 0 ? y0 + (vy0 * vy0) / (2 * gravity) : y0;
  const discriminant = Math.max(0, vy0 * vy0 + 2 * gravity * y0);
  const totalFlightTime = (vy0 + Math.sqrt(discriminant)) / gravity;
  const horizontalRange = vx0 * totalFlightTime;

  return {
    vx0,
    vy0,
    timeToPeak,
    maxHeight,
    totalFlightTime,
    horizontalRange,
  };
}

export function projectileStateAtTime(
  v0: number,
  angleDeg: number,
  t: number,
  gravity = 9.81,
  y0 = 1.2
) {
  const tc = Math.max(0, t);
  const rad = (angleDeg * Math.PI) / 180;
  const vx0 = v0 * Math.cos(rad);
  const vy0 = v0 * Math.sin(rad);

  const x = vx0 * tc;
  const y = y0 + vy0 * tc - 0.5 * gravity * tc * tc;
  const vx = vx0;
  const vy = vy0 - gravity * tc;
  const speed = Math.hypot(vx, vy);

  return { x, y: Math.max(0, y), vx, vy, speed };
}

// ---------------------------------------------------------------------------
// 3. Bouncing Ball (Restitution Collision Model)
// ---------------------------------------------------------------------------

export function calculateGravitationalPE(
  massKg: number,
  heightM: number,
  gravity = 9.81
): number {
  return massKg * gravity * Math.max(0, heightM);
}

export function calculateKineticEnergy(massKg: number, velocityMps: number): number {
  return 0.5 * massKg * velocityMps * velocityMps;
}

export function calculateBounceEnergyLossPct(restitutionE: number): number {
  const e = Math.max(0, Math.min(1, restitutionE));
  return (1 - e * e) * 100;
}

export function calculateNextBounceHeight(
  currentPeakHeight: number,
  restitutionE: number
): number {
  const e = Math.max(0, Math.min(1, restitutionE));
  return Math.max(0, currentPeakHeight) * e * e;
}

export function bouncingBallStep(
  heightAboveGround: number,
  vy: number,
  restitutionE: number,
  gravity: number,
  dt: number,
  massKg = 1.0
) {
  let nextVy = vy - gravity * dt;
  let nextHeight = heightAboveGround + nextVy * dt;

  let bounced = false;
  let energyLossJ = 0;
  let energyLossPct = 0;

  if (nextHeight <= 0 && nextVy < 0) {
    const impactSpeed = Math.abs(nextVy);
    nextHeight = 0;

    if (impactSpeed < 0.12) {
      nextVy = 0;
    } else {
      bounced = true;
      const energyBefore = 0.5 * massKg * impactSpeed * impactSpeed;
      const reboundSpeed = restitutionE * impactSpeed;
      nextVy = reboundSpeed;
      const energyAfter = 0.5 * massKg * reboundSpeed * reboundSpeed;
      energyLossJ = Math.max(0, energyBefore - energyAfter);
      energyLossPct = energyBefore > 0 ? (energyLossJ / energyBefore) * 100 : 0;
    }
  }

  return {
    height: nextHeight,
    vy: nextVy,
    bounced,
    energyLossJ,
    energyLossPct,
  };
}
