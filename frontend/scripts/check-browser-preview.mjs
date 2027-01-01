import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const playwright = process.env.PLAYWRIGHT_MODULE;
const { chromium } = await import(playwright ? pathToFileURL(playwright).href : "playwright");

const port = 8181;
const url = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["dist/serve-preview.mjs"], {
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Preview server failed to start")), 10000);
    server.once("error", reject);
    server.once("exit", (code) => reject(new Error("Preview server exited with " + code)));
    server.stdout.once("data", () => { clearTimeout(timeout); resolve(); });
  });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(url);
  const forecastButton = page.getByRole("button", { name: "Forecast my lifts" });
  await forecastButton.waitFor();
  await mkdir("preview-screenshots", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "preview-screenshots/01-home.png" });
  await forecastButton.click();
  await page.getByLabel("Squat PR in kilograms").fill("140");
  await page.getByLabel("Bench press PR in kilograms").fill("100");
  await page.getByLabel("Deadlift PR in kilograms").fill("180");
  await page.screenshot({ path: "preview-screenshots/02-forecast.png" });
  for (const [label, months] of [["1 mo", 1], ["6 mo", 6], ["1 year", 12]]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("button", { name: "Get prediction" }).click();
    await page.getByText("Experimental " + months + "-month estimates").waitFor();
  }
  await page.getByText("Experimental 12-month estimates").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "preview-screenshots/03-results.png" });
  await page.getByRole("button", { name: "Plan my target lifts" }).click();
  await page.getByLabel("squat target in kilograms").fill("150");
  await page.getByRole("button", { name: "Build target schedule" }).click();
  await page.getByText("Your target schedule").waitFor();
  await page.getByText("Your target schedule").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "preview-screenshots/04-goal-plan.png" });
  await page.getByRole("tab", { name: "Home", exact: true }).click();
  const savedRecords = page.getByRole("heading", { name: "Current PRs", exact: true });
  await savedRecords.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "preview-screenshots/05-saved-prs.png" });
  await page.getByRole("tab", { name: "Forecast", exact: true }).click();
  const savedSquat = page.getByLabel("Squat PR in kilograms");
  await savedSquat.locator("xpath=self::input[not(@readonly)]").waitFor();
  assert.equal(await savedSquat.inputValue(), "140");
  await page.getByRole("button", { name: "Review a training video's bar path" }).click();
  await page.getByLabel("Training video").waitFor();
  assert.deepEqual(errors, [], "Uncaught browser errors");
  console.log("Passed the browser forecast, goal planner, and video entry checks.");
} finally {
  await browser?.close();
  server.kill();
}
