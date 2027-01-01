"""Pick's theorem on a unit grid. Run with Python 3 and NumPy."""

import numpy as np


def weight_matrix(vertices, shape=(10, 9)):
    """Simple polygon with integer vertices (x, y) in the grid, no holes."""
    # One screen coordinate per grid point. The top row is y = 0.
    y, x = np.indices(shape)
    boundary = np.zeros(shape, dtype=bool)
    inside = np.zeros(shape, dtype=bool)

    # Loop over edges. Each operation acts on the entire grid.
    for (ax, ay), (bx, by) in zip(vertices, np.roll(vertices, -1, axis=0)):
        cross = (bx - ax) * (y - ay) - (by - ay) * (x - ax)
        within_x = (min(ax, bx) <= x) & (x <= max(ax, bx))
        within_y = (min(ay, by) <= y) & (y <= max(ay, by))
        boundary |= (cross == 0) & within_x & within_y

        # A ray pointing right crosses this edge. Include only one endpoint.
        spans_y = (ay > y) != (by > y)
        inside ^= spans_y & (cross * (by - ay) > 0)

    inside &= ~boundary
    W = inside.astype(float) + 0.5 * boundary
    return W


if __name__ == "__main__":
    vertices = np.array([
        [2, 3], [3, 4], [1, 5], [3, 8], [4, 6], [6, 8], [7, 1]
    ])
    W = weight_matrix(vertices)
    area = W.sum() - 1
    print(W)
    print("Inside:", np.count_nonzero(W == 1))
    print("Boundary:", np.count_nonzero(W == 0.5))
    print("Area:", area)

    # Check the result independently using the shoelace formula.
    x, y = vertices.T
    check = abs(x @ np.roll(y, -1) - y @ np.roll(x, -1)) / 2
    assert area == check
