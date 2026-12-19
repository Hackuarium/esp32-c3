const LINE_COLORS = ["BP", "BQ", "BR", "BS", "BV", "BW", "BX", "BY"];
const EVENTS = ["CE", "CF", "CG", "CH", "CI", "CJ", "CK", "CL"];
const PERIODS = { 1: "Day", 2: "Night", 3: "Day and Night" };

const REPORTS = {
  settings: getSettingsReport,
  schedule: getScheduleReport,
  lineColors: getLineColorsReport,
};

/**
 * The reports, the custom command and the schedule calculator of the advanced
 * tab.
 * @param {import("./pixels.js").Pixels} pixels
 */
export function addAdvanced(pixels) {
  const result = document.getElementById("result");
  for (const button of document.querySelectorAll("[data-report]")) {
    button.onclick = () => {
      result.value =
        pixels.parameters.length > 0
          ? REPORTS[button.dataset.report](pixels)
          : "The settings of the lights could not be read";
    };
  }

  const customCommand = document.getElementById("customCommand");
  customCommand.onsubmit = (event) => {
    event.preventDefault();
    pixels.sendSlowlyCommand(customCommand.elements.command.value);
  };

  const { quarter, intensity, schedule } =
    document.getElementById("scheduleCalculator").elements;
  quarter.onchange = intensity.onchange = () => {
    schedule.value =
      (parseInt(quarter.value, 10) << 8) + parseInt(intensity.value, 10);
  };
}

/** The current mode, as commands that can be used for a preset. */
function getSettingsReport(pixels) {
  const background = pixels.getValues(["BK", "BL", "BM"]);
  const common = `,BK${background},BO${pixels.getValue("BO")}`;
  const effect = pixels.getValues(["BB", "BC", "BD", "BE", "BF", "BG"]);
  const brightness = pixels.getValue("BA");
  const backgroundBrightness = pixels.getValue("BH");
  return [
    `With intensities: BA${brightness},${effect},${backgroundBrightness}${common}`,
    `Without intensities: BB${effect}${common}`,
  ].join("\n");
}

function getScheduleReport(pixels) {
  const lines = [
    `On during: ${PERIODS[pixels.getValue("CB")] ?? "Never"}`,
    `Sunset offset: ${pixels.getValue("CC")} minutes`,
    `Sunrise offset: ${pixels.getValue("CD")} minutes`,
  ];
  for (const code of EVENTS) {
    const value = pixels.getValue(code);
    if (value < 0) {
      lines.push(`${code}: No action`);
      continue;
    }
    const minutes = (value >> 8) * 15;
    const time = `${Math.floor(minutes / 60)}h${minutes % 60}m`;
    lines.push(`${code}: At ${time}, intensity ${value & 255}`);
  }
  return lines.join("\n");
}

/** The 8 colors of the line, as a model of colors.js. */
function getLineColorsReport(pixels) {
  const colors = [];
  for (const color of pixels.getValues(LINE_COLORS)) {
    colors.push("0x" + color.toString(16).padStart(3, "0"));
  }
  return `[${colors.join(", ")}],`;
}
