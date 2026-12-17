import tkinter as tk

import buttonpad
import numpy as np
import pygame


DUCK = np.array([
    [0, 0, 0, 1, 0],
    [0, 0, 0, 1, 1],
    [1, 0, 0, 1, 0],
    [1, 1, 1, 1, 0],
    [0, 1, 1, 0, 0],
], dtype=np.uint8)

CELL = 40
BACKGROUND = "#14243b"
COLORS = ("#233953", "#ffcf52")
TEXT_COLORS = ("#dbe9fb", "#14243b")

LAYOUT = """
'Original','Original','Original','Original','Original',' ','Result','Result','Result','Result','Result'
'Left','Left','Left','Left','Left',' ','Right','Right','Right','Right','Right'
Rotate 90°,Rotate 90°,Rotate 90°,Mirror,Mirror,Mirror,Reset,Reset,Show 0/1,Show 0/1,Show 0/1
""".strip()


def draw_board(matrix, show_values, font, label):
    rows, columns = matrix.shape
    width, height = columns * CELL, rows * CELL
    surface = pygame.Surface((width, height))
    surface.fill(BACKGROUND)

    for (row, column), value in np.ndenumerate(matrix):
        cell = pygame.Rect(column * CELL, row * CELL, CELL, CELL)
        pygame.draw.rect(surface, COLORS[value], cell.inflate(-4, -4),
                         border_radius=5)

        if show_values:
            digit = font.render(str(value), True, TEXT_COLORS[value])
            surface.blit(digit, digit.get_rect(center=cell.center))

    # Pass Pygame's image to Tkinter in memory as RGB pixels.
    header = f"P6\n{width} {height}\n255\n".encode("ascii")
    pixels = pygame.image.tobytes(surface, "RGB")
    photo = tk.PhotoImage(master=label, data=header + pixels, format="PPM")
    label.configure(image=photo, text="")
    label.image = photo  # Keep the Tkinter image alive.


def main():
    pygame.font.init()
    font = pygame.font.Font(None, 28)
    result = DUCK.copy()
    show_values = False

    pad = buttonpad.ButtonPad(
        layout=LAYOUT,
        title="Matrix Thinking | Transform the Duck",
        cell_width=[42] * 5 + [18] + [42] * 5,
        cell_height=[30, 208, 44],
        window_bg_color=BACKGROUND,
        default_bg_color=BACKGROUND,
        default_text_color="#eaf2ff",
        border=14,
        resizable=False,
    )

    original_label = pad[0, 1].widget
    result_label = pad[6, 1].widget
    values_button = pad[8, 2]

    def redraw():
        draw_board(DUCK, show_values, font, original_label)
        draw_board(result, show_values, font, result_label)
        values_button.text = "Hide 0/1" if show_values else "Show 0/1"

    def rotate(_button, _x, _y):
        nonlocal result
        result = np.rot90(result, k=-1)
        redraw()

    def mirror(_button, _x, _y):
        nonlocal result
        result = result[:, ::-1]
        redraw()

    def reset(_button, _x, _y):
        nonlocal result
        result = DUCK.copy()
        redraw()

    def toggle_values(_button, _x, _y):
        nonlocal show_values
        show_values = not show_values
        redraw()

    pad[0, 2].on_click = rotate
    pad[3, 2].on_click = mirror
    pad[6, 2].on_click = reset
    values_button.on_click = toggle_values

    for column in (0, 3, 6, 8):
        pad[column, 2].bg_color = "#2b4b71"

    redraw()
    pad.run()


if __name__ == "__main__":
    main()
