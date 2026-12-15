import assert from "node:assert/strict";
import { once } from "node:events";
import { chromium } from "@playwright/test";
import { launch } from "chrome-launcher";
import lighthouse from "lighthouse";
import { app, close, login, save } from "./common.js";

const origin = "http://127.0.0.1:18441";
const pages = {
  "/": "dashboard",
  "/equipment": "equipment",
  "/loans": "loans",
};
const categories = ["performance", "accessibility", "best-practices"];
const vitals = [
  "largest-contentful-paint",
  "cumulative-layout-shift",
  "total-blocking-time",
];

async function audit(path, api, run, cookie) {
  const chrome = await launch({
    chromeFlags: ["--headless", "--disable-extensions", "--no-first-run"],
  });
  try {
    const browser = await chromium.connectOverCDP(
      "http://127.0.0.1:" + chrome.port,
    );
    try {
      const [name, value] = cookie.split("=");
      await browser
        .contexts()[0]
        .addCookies([{ name, value, url: origin, httpOnly: true }]);
      const { lhr } = await lighthouse(origin + path, {
        port: chrome.port,
        logLevel: "error",
        disableStorageReset: true,
        onlyCategories: categories,
      });
      if (lhr.runtimeError?.code === "NO_NAVSTART") return null;
      assert(!lhr.runtimeError, JSON.stringify(lhr.runtimeError));
      assert.equal(lhr.finalDisplayedUrl, origin + path);
      assert(
        lhr.audits["network-requests"].details.items.some(
          (item) =>
            item.url.startsWith(origin + "/api/v1/" + api) &&
            item.statusCode === 200,
        ),
      );
      const row = {
        path,
        run,
        version: lhr.lighthouseVersion,
        agent: lhr.userAgent,
      };
      for (const key of categories)
        row[key] = Math.round(lhr.categories[key].score * 100);
      for (const key of vitals) {
        row[key] = lhr.audits[key].numericValue;
        assert(Number.isFinite(row[key]));
      }
      return row;
    } finally {
      await browser.close();
    }
  } finally {
    await chrome.kill();
  }
}

const server = app.listen(18441, "127.0.0.1");
try {
  await once(server, "listening");
  const { cookie } = await login("admin");
  const results = [];
  for (const [path, api] of Object.entries(pages)) {
    for (let run = 1; run <= 3; run++) {
      let row;
      for (let attempt = 1; attempt <= 3 && !row; attempt++) {
        row = await audit(path, api, run, cookie);
        if (!row) console.log(path, run, "Lighthouse trace retry", attempt);
      }
      assert(row, "Lighthouse could not record navigation for " + path);
      results.push(row);
      console.log(path, run, row.performance);
    }
  }
  save("frontend", results);
} finally {
  server.close();
  await close();
}
