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
    const height = result.length;
    const next = result[0].map((_, column) =>
      result.map((_, row) => result[height - 1 - row][column])
    );
    apply("Rotate", next);
  });

  document.getElementById("mirror").addEventListener("click", () => {
    apply("Mirror", result.map(row => [...row].reverse()));
  });

  document.getElementById("reset").addEventListener("click", () => {
    result = original;
    moves = [];
    draw(resultTable, result);
    history.textContent = "Reset. The original and result match.";
  });

  digitsButton.addEventListener("click", () => {
    const show = lab.classList.toggle("show-values");
    digitsButton.setAttribute("aria-pressed", String(show));
    digitsButton.textContent = show ? "Hide 0/1" : "Show 0/1";
  });

  draw(originalTable, original);
  draw(resultTable, result);
})();
