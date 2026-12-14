"""A block slides down an incline from rest. All values use SI units."""

import numpy as np

m = 1.0    # mass in kg
g = 10.0   # gravitational acceleration in m/s^2
L = 8.0    # length of the incline in m
mu = 0.25  # coefficient of kinetic friction
sin_alpha, cos_alpha = 0.6, 0.8
n = 5      # number of points, including both ends

# Each row holds the downhill and outward components of one force.
F_parallel = m * g * sin_alpha
F_N = m * g * cos_alpha
F_friction = mu * F_N

F = np.array([
    [ F_parallel, -F_N],  # gravity
    [ 0,           F_N],  # normal force
    [-F_friction,  0  ]   # friction
])

# Add the rows, then divide the net force by the mass.
F_net = np.ones((1, 3)) @ F
a = F_net / m
a_parallel = a[0, 0]

if a_parallel <= 0:
    raise ValueError("The block cannot accelerate downhill from rest.")

# Each distance and its travel time occupy the same row.
S = np.linspace(0, L, n)[:, None]
t = np.sqrt(2 * S / a_parallel)

# Multiply each time by the acceleration vector.
V = t @ a

# The length of each velocity vector gives the speed at that point.
v = np.linalg.norm(V, axis=1, keepdims=True)
v_max = v.max()

np.set_printoptions(precision=3, suppress=True)
print("Force matrix (N)", F, sep="\n")
print("Net force (N)", F_net)
print("Acceleration (m/s^2)", a)
print("Distance (m) | Time (s) | Downhill and outward velocity (m/s)")
print(np.hstack((S, t, V)))
print(f"Maximum speed {v_max:g} m/s")
