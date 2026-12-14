"""Compare two ways to find the speed at each point on an incline.

The block starts from rest. Potential energy is zero at the bottom.
All values use SI units.
"""

import numpy as np

m, g, L, mu = 1.0, 10.0, 8.0, 0.25
sin_alpha, cos_alpha = 0.6, 0.8
n = 5

S = np.linspace(0, L, n)[:, None]
F_parallel = m * g * sin_alpha
F_N = m * g * cos_alpha
F_friction = mu * F_N

if F_parallel <= F_friction:
    raise ValueError("The block cannot accelerate downhill from rest.")

# 1. Newton's second law. The axes point downhill and out of the surface.
F = np.array([
    [ F_parallel, -F_N],
    [ 0,           F_N],
    [-F_friction,  0  ]
])

a = (np.ones((1, 3)) @ F) / m
t = np.sqrt(2 * S / a[0, 0])
V = t @ a
v_newton = np.linalg.norm(V, axis=1, keepdims=True)

# 2. Work and energy. The columns of E hold U, work by friction and K.
D = np.hstack((np.full_like(S, L), S))
C = np.array([
    [ F_parallel,  0,           0],
    [-F_parallel, -F_friction,  F_parallel - F_friction]
])

E = D @ C
K = E[:, 2:3]
v_energy = np.sqrt(2 * K / m)

# Check the energy balance and compare speeds at every point.
balance = E @ np.array([1, -1, 1])
np.testing.assert_allclose(balance, m * g * L * sin_alpha)
np.testing.assert_allclose(v_newton, v_energy)

np.set_printoptions(precision=3, suppress=True)
print("Distance (m) | Time (s) | Speed from Newton and energy (m/s)")
print(np.hstack((S, t, v_newton, v_energy)))
print("Distance (m) | U (J) | Work by friction (J) | K (J)")
print(np.hstack((S, E)))
print(f"Maximum speed {v_newton.max():g} m/s")
