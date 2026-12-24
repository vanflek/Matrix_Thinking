"""Beaver Tails | Exact cover on Pond 1
Run with Python 3 and NumPy: python beaver_cover.py
Run without a second file. The website numbers its rows from 1.
Python indices start at zero, so move 17 is M[16].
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


def build_matrix(pond):
    """One row per move: 20 squares in reading order, then pieces A to G."""
    empty = np.zeros_like(pond)
    groups = []
    for j, name in enumerate(PIECES):
        for turn in range(4):
            _, _, legal = placement_masks(pond, empty, name, turn)
            origins = np.argwhere(legal)
            if not len(origins):
                continue
            piece = np.rot90([list(line) for line in PIECES[name]], -turn)
            offsets = np.argwhere(piece != ".") - np.argwhere(piece == "H")[0]
            # Broadcast all legal origins against every square of this piece.
            coordinates = origins[:, None, :] + offsets[None, :, :]
            cells = coordinates[..., 0] * pond.shape[1] + coordinates[..., 1]
            group = np.zeros((len(origins), pond.size + len(PIECES)), dtype=int)
            group[np.arange(len(origins))[:, None], cells] = 1
            group[:, pond.size + j] = 1
            groups.append(group)
    return np.vstack(groups)


def search(M, available, used):
    """Branch on the unused piece with the fewest moves. Undo by returning."""
    if used.all():
        return []
    counts = M[available, POND.size:].sum(axis=0)
    piece = np.argmin(np.where(used, len(M) + 1, counts))
    candidates = available & (M[:, POND.size + piece] == 1)
    for k in np.flatnonzero(candidates):
        # One matrix-vector product tests ALL moves against row k.
        conflict = (M @ M[k]) > 0
        remaining = available & ~conflict
        rest = search(M, remaining, used | M[k, POND.size:].astype(bool))
        if rest is not None:
            return [k] + rest
    return None


def solve(M, first=None):
    available = np.ones(len(M), dtype=bool)
    used = np.zeros(len(PIECES), dtype=bool)
    if first is None:
        return search(M, available, used)
    available &= (M @ M[first]) == 0
    used |= M[first, POND.size:].astype(bool)
    rest = search(M, available, used)
    return None if rest is None else [first] + rest


if __name__ == "__main__":
    M = build_matrix(POND)
    print("M.shape =", M.shape)
    # Start with C at the bottom left, tail pointing right.
    solution = solve(M, first=16)
    if solution is None:
        raise ValueError("This first move blocks the solution. Try another row.")

    x = np.zeros(len(M), dtype=int)
    available = np.ones(len(M), dtype=bool)
    print("Selected row numbers (1-based):", [int(k + 1) for k in solution])
    for k in solution:
        x[k] = 1
        same = (M[:, 20:] @ M[k, 20:]) > 0
        overlap = (M[:, :20] @ M[k, :20]) > 0
        keep = available & ~(same | overlap)
        print(f"Row {k+1}: {available.sum()} - 1 selected"
              f" - {(available & same).sum()-1} same piece"
              f" - {(available & ~same & overlap).sum()} overlap"
              f" = {keep.sum()} remaining")
        available = keep

    result = x @ M
    print("Pond coverage:\n", result[:20].reshape(POND.shape))
    print("Uses of A to G:", result[20:])
    assert np.all(result == 1)

    # The other starting position is legal but leads to a dead end.
    print("Can we finish after row 12?", solve(M, first=11) is not None)
