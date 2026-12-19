import { expect, test } from "@playwright/test";

import { HTTP, MQTT, MQTT_ADVANCED, openLights, published } from "./lights.js";

const TABS = [
  { name: "Line Mode", id: "LineMode", program: 11, mode: "BB2,BC2,BD11,BF3" },
  { name: "Rain Mode", id: "RainMode", program: 1, mode: "BB4,BC18,BD1,BG2" },
  {
    name: "Comet Mode",
    id: "CometMode",
    program: 3,
    mode: "BB1,BC19,BD3,BF2,BG7,BO5",
  },
];

const STANDARD_COLORS = [
  "Red",
  "Green",
  "Yellow",
  "Blue",
  "Violet",
  "Cyan",
  "White",
];

for (const { name, id, program, mode } of TABS) {
  test(`opening the page shows ${name} and sends nothing`, async ({ page }) => {
    const lights = await openLights(page, { settings: { BD: program } });
    await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.locator(".tablinks.active")).toContainText(name);
    await page.clock.runFor(60_000);
    expect(lights.sent).toStrictEqual([]);

    await lights.expectSent(
      () => page.getByRole("button", { name }).click(),
      ...published(mode)
    );
    expect(lights.errors).toStrictEqual([]);
  });

  test(`the presets of ${name} are safe for the device`, async ({ page }) => {
    const { sent, errors } = await openLights(page, {
      settings: { BD: program },
    });
    const presets = page.locator(`#${id} [data-presets] button`);
    await expect(presets.first()).toBeVisible();
    for (const preset of await presets.all()) {
      sent.length = 0;
      await preset.click();
      await page.clock.runFor(1000);
      await expect.poll(() => sent.length).toBe(2);
      expectSafe(sent[0].replace("stars: ", ""), program);
    }
    expect(errors).toStrictEqual([]);
  });
}

test("an unknown program opens no tab", async ({ page }) => {
  const { sent, errors } = await openLights(page, { settings: { BD: 25 } });
  await expect(page.locator("[data-presets] button")).toHaveCount(40);
  await expect(page.locator(".tablinks.active")).toHaveCount(0);
  expect(sent).toStrictEqual([]);
  expect(errors).toStrictEqual([]);
});

test("the page works when the settings can not be read", async ({ page }) => {
  const { sent, errors, expectSent } = await openLights(page, {
    offline: true,
  });
  await expect(page.locator(".tablinks.active")).toHaveCount(0);
  expect(sent).toStrictEqual([]);
  await expectSent(
    () => page.getByRole("button", { name: "Rain Mode" }).click(),
    ...published("BB4,BC18,BD1,BG2")
  );
  await expectSent(
    () =>
      page
        .locator("#RainMode [data-palette=event]")
        .getByRole("button", { name: "Candle", exact: true })
        .click(),
    ...published("BE0,BK255,147,41,BH0")
  );
  expect(errors).toStrictEqual([]);
});

test("one command per second at most, the last one wins", async ({ page }) => {
  const { sent } = await openLights(page);
  const rain = page.locator("#RainMode");
  await rain.getByRole("button", { name: "Red", exact: true }).first().click();
  await page.clock.runFor(10);
  await expect.poll(() => sent).toStrictEqual(published("BE17"));
  const speed = rain.getByLabel("Fading Speed");
  await speed.fill("3");
  await speed.fill("5");
  await page.clock.runFor(1000);
  await expect
    .poll(() => sent)
    .toStrictEqual([...published("BE17"), ...published("BG5")]);
});

test("colors of the drops and of their background", async ({ page }) => {
  const { errors, expectSent } = await openLights(page, {
    settings: { BD: 1, BE: 7 },
  });
  const events = page.locator("#RainMode [data-palette=event]");
  const background = page.locator("#RainMode [data-palette=background]");
  const click = (root, name) => () =>
    root.getByRole("button", { name, exact: true }).click();

  await expectSent(
    click(events, "Candle"),
    ...published("BE0,BK255,147,41,BH0")
  );
  // both now share one color, which can also be dimmed
  await expectSent(
    click(background, "Same color, dimmed"),
    ...published("BH64")
  );
  await expectSent(click(events, "Copper"), ...published("BE0,BK255,90,20"));
  await expectSent(click(background, "Black"), ...published("BH0"));
  await expectSent(click(events, "Gold"), ...published("BE0,BK255,180,0,BH0"));

  // a background of another color replaces the fixed one of the events
  await expect(
    background.getByText("the closest standard color")
  ).toBeVisible();
  await expectSent(
    click(background, "Green"),
    ...published("BE2,BH64,BK0,255,0")
  );
  await expect(background.getByText("the closest standard color")).toBeHidden();
  await expect(
    background.getByRole("button", { name: "Same color, dimmed" })
  ).toBeHidden();

  await expectSent(
    click(page.locator("#RainMode .color-controls[data-only-mqtt]"), "Rainbow"),
    ...published("BE7")
  );
  await expectSent(
    click(background, "Amber"),
    ...published("BH64,BK255,120,0")
  );
  await events.getByText("More colors").click();
  await expect(events.locator(".color-grid button")).toHaveCount(48);
  await expectSent(
    () => events.locator(".color-grid button").nth(2).click(),
    ...published("BE0,BK255,85,0")
  );
  await expectSent(
    () => events.getByLabel("Choose any color").fill("#12ab9f"),
    ...published("BE0,BK18,171,159")
  );
  expect(errors).toStrictEqual([]);
});

