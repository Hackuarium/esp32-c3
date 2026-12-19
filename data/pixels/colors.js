import { color12ToHex, hexToColor12 } from "./convert.js";

/*
 An LED strip shows green and blue much stronger than a screen does, so a warm
 white needs far less of both than it does on a display. The button carries the
 color the LEDs receive, which therefore looks more orange here than outside.
*/
const WARM_COLORS = [
  ["Soft white", "#ffc882"],
  ["Warm white", "#ffaa50"],
  ["Candle", "#ff9329"],
  ["Gold", "#ffb400"],
  ["Amber", "#ff7800"],
  ["Copper", "#ff5a14"],
  ["Ember", "#ff3200"],
  ["Coral", "#ff5050"],
];

const BACKGROUND_COLORS = [
  ["Warm white", "#ffaa50"],
  ["Candle", "#ff9329"],
  ["Amber", "#ff7800"],
  ["Copper", "#ff5a14"],
  ["Red", "#ff0000"],
  ["Green", "#00ff00"],
  ["Blue", "#0000ff"],
  ["Yellow", "#ffff00"],
  ["Violet", "#ff00ff"],
  ["Cyan", "#00ffff"],
  ["White", "#ffffff"],
];

// The first 8 hues are the warm ones, so every other row of the grid is warm
const HUES = [
  0, 10, 20, 30, 40, 50, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330,
];
const SATURATIONS = [1, 0.75, 0.5];

// The 8 colors of the line mode, on 12 bits
const MODELS = {
  warm: [
    [0xfc8, 0xfc8, 0xfc8, 0xfc8, 0xfc8, 0xfc8, 0xfc8, 0xfc8],
    [0xfa5, 0xfa5, 0xfa5, 0xfa5, 0xfa5, 0xfa5, 0xfa5, 0xfa5],
    [0xf92, 0xf92, 0xf92, 0xf92, 0xf92, 0xf92, 0xf92, 0xf92],
    [0xf70, 0xf70, 0xf70, 0xf70, 0xf70, 0xf70, 0xf70, 0xf70],
    [0xf92, 0xf70, 0xfa5, 0xf50, 0xf92, 0xf80, 0xfb6, 0xf60],
    [0xf00, 0xf20, 0xf50, 0xf80, 0xf20, 0xf00, 0xf40, 0xf10],
    [0xf50, 0xf30, 0xf04, 0xc06, 0xf22, 0xf60, 0xf90, 0xfb3],
    [0xfb0, 0xfb0, 0xf00, 0xf00, 0xfb0, 0xfb0, 0xf00, 0xf00],
    [0xfa5, 0xfa5, 0xfa5, 0xf00, 0xfa5, 0xfa5, 0xfa5, 0xf00],
    [0xf00, 0xfa5, 0x0c0, 0xfa5, 0xf00, 0xfa5, 0x0c0, 0xfa5],
    [0xfa5, 0x000, 0xfa5, 0x000, 0xfa5, 0x000, 0xfa5, 0x000],
    [0xf70, 0x000, 0xf92, 0x000, 0xf40, 0x000, 0xfb0, 0x000],
  ],
  other: [
    [0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000],
    [0xfff, 0xfff, 0xfff, 0xfff, 0xfff, 0xfff, 0xfff, 0xfff],
    [0xf00, 0xf00, 0xf00, 0xf00, 0xf00, 0xf00, 0xf00, 0xf00],
    [0x0f0, 0x0f0, 0x0f0, 0x0f0, 0x0f0, 0x0f0, 0x0f0, 0x0f0],
    [0x00f, 0x00f, 0x00f, 0x00f, 0x00f, 0x00f, 0x00f, 0x00f],
    [0xf0f, 0xf0f, 0xf0f, 0xf0f, 0xf0f, 0xf0f, 0xf0f, 0xf0f],
    [0x0ff, 0x0ff, 0x0ff, 0x0ff, 0x0ff, 0x0ff, 0x0ff, 0x0ff],
    [0xff0, 0xff0, 0xff0, 0xff0, 0xff0, 0xff0, 0xff0, 0xff0],
    [0x00f, 0x00f, 0x00f, 0x00f, 0xf00, 0xf00, 0xf00, 0xf00],
    [0x0f0, 0x00f, 0x00f, 0x00f, 0xf00, 0xf00, 0xf00, 0x0f0],
    [0xf70, 0xf00, 0xf00, 0xfff, 0xf10, 0xf00, 0xf40, 0xf60],
    [0xf70, 0xf00, 0xf00, 0x000, 0xf10, 0xf00, 0xfd0, 0xf60],
    [0x01f, 0x08f, 0x04f, 0xfff, 0x0ef, 0xfff, 0x09f, 0x00f],
    [0x0f1, 0x0f0, 0xf00, 0x0f5, 0x0f0, 0xf00, 0xfff, 0xf00],
    [0xf00, 0xf0f, 0x20f, 0x0af, 0x0fb, 0x6f0, 0xfd0, 0xf70],
    [0xf00, 0xf0f, 0xf0f, 0x50f, 0x80f, 0x90f, 0xe0f, 0xf0c],
    [0x0f1, 0x0f0, 0xf00, 0x0f5, 0x0f0, 0x0f1, 0x01f, 0x4f0],
  ],
};

