import { join } from "node:path";

import { expect } from "@playwright/test";

const PAGE_DIRECTORY = join(import.meta.dirname, "../../data/pixels");
const PUBLISH =
  "servers=https://mqtt.test/star/&mqttServers=https://mqtt.test/publish.cgi&mqttTopics=stars,trees";

/** The addresses of the page: the public one, and the one of a device. */
export const MQTT = `?${PUBLISH}`;
export const MQTT_ADVANCED = `?${PUBLISH}&advanced=true`;
export const HTTP = "";

/**
 * Opens the page with imaginary lights: every request is answered here, so
 * nothing can reach the real ones.
 * @param {import("@playwright/test").Page} page
 * @param {object} [options]
 * @param {string} [options.search=MQTT]
 * @param {Record<string, number>} [options.settings={ BD: 1 }] - 0 for the others
 * @param {boolean} [options.offline=false] - the settings can not be read
 */
export async function openLights(page, options = {}) {
  const { search = MQTT, settings = { BD: 1 }, offline = false } = options;
  const sent = [];
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const headers = { "access-control-allow-origin": "*" };
    const command = url.searchParams.get("value");
    if (command === "uc") {
      if (offline) return route.fulfill({ status: 503, headers });
      return route.fulfill({ headers, body: encodeSettings(settings) });
    }
    if (url.pathname.endsWith("/command")) {
      sent.push(command);
      return route.fulfill({ headers, body: `answer to ${command}` });
    }
    if (url.pathname.endsWith("/publish.cgi")) {
      const topic = url.searchParams.get("topic");
      sent.push(`${topic}: ${url.searchParams.get("message")}`);
      return route.fulfill({ headers, body: "published" });
    }
    const name = url.pathname.replace("/pixels/", "");
    if (name.includes("/")) return route.fulfill({ status: 404 });
    return route.fulfill({ path: join(PAGE_DIRECTORY, name) });
  });
  const settingsRead = page.waitForResponse(/value=uc/);
  await page.goto(`http://lights.test/pixels/line.html${search}`);
  await settingsRead;

  return {
    sent,
    errors,
    /** Does something, lets a second pass, and checks what was sent. */
    async expectSent(action, ...expected) {
      sent.length = 0;
      await action();
      await page.clock.runFor(1000);
      await expect
        .poll(() => sent, { intervals: [20] })
        .toStrictEqual(expected);
      // the page takes the new settings into account after the last answer
      await expect(page.locator("#result")).not.toHaveValue("");
      await page.evaluate(() => {
        document.getElementById("result").value = "";
      });
    },
  };
}

/** The same message on the topics of the MQTT addresses above. */
export function published(message) {
  return [`stars: ${message}`, `trees: ${message}`];
}

/** 8 digits for the time, then 4 for each of the parameters A to CZ. */
function encodeSettings(settings) {
  let encoded = "65830000";
  for (const prefix of ["", "A", "B", "C"]) {
    for (const letter of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      const value = settings[prefix + letter] ?? 0;
      encoded += (value & 0xffff).toString(16).padStart(4, "0");
    }
  }
  return encoded;
}
