export const lights = 3, samples = 9;
export const lightPhase = i => i * 2.4;
export const orbitSpeed = i => 1.3 + i * 0.1;
export const trailStrength = i => 1 - i / samples;