/**
 * Fills every `data-models` element of the page with its buttons.
 * @param {import("./pixels.js").Pixels} pixels
 */
export function addModels(pixels) {
  for (const element of document.querySelectorAll("[data-models]")) {
    for (const model of MODELS[element.dataset.models]) {
      const colors = [];
      for (const color of model) colors.push(color12ToHex(color));
      const button = document.createElement("button");
      button.className = "model-button";
      button.style.backgroundImage = `linear-gradient(to right, ${colors})`;
      button.onclick = () => pixels.setLineColors(model);
      element.append(button);
    }
  }
}

/**
 * Fills every `data-palette` element of the page with its buttons.
 *
 * - `line`: one color for the whole line.
 * - `event`: the color of the drops or of the comets.
 * - `background`: the color behind them.
 *
 * @param {import("./pixels.js").Pixels} pixels
 */
export function addPalettes(pixels) {
  for (const element of document.querySelectorAll("[data-palette]")) {
    switch (element.dataset.palette) {
      case "line":
        element.append(
          createMoreColors((color) =>
            pixels.setLineColors(Array(8).fill(hexToColor12(color)))
          )
        );
        break;
      case "event": {
        const setColor = (color) => pixels.setEventColor(color);
        const moreColors = createMoreColors(setColor);
        moreColors.append(createPicker(setColor));
        element.append(createNamedColors(WARM_COLORS, setColor), moreColors);
        break;
      }
      case "background":
        addBackgroundPalette(element, pixels);
        break;
    }
  }
}

function addBackgroundPalette(element, pixels) {
  const setColor = (color) => pixels.setBackgroundColor(color);
  const black = createColorButton("Black", "#000000", () =>
    pixels.setBackgroundBrightness(0)
  );
  const sameColor = document.createElement("button");
  sameColor.className = "color-button fixed-color-only";
  sameColor.textContent = "Same color, dimmed";
  sameColor.onclick = () => pixels.setBackgroundBrightness();

  // the LEDs have a single free color, for the events and for the background
  const note = document.createElement("p");
  note.className = "color-separator fixed-color-only";
  note.textContent =
    "The colors below switch the drops or comets to the closest standard color.";

  const controls = createNamedColors(BACKGROUND_COLORS, setColor);
  controls.prepend(black, sameColor, note);

  const moreColors = createMoreColors(setColor);
  moreColors.append(createPicker(setColor));
  element.append(controls, moreColors);
}

function createNamedColors(colors, onColor) {
  const controls = document.createElement("div");
  controls.className = "color-controls";
  for (const [name, color] of colors) {
    controls.append(createColorButton(name, color, () => onColor(color)));
  }
  return controls;
}

function createColorButton(name, color, onclick) {
  const button = document.createElement("button");
  button.className = "color-button";
  button.style.backgroundColor = color;
  if (["#000000", "#0000ff"].includes(color)) button.style.color = "white";
  button.textContent = name;
  button.onclick = onclick;
  return button;
}

function createMoreColors(onColor) {
  const details = document.createElement("details");
  details.className = "more-colors";
  const summary = document.createElement("summary");
  summary.textContent = "More colors";

  const grid = document.createElement("div");
  grid.className = "color-grid";
  for (const saturation of SATURATIONS) {
    for (const hue of HUES) {
      const color = hueToHex(hue, saturation);
      const button = document.createElement("button");
      button.style.backgroundColor = color;
      button.setAttribute("aria-label", color);
      button.onclick = () => onColor(color);
      grid.append(button);
    }
  }

  details.append(summary, grid);
  return details;
}

function createPicker(onColor) {
  const label = document.createElement("label");
  label.className = "any-color";
  const picker = document.createElement("input");
  picker.type = "color";
  // a picker that opens on black keeps giving black, whatever the hue
  picker.value = "#ffaa50";
  picker.oninput = () => onColor(picker.value);
  label.append(picker, "Choose any color");
  return label;
}

function hueToHex(hue, saturation) {
  let hex = "#";
  for (const offset of [5, 3, 1]) {
    const position = (offset + hue / 60) % 6;
    const level =
      1 - saturation * Math.max(0, Math.min(position, 4 - position, 1));
    hex += Math.round(level * 255)
      .toString(16)
      .padStart(2, "0");
  }
  return hex;
}
