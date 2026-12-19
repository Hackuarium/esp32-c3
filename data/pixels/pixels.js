import { hexToColor12, hexToRGB } from "./convert.js";

// Minimum delay between two commands, in milliseconds
const THROTTLE = 1000;

// BH of a lit background: dim enough for the events to stand out, but not so
// dim that only the red of a warm color is left when the lights are at 8
const BACKGROUND_BRIGHTNESS = 64;

// The color models (BE) of one color or of similar ones, by highest hue
const FIXED_MODEL = 0;
const BLACK_MODEL = 16;
const WHITE_MODEL = 23;
const HUE_MODELS = [
  [14, 17], // red
  [50, 2], // random orangish
  [75, 19], // yellow
  [165, 18], // green
  [200, 22], // cyan
  [260, 20], // blue
  [330, 21], // violet
  [360, 17], // red
];

/** The settings of the lights, and the way to change them. */
export class Pixels {
  /**
   * @param {object} options
   * @param {string[]} options.servers - devices, the settings are read from the first one
   * @param {string[]} options.mqttServers - when not empty, changes are published there
   * @param {string[]} options.mqttTopics
   * @param {(answer: string) => void} options.onAnswer - called after every command
   */
  constructor(options) {
    this.servers = options.servers;
    this.mqttServers = options.mqttServers;
    this.mqttTopics = options.mqttTopics;
    this.onAnswer = options.onAnswer;
    this.parameters = [];
    this.lastSent = 0;
    this.timer = undefined;
  }

  /**
   * Reads all the parameters: 8 hexadecimal digits for the time, then 4 for
   * every parameter, named A to Z, AA to AZ, BA to BZ, ...
   */
  async loadSettings() {
    const response = await fetch(this.servers[0] + "command?value=uc");
    if (!response.ok) throw new Error("HTTP " + response.status);
    const settings = (await response.text()).trim().slice(8);
    this.parameters = [];
    for (let i = 0; i < Math.floor(settings.length / 4); i++) {
      const prefix = i < 26 ? "" : String.fromCharCode(64 + Math.floor(i / 26));
      const code = prefix + String.fromCharCode(65 + (i % 26));
      const value = parseInt(settings.slice(i * 4, (i + 1) * 4), 16);
      this.parameters.push({
        code,
        value: value > 32767 ? value - 65536 : value,
      });
    }
  }

  /** @returns {number | undefined} undefined when the settings are unknown */
  getValue(code) {
    return this.parameters.find((parameter) => parameter.code === code)?.value;
  }

  /** @returns {Array<number | undefined>} */
  getValues(codes) {
    const values = [];
    for (const code of codes) values.push(this.getValue(code));
    return values;
  }

  /**
   * Sends a command, at most one per second.
   * In between only the last one is kept, so a moving slider is not a flood.
   */
  sendSlowlyCommand(command) {
    clearTimeout(this.timer);
    const delay = this.lastSent + THROTTLE - Date.now();
    this.timer = setTimeout(() => {
      this.lastSent = Date.now();
      this.sendCommand(command);
    }, Math.max(0, delay));
  }

  async sendCommand(command) {
    const answers = [];
    for (const url of this.getURLs(command)) {
      try {
        const response = await fetch(url);
        answers.push(await response.text());
      } catch {
        console.log("Can not access: " + url);
      }
    }
    this.updateParameters(command);
    this.onAnswer(answers.join("\n"));
  }

  /** Only the uppercase commands, which change a parameter, are published. */
  getURLs(command) {
    const message = encodeURIComponent(command);
    const urls = [];
    if (this.mqttServers.length > 0 && /^[A-Z]/.test(command)) {
      for (const server of this.mqttServers) {
        for (const topic of this.mqttTopics) {
          urls.push(
            `${server}?topic=${encodeURIComponent(topic)}&message=${message}`
          );
        }
      }
    } else {
      for (const server of this.servers) {
        urls.push(`${server}command?value=${message}`);
      }
    }
    return urls;
  }

  /** Applies a command such as `BB2,20,BK255,0,0` to the known parameters. */
  updateParameters(command) {
    if (!/^[A-Z]{1,2}-?\d[-A-Z0-9,]*$/.test(command)) return;
    for (const part of command.split(/,(?=[A-Z])/)) {
      const code = part.match(/^[A-Z]+/)[0];
      const values = part.slice(code.length).split(",");
      const first = this.parameters.findIndex((item) => item.code === code);
      if (first === -1) continue;
      for (let i = 0; i < values.length; i++) {
        const parameter = this.parameters[first + i];
        if (parameter) parameter.value = Number(values[i]);
      }
    }
  }

  /**
   * Gives the 8 colors of the line.
   * @param {number[]} colors - on 12 bits
   */
  setLineColors(colors) {
    this.sendSlowlyCommand(getLineCommand(colors));
  }

  /**
   * Gives the drops or the comets any color.
   * The LEDs then use that color for the background too, so a background that
   * was black stays black by turning its brightness off.
   * @param {string} hex - `#rrggbb`
   */
  setEventColor(hex) {
    const isLit =
      this.getValue("BH") > 0 &&
      (this.getValue("BE") === FIXED_MODEL ||
        this.getValue("BK") > 0 ||
        this.getValue("BL") > 0 ||
        this.getValue("BM") > 0);
    this.sendSlowlyCommand(`BE0,BK${hexToRGB(hex)}${isLit ? "" : ",BH0"}`);
  }

  /**
   * Gives the background a color, and lights it.
   * Events of a fixed color would take it too, they get the closest color model
   * instead.
   * @param {string} hex - `#rrggbb`
   */
  setBackgroundColor(hex) {
    let command = `BH${BACKGROUND_BRIGHTNESS},BK${hexToRGB(hex)}`;
    if (this.getValue("BE") === FIXED_MODEL) {
      const eventColor = this.getValues(["BK", "BL", "BM"]);
      command = `BE${getClosestModel(eventColor)},${command}`;
    }
    this.sendSlowlyCommand(command);
  }

  /**
   * Lights the background without touching its color, 0 for a black one.
   * @param {number} [brightness=64]
   */
  setBackgroundBrightness(brightness = BACKGROUND_BRIGHTNESS) {
    this.sendSlowlyCommand("BH" + brightness);
  }
}

/**
 * The command of the 8 colors of the line, stored in BP to BS and BV to BY.
 * @param {number[]} colors - on 12 bits
 */
export function getLineCommand(colors) {
  return `BP${colors.slice(0, 4)},BV${colors.slice(4, 8)}`;
}

/** The color model that looks most like a color of 3 times 8 bits. */
function getClosestModel([red, green, blue]) {
  const max = Math.max(red, green, blue);
  const range = max - Math.min(red, green, blue);
  if (max === 0) return BLACK_MODEL;
  if (range < max / 2) return WHITE_MODEL;
  let hue;
  if (max === red) hue = (60 * (green - blue)) / range;
  else if (max === green) hue = 120 + (60 * (blue - red)) / range;
  else hue = 240 + (60 * (red - green)) / range;
  if (hue < 0) hue += 360;
  return HUE_MODELS.find(([highest]) => hue <= highest)[1];
}
