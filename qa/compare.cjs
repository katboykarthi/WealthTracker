// Optional. Historical screenshots are local to the checkout that captured them.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function checkComparisons() {
  const browser = await chromium.launch({ channel: process.env.QA_BROWSER || "chrome" });
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.route(/^https?:/, route => route.abort());
    await page.goto(pathToFileURL(path.join(__dirname, "compare.html")).href);
    const count = await page.evaluate(async () => {
      const width = document.querySelector("#width");
      const screen = document.querySelector("#screen");
      const pair = document.querySelector("#compare");
      const images = [...document.querySelectorAll("figure img")];
      let checked = 0;
      for (const size of width.options) {
        width.value = size.value;
        for (const option of pair.options) {
          pair.value = option.value;
          for (const route of option.value.includes("|") ? [screen.options[0]] : screen.options) {
            screen.value = route.value;
            pair.dispatchEvent(new Event("change"));
            for (const image of images) {
              await image.decode().catch(() => { throw Error("Missing or unreadable " + image.alt); });
              if (image.naturalWidth !== Number(size.value)) throw Error("Incorrect width for " + image.alt);
            }
            checked++;
          }
        }
      }
      return checked;
    });
    assert(count > 0);
    console.log("Decoded local screenshot pairs:", count);
  } finally {
    await browser.close();
  }
}

checkComparisons().catch(error => { console.error(error); process.exitCode = 1; });
