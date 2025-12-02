// Physics Simulation Types

export interface Complex {
  re: number;
  im: number;
}

export interface SystemState {
  position: number; // Current position (x)
  velocity: number; // Current velocity (v)
  integral: number; // Accumulated error
  lastError: number; // Previous error for derivative
}

export interface PIDParams {
  kp: number;
  ki: number;
  kd: number;
  target: number;
}

export interface SimulationResult {
  newState: SystemState;
  controlOutput: number;
  pTerm: number;
  iTerm: number;
  dTerm: number;
}

/**
 * Simulates one time step of a mass-spring-damper-like system controlled by PID.
 * System: m*a = F_control - c*v
 * where m = mass (assumed 1.0), c = damping coefficient
 */
export const stepSimulation = (
  state: SystemState,
  params: PIDParams,
  dt: number = 0.016 // ~60fps
): SimulationResult => {
  const { position, velocity, integral, lastError } = state;
  const { kp, ki, kd, target } = params;

  // 1. Calculate Error
  const error = target - position;

  // 2. PID Terms
  // Proportional
  const pTerm = kp * error;

  // Integral (Trapezoidal approximation could be better, but simple Euler is fine for demo)
  const newIntegral = integral + error * dt;
  // Anti-windup clamping (optional but good for visuals)
  const clampedIntegral = Math.max(-20, Math.min(20, newIntegral));
  const iTerm = ki * clampedIntegral;

  // Derivative (Simple difference)
  // Note: In real systems, we filter the derivative, but raw is fine here.
  const derivative = (error - lastError) / dt;
  const dTerm = kd * derivative;

  // 3. Control Output (Force)
  const controlOutput = pTerm + iTerm + dTerm;

  // 4. Physics Update (Euler Integration)
  const mass = 1.0;
  const damping = 0.5; // Friction/Air resistance

  // F = ma => a = F/m
  // Net Force = Control Force - Damping Force
  const acceleration = (controlOutput - damping * velocity) / mass;

  const newVelocity = velocity + acceleration * dt;
  const newPosition = position + newVelocity * dt;

  return {
    newState: {
      position: newPosition,
      velocity: newVelocity,
      integral: clampedIntegral,
      lastError: error,
    },
    controlOutput,
    pTerm,
    iTerm,
    dTerm,
  };
};