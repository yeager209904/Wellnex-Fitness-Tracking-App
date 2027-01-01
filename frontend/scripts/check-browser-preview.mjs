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
  for (const label of ["1 mo", "6 mo", "1 year"]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("button", { name: "Get prediction" }).click();
    await page.getByRole("heading", { name: "Forecast results", exact: true }).waitFor();
  }
  await page.getByRole("heading", { name: "Forecast results", exact: true }).scrollIntoViewIfNeeded();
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
  const picker = page.getByLabel("Training video");
  await picker.waitFor();
  const clip = await page.evaluate(async () => {
    const sample = document.createElement("canvas");
    sample.width = 320;
    sample.height = 180;
    const context = sample.getContext("2d");
    const draw = (frame) => {
      context.fillStyle = "#757575";
      context.fillRect(0, 0, sample.width, sample.height);
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const shade = ((dx + 9) * 37 + (dy + 7) * 71 + dx * dy * 19) % 255;
          context.fillStyle = "rgb(" + shade + "," + shade + "," + shade + ")";
          context.fillRect(100 + frame + dx, 110 - frame + dy, 1, 1);
        }
      }
    };
    const stream = sample.captureStream(15);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp8" });
    const parts = [];
    const done = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.ondataavailable = (event) => parts.push(event.data);
    draw(0);
    recorder.start();
    for (let frame = 0; frame < 23; frame++) {
      draw(frame);
      await new Promise((resolve) => setTimeout(resolve, 67));
    }
    recorder.stop();
    await done;
    stream.getTracks().forEach((track) => track.stop());
    return Array.from(new Uint8Array(await new Blob(parts).arrayBuffer()));
  });
  await picker.setInputFiles({ name: "synthetic-lift.webm", mimeType: "video/webm", buffer: Buffer.from(clip) });
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  const frame = page.getByLabel("Select the bar center in the analysis frame");
  const box = await frame.boundingBox();
  assert.ok(box, "The video analysis canvas is visible");
  await frame.click({ position: { x: box.width * 100 / 320, y: box.height * 110 / 180 } });
  await page.getByRole("button", { name: "Track next 20 seconds" }).click();
  await page.getByText(/Tracked (?:[2-9]|[1-9][0-9]+) frames/).waitFor();
  await page.screenshot({ path: "preview-screenshots/06-bar-review.png" });
  assert.deepEqual(errors, [], "Uncaught browser errors");
  console.log("Passed browser forecasting, saved records, goal planning, and tracking a test clip.");
} finally {
  await browser?.close();
  server.kill();
}
