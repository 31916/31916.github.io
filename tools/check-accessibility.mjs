#!/usr/bin/env node

import { createReadStream, promises as fs } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";
import { AxeBuilder } from "@axe-core/playwright";
import { chromium } from "playwright";

const ROUTES = [
  "/",
  "/about/",
  "/resume/",
  "/projects/",
  "/posts/",
  "/posts/discord-role-bot/",
  "/posts/toeic-600-to-800/",
  "/hobbies/",
  "/syukei/",
  "/google-forms-profile/",
  "/IMELayoutRouter/",
  "/IMELayoutRouter/en.html",
  "/IdeaDesigns/",
  "/IdeaDesigns/ja.html",
  "/NumberCursors/",
  "/NumberCursors/en.html",
  "/space/"
];

const CONTENT_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".gif", "image/gif"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".mjs", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webmanifest", "application/manifest+json; charset=utf-8"],
  [".webp", "image/webp"],
  [".woff2", "font/woff2"]
]);

function createStaticServer(root) {
  return createServer(async (request, response) => {
    try {
      const requestPath = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
      let target = path.resolve(root, `.${requestPath}`);
      if (!target.startsWith(`${root}${path.sep}`) && target !== root) {
        response.writeHead(403).end("Forbidden");
        return;
      }
      let stats = await fs.stat(target).catch(() => null);
      if (stats?.isDirectory()) {
        target = path.join(target, "index.html");
        stats = await fs.stat(target).catch(() => null);
      }
      if (!stats?.isFile()) {
        response.writeHead(404).end("Not found");
        return;
      }
      response.writeHead(200, {
        "Cache-Control": "no-store",
        "Content-Type": CONTENT_TYPES.get(path.extname(target).toLowerCase()) || "application/octet-stream"
      });
      if (request.method === "HEAD") {
        response.end();
        return;
      }
      createReadStream(target).pipe(response);
    } catch (error) {
      response.writeHead(500).end("Server error");
      console.error(error);
    }
  });
}

function formatViolation(route, violation) {
  const lines = [
    `${route}: ${violation.id} (${violation.impact || "unknown"}) ${violation.help}`,
    `  ${violation.helpUrl}`
  ];
  for (const node of violation.nodes) {
    lines.push(`  ${node.target.join(" ")}: ${node.failureSummary || "Failed axe rule"}`);
  }
  return lines.join("\n");
}

async function main() {
  const directory = process.argv[2];
  if (!directory) {
    throw new Error("Usage: check-accessibility.mjs BUILT_SITE_DIRECTORY");
  }
  const root = path.resolve(directory);
  const rootStats = await fs.stat(root).catch(() => null);
  if (!rootStats?.isDirectory()) {
    throw new Error(`Built site directory does not exist: ${root}`);
  }

  const server = createStaticServer(root);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const context = await browser.newContext({
    reducedMotion: "reduce",
    serviceWorkers: "block",
    viewport: { width: 1440, height: 1000 }
  });
  const violations = [];

  try {
    for (const route of ROUTES) {
      const page = await context.newPage();
      const response = await page.goto(`${origin}${route}`, { waitUntil: "domcontentloaded" });
      if (!response?.ok()) {
        throw new Error(`${route} returned HTTP ${response?.status() || "unknown"}`);
      }
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(200);
      const audit = new AxeBuilder({ page });
      // Keep testing the iframe containers; Google's viewer DOM is maintained externally.
      audit.exclude({ fromFrames: ['iframe.toeic-document-preview[src^="https://drive.google.com/file/d/"]', "body"] });
      audit.exclude({ fromFrames: ['iframe.toeic-document-preview[src^="https://docs.google.com/spreadsheets/d/"]', "body"] });
      const results = await audit.analyze();
      for (const violation of results.violations) {
        violations.push(formatViolation(route, violation));
      }
      await page.close();
    }
  } finally {
    await context.close();
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }

  if (violations.length) {
    console.error(`axe found ${violations.length} accessibility violations:\n`);
    console.error(violations.join("\n\n"));
    process.exitCode = 1;
    return;
  }
  console.log(`axe found no violations across ${ROUTES.length} public routes.`);
}

await main();
