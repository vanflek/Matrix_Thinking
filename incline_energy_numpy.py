"""The block starts from rest. Potential energy is zero at the bottom."""

import numpy as np

m, g, L, mu = 1.0, 10.0, 8.0, 0.25
sin_alpha, cos_alpha = 0.6, 0.8
n = 5  # number of points, including both ends

# Downhill component of gravity, normal force and friction magnitude (N).
F_parallel = m * g * sin_alpha
F_N = m * g * cos_alpha
F_friction = mu * F_N

if F_parallel <= F_friction:
    raise ValueError("The block cannot accelerate downhill from rest.")

# Each row pairs the full length with the distance traveled (m).
S = np.linspace(0, L, n)[:, None]
D = np.hstack((np.full_like(S, L), S))

# The columns give the coefficients for U, work by friction and K.
C = np.array([
    [ F_parallel,  0,           0],
    [-F_parallel, -F_friction,  F_parallel - F_friction]
])

# Compute energy and work in joules at every point.
E = D @ C

# Keep kinetic energy as a column of shape (n, 1).
K = E[:, 2:3]
v = np.sqrt(2 * K / m)
v_max = v.max()

# Check that U - work by friction + K equals the initial energy.
balance = E @ np.array([1, -1, 1])
U0 = m * g * L * sin_alpha
np.testing.assert_allclose(balance, U0)

np.set_printoptions(precision=3, suppress=True)
print("Distance (m) | U (J) | Work by friction (J) | K (J) | Speed (m/s)")
print(np.hstack((S, E, v)))
print("Energy balance (J)", balance)
print(f"Maximum speed {v_max:g} m/s")
