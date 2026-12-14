(function (root) {
  "use strict";

  const defaults = Object.freeze({
    angle: Math.atan2(3, 4) * 180 / Math.PI,
    friction: 0.25,
    mass: 1,
    length: 8,
    gravity: 10,
    samples: 5
  });

  function multiply(left, right) {
    const width = right[0]?.length;
    if (!width || !left.length || left.some(row => row.length !== right.length) ||
        right.some(row => row.length !== width)) {
      throw new RangeError("Matrix dimensions do not match.");
    }
    return left.map(row => Array.from({ length: width }, (_, j) =>
      row.reduce((sum, entry, k) => sum + entry * right[k][j], 0)
    ));
  }

  function solve(options = {}) {
    const { angle, friction, mass, length, gravity, samples } = { ...defaults, ...options };
    if (![angle, friction, mass, length, gravity].every(Number.isFinite) ||
        angle < 0 || angle > 90 || friction < 0 || mass <= 0 || length <= 0 ||
        gravity <= 0 || !Number.isInteger(samples) || samples < 2) {
      throw new RangeError("Invalid incline parameters.");
    }

    const radians = angle * Math.PI / 180;
    const sine = Math.sin(radians);
    const cosine = angle === 90 ? 0 : Math.cos(radians);
    const parallel = mass * gravity * sine;
    const normal = mass * gravity * cosine;
    const drag = friction * normal;

    // The axes point downhill and out of the surface. Rows are gravity, support and friction.
    const F = [[parallel, -normal || 0], [0, normal], [-drag || 0, 0]];
    const a = multiply([[1, 1, 1]], F).map(row => row.map(force => force / mass));
    // Treat numerical roundoff at the balance angle as zero acceleration.
    const canSlide = parallel - drag > 8 * Number.EPSILON * Math.max(parallel, drag);
    const initialPotential = length * parallel;

    // The columns of D @ C are potential energy, signed friction work and kinetic energy.
    const C = [
      [ parallel,      0,          0],
      [-parallel || 0, -drag || 0, parallel - drag]
    ];

    function evaluate(distances) {
      const D = distances.map(s => [length, s]);
      const t = distances.map(s => [s === 0 ? 0 : canSlide ? Math.sqrt(2 * s / a[0][0]) : null]);
      const V = canSlide ? multiply(t, a) :
        distances.map(s => s === 0 ? [0, 0] : [null, null]);
      const E = canSlide ? multiply(D, C) :
        distances.map(s => s === 0 ? [initialPotential, 0, 0] : [null, null, null]);
      const rows = distances.map((s, i) => {
        const [U, W, K] = E[i];
        const velocity = V[i];
        return {
          s, t: t[i][0], velocity,
          speed: t[i][0] === null ? null : Math.hypot(...velocity),
          U, W, K, speedEnergy: K === null ? null : Math.sqrt(2 * K / mass)
        };
      });
      return { D, t, V, E, rows };
    }

    const distances = Array.from({ length: samples }, (_, i) =>
      i === samples - 1 ? length : i * length / (samples - 1)
    );
    const { D, t, V, E, rows } = evaluate(distances);
    function at(s) {
      if (!Number.isFinite(s)) throw new RangeError("Distance must be a finite number.");
      return evaluate([Math.max(0, Math.min(length, s))]).rows[0];
    }

    return {
      angle, sine, cosine, friction, mass, length, gravity, samples,
      F, a, t, V, D, C, E, canSlide, initialPotential,
      maxSpeed: canSlide ? rows[samples - 1].speed : 0, rows, at
    };
  }

  const api = { defaults, solve, multiply };
  root.InclinePhysics = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(globalThis);
