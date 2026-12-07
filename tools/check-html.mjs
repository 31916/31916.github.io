#!/usr/bin/env node

import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const EXCLUDED_FILES = new Set(["google97bf67731c686ec9.html"]);

async function collectHtmlFiles(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtmlFiles(target));
    else if (entry.isFile() && entry.name.endsWith(".html") && !EXCLUDED_FILES.has(entry.name)) files.push(target);
  }
  return files;
}

const siteDirectory = process.argv[2];
if (!siteDirectory) {
  console.error("Usage: check-html.mjs BUILT_SITE_DIRECTORY");
  process.exit(2);
}

const root = path.resolve(siteDirectory);
const files = await collectHtmlFiles(root);
if (!files.length) {
  console.error(`No HTML files found in ${root}`);
  process.exit(1);
}

const repository = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(repository, "node_modules", "html-validate", "bin", "html-validate.mjs");
const configuration = path.join(repository, ".htmlvalidate.json");
const result = spawnSync(process.execPath, [cli, "--config", configuration, ...files], {
  cwd: repository,
  encoding: "utf-8",
  stdio: "inherit"
});

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`HTML valid across ${files.length} documents.`);