for (const name of STANDARD_COLORS) {
  test(`any background with standard lights, ${name}`, async ({ page }) => {
    const { expectSent } = await openLights(page, {
      settings: { BD: 3, BE: 0, BH: 64, BK: 255 },
    });
    const comet = page.locator("#CometMode");
    const background = comet.locator("[data-palette=background]");
    const note = background.getByText("the closest standard color");
    await expect(note).toBeVisible();
    await comet
      .locator(".color-controls[data-only-mqtt]")
      .getByRole("button", { name, exact: true })
      .click();
    await page.clock.runFor(1000);
    await expect(note).toBeHidden();
    await expectSent(
      () =>
        background.getByRole("button", { name: "Candle", exact: true }).click(),
      ...published("BH64,BK255,147,41")
    );
  });
}

const CLOSEST_MODELS = [
  { name: "white", color: [255, 200, 130], model: 23 },
  { name: "red", color: [255, 50, 0], model: 17 },
  { name: "orangish", color: [255, 147, 41], model: 2 },
  { name: "yellow", color: [255, 255, 0], model: 19 },
  { name: "green", color: [0, 255, 40], model: 18 },
  { name: "cyan", color: [0, 255, 255], model: 22 },
  { name: "blue", color: [30, 0, 255], model: 20 },
  { name: "violet", color: [255, 0, 255], model: 21 },
  { name: "red again", color: [255, 0, 20], model: 17 },
  { name: "black", color: [0, 0, 0], model: 16 },
];
for (const { name, color, model } of CLOSEST_MODELS) {
  test(`any background with fixed lights, ${name}`, async ({ page }) => {
    const [BK, BL, BM] = color;
    const { expectSent } = await openLights(page, {
      settings: { BD: 3, BE: 0, BH: 64, BK, BL, BM },
    });
    const background = page.locator("#CometMode [data-palette=background]");
    await background.getByText("More colors").click();
    await expectSent(
      () => background.getByLabel("Choose any color").fill("#123456"),
      ...published(`BE${model},BH64,BK18,52,86`)
    );
  });
}

test("colors of the line", async ({ page }) => {
  const { errors, expectSent } = await openLights(page, {
    settings: { BD: 11, BP: 0xf00 },
  });
  const line = page.locator("#LineMode");
  await expect(line.getByLabel("1", { exact: true })).toHaveValue("#f00000");
  await expect(line.locator("[data-models=warm] button")).toHaveCount(12);
  await expectSent(
    () => line.locator("[data-models=other] button").nth(8).click(),
    ...published("BP15,15,15,15,BV3840,3840,3840,3840")
  );
  await expect(line.getByLabel("8", { exact: true })).toHaveValue("#f00000");
  await line.getByText("More colors").click();
  await expectSent(
    () => line.locator(".color-grid button").first().click(),
    ...published("BP3840,3840,3840,3840,BV3840,3840,3840,3840")
  );
  await expectSent(
    () => line.getByLabel("Change all colors at once:").fill("#00ff88"),
    ...published("BP248,BQ248,BR248,BS248,BV248,BW248,BX248,BY248")
  );
  await expectSent(
    () => line.getByLabel("8", { exact: true }).fill("#0000ff"),
    ...published("BY15")
  );
  expect(errors).toStrictEqual([]);
});

