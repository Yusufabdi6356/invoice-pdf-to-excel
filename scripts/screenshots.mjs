/**
 * Drives the running app in the installed Microsoft Edge and saves screenshots to proof/.
 * Start the app first (npm run build && npm start), then:  npm run screenshots
 *
 * Also downloads the .xlsx through the UI (proof/ui-export.xlsx) and records checks
 * (console errors, horizontal overflow, visible messages) in proof/screenshots-log.txt.
 */
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const proof = join(root, "proof");
const base = process.env.BASE_URL ?? "http://localhost:3101";
const samplePdf = join(root, "public", "samples", "kestrel-cloud-hosting-KCH-2026-0311.pdf");
mkdirSync(proof, { recursive: true });

const log = [];
const note = (s) => {
  log.push(s);
  console.log(s);
};
const shot = async (page, name, opts = {}) => {
  await page.screenshot({ path: join(proof, name), ...opts });
  note(`saved proof/${name}`);
};
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

const browser = await chromium.launch({ channel: "msedge" });
try {
  // ---------- Desktop 1440x900 ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(`${m.text()} [${m.location().url}]`));
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForTimeout(1400); // let the hero entrance finish
    await shot(page, "desktop-01-landing.png");
    await shot(page, "desktop-02-landing-full.png", { fullPage: true });

    note(`desktop horizontal overflow px (landing): ${await overflow(page)}`);
    // Secondary hero link jumps to the steps section.
    await page.locator("main section").first().getByRole("link", { name: "How it works" }).click();
    await page.waitForTimeout(900);
    note(`desktop "How it works" link: #how top at ${Math.round(await page.locator("#how").evaluate((e) => e.getBoundingClientRect().top))} px, url ${new URL(page.url()).hash}`);
    await page.evaluate(() => window.scrollTo(0, 0));

    // The hero button runs the sample batch through the same code path as the tool's own button.
    await page.locator("main section").first().getByRole("button", { name: /Run \d+ sample invoices/ }).click();
    const main = page.locator("#results table").first();
    await main.waitFor();
    await page.waitForTimeout(500);
    note(`desktop summary: ${(await page.locator("#results-title + p").innerText()).replace(/\s+/g, " ")}`);
    const statuses = await main.locator("td[data-status]").allInnerTexts();
    note(`desktop statuses (flagged first): ${statuses.join(" | ")}`);
    const marked = await main.locator(".flag").allInnerTexts();
    note(`desktop flagged cells: ${marked.join(" | ")}`);
    await page.locator("#results").screenshot({ path: join(proof, "desktop-03-sample-results.png") });
    note("saved proof/desktop-03-sample-results.png");

    // Expand the resent duplicate as well and capture both detail panels.
    await page.getByRole("button", { name: "Show details for BOS-10482" }).last().click();
    await page.waitForTimeout(300);
    await page.locator("#results").screenshot({ path: join(proof, "desktop-04-row-details.png") });
    note("saved proof/desktop-04-row-details.png");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download .xlsx" }).click(),
    ]);
    note(`download suggested name: ${download.suggestedFilename()}`);
    await download.saveAs(join(proof, "ui-export.xlsx"));
    note("saved proof/ui-export.xlsx (downloaded through the Download .xlsx button)");

    // Upload in demo mode: expect the API-key message.
    await page.locator('input[type="file"]').setInputFiles(samplePdf);
    const notice = page.getByRole("status").filter({ hasText: "Live extraction needs an API key" });
    await notice.waitFor({ timeout: 15000 });
    await page.waitForTimeout(500); // let the notice finish fading in
    note(`desktop upload notice: ${(await notice.innerText()).replace(/\s+/g, " ")}`);
    await page.locator("#extract").scrollIntoViewIfNeeded();
    await page.locator("#extract").screenshot({ path: join(proof, "desktop-05-upload-demo-message.png") });
    note("saved proof/desktop-05-upload-demo-message.png");

    await shot(page, "desktop-06-full-with-results.png", { fullPage: true });
    note(`desktop horizontal overflow px: ${await overflow(page)}`);
    note(`desktop console errors: ${errors.length ? errors.join(" || ") : "none"}`);
    await ctx.close();
  }

  // ---------- Mobile 375x812 ----------
  {
    const ctx = await browser.newContext({
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(`${m.text()} [${m.location().url}]`));
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForTimeout(1400);
    await shot(page, "mobile-01-landing.png");
    note(`mobile horizontal overflow px (landing): ${await overflow(page)}`);

    await page.getByRole("button", { name: "Open menu" }).click();
    await page.locator("#mobile-menu").waitFor();
    await page.waitForTimeout(500); // let the menu finish its entrance
    await shot(page, "mobile-02-menu-open.png");
    await page.locator("#mobile-menu").getByRole("link", { name: "Upload" }).click();
    await page.waitForTimeout(800);
    note(`mobile menu closed after link: ${(await page.locator("#mobile-menu").count()) === 0}`);
    await shot(page, "mobile-03-extract-section.png");

    await page.locator("aside").getByRole("button", { name: "Try sample invoices" }).click();
    await page.locator("[data-card]").first().waitFor();
    await page.waitForTimeout(600);
    await shot(page, "mobile-04-sample-results.png");
    const cardOrder = await page.locator("[data-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-status")));
    note(`mobile card order: ${cardOrder.join(", ")}`);
    // The Larkspur card (wrong total) opens with its line items shown.
    await page.locator("[data-card]").filter({ hasText: "Larkspur" }).screenshot({ path: join(proof, "mobile-05-card-line-items.png") });
    note("saved proof/mobile-05-card-line-items.png");
    note(`mobile horizontal overflow px (results): ${await overflow(page)}`);

    await page.locator('input[type="file"]').setInputFiles(samplePdf);
    const notice = page.getByRole("status").filter({ hasText: "Live extraction needs an API key" });
    await notice.waitFor({ timeout: 15000 });
    await page.waitForTimeout(500); // let the notice finish fading in
    await notice.scrollIntoViewIfNeeded();
    await shot(page, "mobile-06-upload-demo-message.png");
    await shot(page, "mobile-07-full-with-results.png", { fullPage: true });
    note(`mobile horizontal overflow px (end): ${await overflow(page)}`);
    note(`mobile console errors: ${errors.length ? errors.join(" || ") : "none"}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  writeFileSync(join(proof, "screenshots-log.txt"), log.join("\n") + "\n");
}
