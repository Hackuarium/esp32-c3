import { color12ToHex, hexToColor12, hexToRGB, rgbToHex } from "./convert.js";

/**
 * Makes the `data-command` buttons and the `data-label` controls send their
 * command.
 * @param {import("./pixels.js").Pixels} pixels
 */
export function addControls(pixels) {
  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-command]");
    if (button) pixels.sendSlowlyCommand(button.dataset.command);
  });
  document.addEventListener("input", (event) => {
    const control = event.target;
    if (!control.dataset.label || control.value === "") return;
    pixels.sendSlowlyCommand(getControlCommand(control));
  });
}

/**
 * Gives the `data-label` controls the value of their parameter.
 * @param {import("./pixels.js").Pixels} pixels
 */
export function showSettings(pixels) {
  document.body.classList.toggle("fixed-color", pixels.getValue("BE") === 0);
  for (const control of document.querySelectorAll("[data-label]")) {
    const values = pixels.getValues(control.dataset.label.split(","));
    if (values.includes(undefined)) continue;
    if (control.type !== "color") {
      control.value = values[0];
    } else if (isRGB(control)) {
      control.value = rgbToHex(values);
    } else {
      control.value = color12ToHex(values[0]);
    }
  }
}

function getControlCommand(control) {
  const codes = control.dataset.label.split(",");
  if (control.type !== "color") return codes[0] + control.value;
  // the 3 values of a color follow each other, the first code is enough
  if (isRGB(control)) return codes[0] + hexToRGB(control.value);
  const color = hexToColor12(control.value);
  return codes.join(color + ",") + color;
}

/** A color is either 3 parameters of 8 bits, or a single one of 12 bits. */
function isRGB(control) {
  return "rgb" in control.dataset;
}
