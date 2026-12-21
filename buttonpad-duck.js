(() => {
  "use strict";

  const original = [
    [0, 0, 0, 1, 0],
    [0, 0, 0, 1, 1],
    [1, 0, 0, 1, 0],
    [1, 1, 1, 1, 0],
    [0, 1, 1, 0, 0],
  ];

  const lab = document.getElementById("experiment");
  const originalTable = document.getElementById("original");
  const resultTable = document.getElementById("result");
  const digitsButton = document.getElementById("digits");
  const history = document.getElementById("history");
  let result = original;
  let moves = [];

  const sequences = [
    ["Mirror", "Mirror"],
    ["Rotate", "Rotate", "Rotate", "Rotate"],
    ["Mirror", "Rotate", "Mirror", "Rotate"],
    ["Rotate", "Mirror", "Rotate", "Mirror"],
  ];
  const sequenceButtons = document.querySelectorAll("[data-sequence]");
  const nextButton = document.getElementById("next-step");
  const progress = document.getElementById("sequence-progress");
  let selected = null;
  let step = 0;

  function resetBoard() {
    result = original;
    moves = [];
    draw(resultTable, result);
    history.textContent = "Reset. The original and result match.";
  }

  function selectSequence(index) {
    selected = index;
    step = 0;
    sequenceButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === selected));
    });
    if (index !== null) resetBoard();
    updateSequence();
  }

  function updateSequence() {
    const sequence = selected === null ? null : sequences[selected];
    const complete = sequence !== null && step === sequence.length;
    nextButton.disabled = sequence === null || complete;
    progress.dataset.completed = String(complete);

    if (sequence === null) {
      progress.textContent = "Choose one of the four sequences to begin.";
    } else if (complete) {
      const matches = result.every((row, r) =>
        row.every((value, c) => value === original[r][c])
      );
      progress.textContent = matches
        ? "All " + step + " steps complete. The original and result match!"
        : "All " + step + " steps complete. The result differs from the original.";
    } else {
      progress.textContent = "Step " + step + " of " + sequence.length
        + " · Next: " + sequence[step];
    }
  }

  function rotate(matrix) {
    const height = matrix.length;
    return matrix[0].map((_, column) =>
      matrix.map((_, row) => matrix[height - 1 - row][column])
    );
  }

  function mirror(matrix) {
    return matrix.map(row => [...row].reverse());
  }

  const transforms = { Rotate: rotate, Mirror: mirror };

  sequenceButtons.forEach((button, index) => {
    button.addEventListener("click", () => selectSequence(index));
  });

  nextButton.addEventListener("click", () => {
    if (selected === null || step >= sequences[selected].length) return;
    const name = sequences[selected][step];
    apply(name, transforms[name](result));
    step++;
    updateSequence();
  });

  function draw(table, matrix) {
    const body = document.createElement("tbody");

    for (const values of matrix) {
      const row = body.insertRow();
      for (const value of values) {
        const cell = row.insertCell();
        cell.classList.toggle("on", value === 1);
        const bit = document.createElement("span");
        bit.className = "bit";
        bit.textContent = value;
        cell.append(bit);
      }
    }

    table.replaceChildren(body);
  }

  function apply(name, next) {
    result = next;
    moves = [...moves.slice(-5), name];
    draw(resultTable, result);
    history.textContent = "Recent moves: " + moves.join(" → ");
  }

  document.getElementById("rotate").addEventListener("click", () => {
    selectSequence(null);
    apply("Rotate", rotate(result));
  });

  document.getElementById("mirror").addEventListener("click", () => {
    selectSequence(null);
    apply("Mirror", mirror(result));
  });

  document.getElementById("reset").addEventListener("click", () => {
    selectSequence(null);
    resetBoard();
  });

  digitsButton.addEventListener("click", () => {
    const show = lab.classList.toggle("show-values");
    digitsButton.setAttribute("aria-pressed", String(show));
    digitsButton.textContent = show ? "Hide 0/1" : "Show 0/1";
  });

  draw(originalTable, original);
  draw(resultTable, result);
})();
