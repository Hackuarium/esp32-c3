/** `#ff9329` to `[255, 147, 41]` */
export function hexToRGB(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** `#ff9329` to `0xf92` */
export function hexToColor12(hex) {
  const [red, green, blue] = hexToRGB(hex);
  return ((red >> 4) << 8) + ((green >> 4) << 4) + (blue >> 4);
}

/** `[255, 147, 41]` to `#ff9329` */
export function rgbToHex(rgb) {
  let hex = "#";
  for (const value of rgb) hex += value.toString(16).padStart(2, "0");
  return hex;
}

/** `0xf92` to `#f09020` */
export function color12ToHex(color) {
  return rgbToHex([(color >> 4) & 0xf0, color & 0xf0, (color << 4) & 0xf0]);
}