test("the public page hides what belongs to the device", async ({ page }) => {
  await openLights(page, { search: MQTT, settings: { BD: 3 } });
  const comet = page.locator("#CometMode");
  await expect(comet.getByLabel("Fading Speed")).toBeVisible();
  await expect(comet.getByLabel("Brightness")).toBeHidden();
  await expect(comet.locator("[data-label=BE]")).toBeHidden();
  await expect(page.getByRole("button", { name: "Disco" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Advanced" })).toBeHidden();
});

test("the page of a device sends directly to it", async ({ page }) => {
  const { errors, expectSent } = await openLights(page, {
    search: HTTP,
    settings: { BD: 3, BA: 8, BE: 18, BK: 255, BO: 2 },
  });
  const comet = page.locator("#CometMode");
  const colorModel = comet.locator("[data-label=BE]");
  const background = comet.locator("[data-rgb]");
  await expect(comet.getByLabel("Brightness")).toHaveValue("8");
  await expect(colorModel).toHaveValue("18");
  await expect(comet.locator("[data-label=BO]")).toHaveValue("2");
  await expect(background).toHaveValue("#ff0000");
  await expect(comet.locator("[data-palette=background]")).toBeHidden();

  await expectSent(() => comet.getByLabel("Brightness").fill("32"), "BA32");
  await expectSent(() => colorModel.selectOption("Rainbow"), "BE7");
  await expectSent(() => background.fill("#0a0b0c"), "BK10,11,12");

  await page.getByRole("button", { name: "Disco" }).click();
  await expectSent(
    () => page.getByRole("button", { name: "Strobe Fast" }).click(),
    "BB7,20,1,0,10,9,0,1,800,255,255,255,0,1"
  );
  expect(errors).toStrictEqual([]);
});

test("advanced tab", async ({ page }) => {
  const settings = { BA: 32, BB: 2, BC: 20, BD: 3, BE: 9, BF: 4, BG: 8 };
  Object.assign(settings, { BH: 64, BK: 1, BL: 2, BM: 3, BO: 5, BP: 0xfa5 });
  Object.assign(settings, { CB: 3, CC: -30, CE: 16416, CF: -1 });
  const { errors, expectSent } = await openLights(page, {
    search: MQTT_ADVANCED,
    settings,
  });
  const click = (name) => page.getByRole("button", { name }).click();
  const result = page.locator("#result");
  await click("Advanced");

  await click("Current Settings");
  await expect(result).toHaveValue(
    "With intensities: BA32,2,20,3,9,4,8,64,BK1,2,3,BO5\n" +
      "Without intensities: BB2,20,3,9,4,8,BK1,2,3,BO5"
  );
  await click("Current Line Color");
  await expect(result).toHaveValue(
    "[0xfa5, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000, 0x000],"
  );
  await click("Schedule");
  await expect(result).toHaveValue(
    /^On during: Day and Night\nSunset offset: -30 minutes\nSunrise offset: 0 minutes\nCE: At 16h0m, intensity 32\nCF: No action\n/
  );

  await page.getByPlaceholder("Quarter of the day").fill("64");
  await page.getByPlaceholder("Intensity").fill("32");
  await page.getByPlaceholder("Intensity").press("Tab");
  await expect(page.getByPlaceholder("Result")).toHaveValue("16416");

  // a lowercase command asks the device something, it is never published
  const command = page.getByPlaceholder("Enter command...");
  await command.fill("h");
  await command.press("Enter");
  await page.clock.runFor(1000);
  await expect(result).toHaveValue("answer to h");
  await command.fill("CC-15,30");
  await expectSent(() => click("Send Command"), ...published("CC-15,30"));
  await click("Schedule");
  await expect(result).toHaveValue(
    /Sunset offset: -15 minutes\nSunrise offset: 30 minutes/
  );
  expect(errors).toStrictEqual([]);
});

test("the session ends after 5 minutes", async ({ page }) => {
  const { errors } = await openLights(page);
  await page.clock.runFor(5 * 60 * 1000);
  await expect(page.locator("body")).toHaveText(
    "Your session has expired, please reload the page a little bit later"
  );
  await page.getByRole("button").click();
  await expect(page.locator("#RainMode")).toBeVisible();
  expect(errors).toStrictEqual([]);
});

test("every tab fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openLights(page, { search: HTTP });
  for (const tab of await page.locator(".tablinks").all()) {
    await tab.click();
    const width = await page.evaluate(
      () => document.documentElement.scrollWidth
    );
    expect(width, await tab.innerText()).toBe(390);
  }
});

/** The device copies a command in a buffer of 100, and takes 20 values. */
function expectSafe(command, program) {
  expect(command).toMatch(/^B[A-Z]\d+(,(B[A-Z])?\d+)*$/);
  expect(command.length, command).toBeLessThan(90);
  const values = new Map();
  let index = 0;
  for (const part of command.split(",")) {
    const [, code, value] = part.match(/^([A-Z]*)(\d+)$/);
    index = code ? code.charCodeAt(1) : index + 1;
    values.set(String.fromCharCode(index), Number(value));
  }
  expect(values.size, command).toBeLessThanOrEqual(20);
  expect(values.get("D"), command).toBe(program);
  for (const [letter, value] of values) {
    expect(value, command).toBeLessThanOrEqual(letter >= "P" ? 4095 : 255);
  }
}
