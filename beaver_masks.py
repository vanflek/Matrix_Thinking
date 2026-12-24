"""Beaver Tails | Matrix Thinking
Run with Python 3 and NumPy: python beaver_masks.py
Row and column indices in this file start at zero.
"""
import numpy as np

POND = np.array([
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    [0, 0, 1, 0],
    [1, 0, 0, 0],
    [1, 0, 1, 0],
], dtype=bool)

# H = opening, T = tail area, # = land, . = outside the piece.
PIECES = {
    "A": ["TH", "H."], "B": ["#H", ".T"], "C": ["HT"],
    "D": ["T#", "H."], "E": ["#T", ".H"], "F": [".#", "TH"],
    "G": ["#.", "TH"],
}


def placement_masks(pond, occupied, name, turns=0):
    """Every output has the shape of the pond. Each cell tests one anchor."""
    piece = np.array([list(row) for row in PIECES[name]])
    piece = np.rot90(piece, -turns)
    # The first opening in reading order is marked in gold after rotation.
    origin = np.argwhere(piece == "H")[0]

    rows, cols = np.indices(pond.shape)
    inside = np.ones_like(pond, dtype=bool)
    matches = np.ones_like(pond, dtype=bool)
    clear = np.ones_like(pond, dtype=bool)
    # Loop over the two or three squares of this piece. Each operation
    # evaluates all twenty possible anchors simultaneously.
    for y, x in np.argwhere(piece != "."):
        dy, dx = np.array([y, x]) - origin
        inside &= (0 <= rows + dy) & (rows + dy < pond.shape[0])
        inside &= (0 <= cols + dx) & (cols + dx < pond.shape[1])
        neighbor = np.roll(pond, (-dy, -dx), axis=(0, 1))
        matches &= neighbor == (piece[y, x] == "H")
        clear &= ~np.roll(occupied, (-dy, -dx), axis=(0, 1))
    return inside, inside & matches, inside & matches & clear


if __name__ == "__main__":
    occupied = np.zeros_like(POND)
    for turn in range(4):
        inside, matching, legal = placement_masks(POND, occupied, "C", turn)
        print("Clockwise rotation:", turn * 90, "degrees")
        print("Inside, matching, free:", inside.sum(), matching.sum(), legal.sum())
        print(legal.astype(int))

    # Place C in the bottom left, pointing right. Test F on the same pond.
    occupied[4, :2] = True
    inside, matching, legal = placement_masks(POND, occupied, "F")
    print("F after placing C:", inside.sum(), matching.sum(), legal.sum())
    print(legal.astype(int))
