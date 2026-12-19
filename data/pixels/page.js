import { addAdvanced } from "./advanced.js";
import { addModels, addPalettes } from "./colors.js";
import { addControls, showSettings } from "./controls.js";
import { Pixels } from "./pixels.js";
import { addPresets } from "./presets.js";

const SESSION_DURATION = 5 * 60 * 1000;

const pixels = createPixels(new URLSearchParams(location.search));
const tabs = document.querySelectorAll("[data-tab]");

fillTemplates();
addPresets(pixels);
addModels(pixels);
addPalettes(pixels);
addControls(pixels);
addAdvanced(pixels);
for (const tab of tabs) {
  tab.addEventListener("click", () => openTab(tab));
}
setTimeout(endSession, SESSION_DURATION);
await showCurrentState();

/**
 * Reads where the commands go from the address of the page.
 *
 * - `servers`: the devices, this one by default.
 * - `mqttServers` and `mqttTopics`: publish the commands there instead.
 * - `advanced=true`: show every control, even with an MQTT server.
 */
function createPixels(search) {
  const mqttServers = getList(search, "mqttServers");
  const isPublic = mqttServers.length > 0 && search.get("advanced") !== "true";
  document.body.classList.add(isPublic ? "mqtt" : "http");
  return new Pixels({
    servers: getList(search, "servers", "/"),
    mqttServers,
    mqttTopics: getList(search, "mqttTopics"),
    onAnswer: (answer) => {
      showSettings(pixels);
      document.getElementById("result").value = answer;
    },
  });
}

function getList(search, name, defaultValue) {
  const value = search.get(name) || defaultValue;
  return value ? value.split(",") : [];
}

function fillTemplates() {
  for (const element of document.querySelectorAll("[data-template]")) {
    const template = document.getElementById(element.dataset.template);
    element.append(template.content.cloneNode(true));
  }
}

function openTab(selected) {
  for (const tab of tabs) {
    tab.classList.toggle("active", tab === selected);
    document.getElementById(tab.dataset.tab).hidden = tab !== selected;
  }
}

/** Opens the tab of the running program, without sending anything. */
async function showCurrentState() {
  try {
    await pixels.loadSettings();
  } catch (error) {
    console.error("The settings can not be read", error);
    return;
  }
  showSettings(pixels);
  if (document.querySelector("[data-tab].active")) return;
  const program = "BD" + pixels.getValue("BD");
  for (const tab of tabs) {
    if (tab.dataset.command?.split(",").includes(program)) openTab(tab);
  }
}

function endSession() {
  const button = document.createElement("button");
  button.textContent =
    "Your session has expired, please reload the page a little bit later";
  button.onclick = () => location.reload();
  document.body.replaceChildren(button);
}
