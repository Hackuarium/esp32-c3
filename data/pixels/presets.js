import { getLineCommand } from "./pixels.js";

/*
 `colors` is only the strip drawn on the button, `command` is what the LEDs get,
 and `lineColors` the 8 colors of 12 bits of the line mode.

 The background is the floor of a fading color, channel by channel: red drops on
 a green background turn orange, unless that background is very dim (BH 12). A
 warm one needs 64, or only its red is left when the lights are at their lowest.

 Keep a command under 90 characters: the device copies it in a buffer of 100.
*/
const PRESETS = {
  line: [
    {
      icon: "🎄",
      name: "Christmas Tree",
      colors: ["#0a0", "#0a0", "#f00", "#0a0", "#0a0", "#fa0", "#0a0"],
      command: "BB0,1,11",
      lineColors: [0x0a0, 0x0a0, 0xf00, 0x0a0, 0x0a0, 0x0a0, 0xfa0, 0x0a0],
    },
    {
      icon: "🍬",
      name: "Candy Cane",
      colors: ["#f00", "#fff", "#f00", "#fff", "#f00"],
      command: "BB0,1,11",
      lineColors: [0xf00, 0xf00, 0xfdb, 0xfdb, 0xf00, 0xf00, 0xfdb, 0xfdb],
    },
    {
      icon: "💡",
      name: "Fairy Lights",
      colors: ["#fa5", "#000", "#f00", "#000", "#0a0", "#000", "#fb0"],
      command: "BB0,1,11",
      lineColors: [0xfa5, 0x000, 0xf00, 0x000, 0x0a0, 0x000, 0xfb0, 0x000],
    },
    {
      icon: "🎅",
      name: "Santa",
      colors: ["#f00", "#f00", "#fff", "#f00", "#f00"],
      command: "BB1,1,11",
      lineColors: [0xf00, 0xf00, 0xf00, 0xfdb, 0xf00, 0xf00, 0xf00, 0xfdb],
    },
    {
      icon: "👑",
      name: "Three Kings",
      colors: ["#80f", "#fa0", "#c00", "#fa0"],
      command: "BB1,1,11",
      lineColors: [0x80f, 0x80f, 0xfa0, 0xfa0, 0xc00, 0xc00, 0xfa0, 0xfa0],
    },
    {
      icon: "🍷",
      name: "Mulled Wine",
      colors: ["#801", "#500", "#c10", "#801", "#f50"],
      command: "BB1,1,11",
      lineColors: [0x801, 0x500, 0xc10, 0x801, 0x500, 0xf50, 0x801, 0x400],
    },
    {
      icon: "❄️",
      name: "Frost",
      colors: ["#04f", "#def", "#08f", "#fff"],
      command: "BB1,1,11",
      lineColors: [0x04f, 0xdef, 0x08f, 0xfff, 0x04f, 0xdef, 0x08f, 0xfff],
    },
    {
      icon: "🌌",
      name: "Northern Lights",
      colors: ["#0f6", "#0c8", "#05f", "#80f"],
      command: "BB2,1,11",
      lineColors: [0x0f6, 0x0c8, 0x05f, 0x40f, 0x80f, 0x05f, 0x0c8, 0x0f4],
    },
  ],
  rain: [
    {
      icon: "🕯️",
      name: "Candlelight",
      colors: ["#6b3d11", "#ff9329", "#6b3d11"],
      command: "BB3,17,1,0,1,1,64,BK255,147,41,BO2",
    },
    {
      icon: "❄️",
      name: "Let It Snow",
      colors: ["#000", "#fff", "#000"],
      command: "BB3,17,1,23,1,1,32,BK0,0,0,BO2",
    },
    {
      icon: "🌌",
      name: "Silent Night",
      colors: ["#007", "#fff", "#007"],
      command: "BB1,17,1,23,1,0,32,BK0,0,255,BO2",
    },
    {
      icon: "🎅",
      name: "Santa",
      colors: ["#a00", "#fff", "#a00"],
      command: "BB2,17,1,23,1,0,32,BK255,0,0,BO2",
    },
    {
      icon: "🌿",
      name: "Holly",
      colors: ["#040", "#f00", "#040"],
      command: "BB3,17,1,17,1,0,12,BK0,255,0,BO2",
    },
    {
      icon: "🎁",
      name: "Gifts",
      colors: ["#6b3d11", "#f00", "#0c0", "#04f", "#6b3d11"],
      command: "BB2,17,1,9,1,0,64,BK255,147,41,BO2",
    },
    {
      icon: "🔥",
      name: "Fireplace",
      colors: ["#f20", "#fb0", "#f60"],
      command: "BB4,17,1,2,1,2,32,BK255,40,0,BO2",
    },
    {
      icon: "✨",
      name: "Gold Dust",
      colors: ["#000", "#fc0", "#000"],
      command: "BB3,17,1,0,1,1,0,BK255,200,0,BO2",
    },
    {
      icon: "🎄",
      name: "Green Christmas",
      colors: ["#080", "#f00", "#ff0", "#08f", "#080"],
      command: "BB2,17,1,7,10,1,32,BK0,128,9,BO2",
    },
    {
      icon: "☃️",
      name: "White Christmas",
      colors: ["#ccc", "#f80", "#0c0", "#08f", "#ccc"],
      command: "BB2,17,1,7,2,0,32,BK255,255,255,BO2",
    },
    {
      icon: "💫",
      name: "Blue Magic",
      colors: ["#00a", "#f06", "#00a"],
      command: "BB1,17,1,17,1,0,32,BK0,17,255,BO2",
    },
    {
      icon: "⚡",
      name: "White Flash",
      colors: ["#777", "#fff", "#777"],
      command: "BB5,20,1,0,10,6,32,BK255,255,255",
    },
    {
      icon: "☔️",
      name: "Color Rain",
      colors: ["#f00", "#ff0", "#0f0", "#0ff", "#00f", "#f0f"],
      command: "BB4,17,1,7,2,2,BK0,0,0,BO2",
    },
    {
      icon: "🎨",
      name: "Painting",
      colors: ["#f00", "#ff0", "#0c0", "#08f"],
      command: "BB3,17,1,8,2,1,BK0,0,0,BO2",
    },
  ],
  comet: [
    {
      icon: "⭐",
      name: "Star of Bethlehem",
      colors: ["#007", "#007", "#ff0"],
      command: "BB0,20,3,19,1,6,32,BK0,0,255,BO1",
    },
    {
      icon: "🌠",
      name: "Shooting Stars",
      colors: ["#000", "#f30", "#ffaa50"],
      command: "BB2,20,3,0,1,6,0,BK255,170,80,BO5",
    },
    {
      icon: "🛷",
      name: "Santa's Sleigh",
      colors: ["#a98457", "#f00", "#a98457"],
      command: "BB0,20,3,17,1,6,64,BK255,200,130,BO1",
    },
    {
      icon: "🧝",
      name: "Elves",
      colors: ["#400", "#0f0", "#400"],
      command: "BB1,19,3,18,1,6,12,BK255,0,0,BO5",
    },
    {
      icon: "❄️",
      name: "Snow Flurry",
      colors: ["#007", "#fff", "#007"],
      command: "BB1,20,3,23,1,7,32,BK0,0,255,BO5",
    },
    {
      icon: "🔥",
      name: "Chimney Sparks",
      colors: ["#000", "#f60", "#000", "#fb0"],
      command: "BB2,20,3,2,1,7,32,BK0,0,0,BO5",
    },
    {
      icon: "🎊",
      name: "Crossing Small",
      colors: ["#f00", "#ff0", "#0c0", "#08f"],
      command: "BB3,20,3,9,4,8,BK0,0,0,BO5",
    },
    {
      icon: "🌲",
      name: "Green Background",
      colors: ["#080", "#fa0", "#080"],
      command: "BB0,19,3,17,5,5,32,BK0,255,17,BO1",
    },
  ],
  disco: [
    {
      icon: "⚡",
      name: "Rain Fast",
      command: "BB6,18,1,7,4,10,32,BK127,63,0,BO1",
    },
    {
      icon: "💫",
      name: "Rain Medium",
      command: "BB5,18,1,7,3,8,32,BK127,63,0,BO1",
    },
    {
      icon: "🌧️",
      name: "Rain Slow",
      command: "BB4,18,1,7,3,3,32,BK127,63,0,BO1",
    },
    {
      icon: "🌈",
      name: "Color Line Slow",
      command: "BB7,20,11,7,10,7,BK127,63,0,BO1",
    },
    {
      icon: "↕️",
      name: "Line Up Down",
      command: "BB4,20,11,7,10,7,BK127,63,0,BO1",
    },
    {
      icon: "🎨",
      name: "Color Line Fast",
      command: "BB2,20,11,0,10,6,0,1,800,255,255,255,0,1",
    },
    {
      icon: "⚡",
      name: "Strobe Fast",
      command: "BB7,20,1,0,10,9,0,1,800,255,255,255,0,1",
    },
    {
      icon: "✨",
      name: "Strobe Medium",
      command: "BB7,19,1,0,10,8,0,1,800,255,255,255,0,1",
    },
    {
      icon: "🌟",
      name: "Strobe Slow",
      command: "BB7,16,1,0,10,6,0,1,800,255,255,255,0,1",
    },
    {
      icon: "🌈",
      name: "Rainbow",
      command: "BB7,20,11,7,10,7,BK127,63,0,BO1",
    },
  ],
};

/**
 * Fills every `data-presets` element of the page with its buttons.
 * @param {import("./pixels.js").Pixels} pixels
 */
export function addPresets(pixels) {
  for (const element of document.querySelectorAll("[data-presets]")) {
    for (const preset of PRESETS[element.dataset.presets]) {
      const command = getPresetCommand(preset);
      const button = createPresetButton(preset);
      button.onclick = () => pixels.sendSlowlyCommand(command);
      element.append(button);
    }
  }
}

function createPresetButton({ icon, name, colors }) {
  const button = document.createElement("button");
  button.className = "preset-button";
  if (colors) {
    button.classList.add("colored");
    button.style.backgroundImage = `linear-gradient(to right, ${colors})`;
  }
  const iconElement = document.createElement("span");
  iconElement.className = "icon";
  iconElement.textContent = icon;
  button.append(iconElement, " " + name);
  return button;
}

function getPresetCommand({ command, lineColors }) {
  return lineColors ? `${command},${getLineCommand(lineColors)}` : command;
}
