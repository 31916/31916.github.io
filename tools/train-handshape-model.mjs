#!/usr/bin/env node

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

import { classifyFeature, fitStandardizer, normalizeLandmarks, standardizeFeature } from "../site/syukei/gesture-utils.mjs";

const REPOSITORY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = path.join(REPOSITORY, "site", "syukei", "hagrid-landmark-model.json");
const ANNOTATIONS_URL = "https://huggingface.co/datasets/schwein69/hagrid-subset/resolve/main/annotations.csv?download=true";
const DATASET_ROOT = "https://huggingface.co/datasets/schwein69/hagrid-subset/resolve/main";
const MEDIAPIPE_VERSION = "1.3.0";
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/+esm`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const TRAIN_PER_CLASS = 48;
const TEST_PER_CLASS = 18;
const LABEL_MAP = Object.freeze({
  fist: "Closed_Fist",
  palm: "Open_Palm",
  one: "Pointing_Up",
  dislike: "Thumb_Down",
  like: "Thumb_Up",
  peace: "Victory",
  ok: "OK",
  no_gesture: "None",
});

function parseCsv(source) {
  return source.trim().split(/\r?\n/).slice(1).map((line) => {
    const [imagePath, label, split] = line.split(",");
    return { imagePath, label, split };
  }).filter((row) => row.imagePath && LABEL_MAP[row.label]);
}

function stableOrder(value) {
  return createHash("sha256").update(value).digest("hex");
}

function selectRows(rows, split, amount) {
  return Object.keys(LABEL_MAP).flatMap((label) => rows
    .filter((row) => row.split === split && row.label === label)
    .sort((first, second) => stableOrder(first.imagePath).localeCompare(stableOrder(second.imagePath)))
    .slice(0, amount));
}

async function download(url, destination) {
  if ((await stat(destination).catch(() => null))?.isFile()) return;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url);
    if (response.ok) {
      await writeFile(destination, Buffer.from(await response.arrayBuffer()));
      return;
    }
    if (attempt === 2) throw new Error(`Download failed (${response.status}): ${url}`);
  }
}

async function mapConcurrent(items, concurrency, worker) {
  const output = Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      output[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, run));
  return output;
}

function startServer(root) {
  const server = createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
    if (pathname === "/") {
      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<!doctype html><title>Hand landmark extraction</title>");
      return;
    }
    const target = path.resolve(root, `.${pathname}`);
    if (!target.startsWith(`${root}${path.sep}`) || !(await stat(target).catch(() => null))?.isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "Cache-Control": "no-store", "Content-Type": "image/jpeg" });
    createReadStream(target).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function extractLandmarks(items, root) {
  const { server, origin } = await startServer(root);
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  try {
    const page = await browser.newPage();
    await page.goto(origin);
    return await page.evaluate(async ({ input, moduleUrl, wasmUrl, modelUrl }) => {
      const vision = await import(moduleUrl);
      const fileset = await vision.FilesetResolver.forVisionTasks(wasmUrl);
      async function create(delegate) {
        return vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: modelUrl, delegate },
          runningMode: "IMAGE",
          numHands: 1,
          minHandDetectionConfidence: 0.35,
          minHandPresenceConfidence: 0.35,
        });
      }
      const landmarker = await create("GPU").catch(() => create("CPU"));
      const extracted = [];
      for (const item of input) {
        try {
          const response = await fetch(item.localUrl);
          const bitmap = await createImageBitmap(await response.blob());
          const result = landmarker.detect(bitmap);
          bitmap.close();
          const handednesses = result.handedness || result.handednesses || [];
          extracted.push({
            ...item,
            landmarks: result.landmarks?.[0] || null,
            handedness: handednesses[0]?.[0]?.categoryName || "Unknown",
          });
        } catch (error) {
          extracted.push({ ...item, landmarks: null, error: String(error) });
        }
      }
      landmarker.close?.();
      return extracted;
    }, { input: items, moduleUrl: MEDIAPIPE_MODULE, wasmUrl: MEDIAPIPE_WASM, modelUrl: HAND_MODEL });
  } finally {
    await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
}

function rounded(values, precision = 6) {
  return values.map((value) => Number(value.toFixed(precision)));
}

async function main() {
  const workRoot = path.join(process.env.TMPDIR || "/tmp", "31916-hagrid-training");
  const imageRoot = path.join(workRoot, "images");
  await mkdir(imageRoot, { recursive: true });
  const annotationResponse = await fetch(ANNOTATIONS_URL);
  if (!annotationResponse.ok) throw new Error(`Unable to fetch annotations: ${annotationResponse.status}`);
  const rows = parseCsv(await annotationResponse.text());
  const selected = [
    ...selectRows(rows, "train", TRAIN_PER_CLASS).map((row) => ({ ...row, role: "train" })),
    ...selectRows(rows, "test", TEST_PER_CLASS).map((row) => ({ ...row, role: "test" })),
  ];
  process.stdout.write(`Downloading ${selected.length} HaGRID samples\n`);
  const localItems = await mapConcurrent(selected, 12, async (row) => {
    const filename = `${stableOrder(row.imagePath).slice(0, 16)}-${row.label}.jpg`;
    await download(`${DATASET_ROOT}/${row.imagePath}?download=true`, path.join(imageRoot, filename));
    return { label: row.label, role: row.role, sourcePath: row.imagePath, localUrl: `/images/${filename}` };
  });
  process.stdout.write("Extracting MediaPipe hand landmarks\n");
  const extracted = await extractLandmarks(localItems, workRoot);
  const prepared = extracted.map((item) => ({ ...item, feature: normalizeLandmarks(item.landmarks, item.handedness) })).filter((item) => item.feature);
  const training = prepared.filter((item) => item.role === "train");
  const testing = prepared.filter((item) => item.role === "test");
  const standardizer = fitStandardizer(training.map((item) => item.feature));
  const model = {
    schemaVersion: 1,
    kind: "knn-mediapipe-hand-landmarks",
    createdAt: new Date().toISOString(),
    source: {
      name: "HaGRID Gesture Recognition Subset",
      upstream: "HaGRID",
      repository: "https://github.com/hukenovs/hagrid",
      mirror: "https://huggingface.co/datasets/schwein69/hagrid-subset",
      license: "HaGRID variant of CC BY-SA 4.0",
      imagePixelsRedistributed: false,
    },
    featureExtractor: {
      name: "MediaPipe Hand Landmarker",
      version: MEDIAPIPE_VERSION,
      dimensions: 63,
    },
    labelMap: LABEL_MAP,
    k: 7,
    minConfidence: 0.42,
    standardizer: {
      means: rounded(standardizer.means),
      scales: rounded(standardizer.scales),
    },
    samples: training.map((item) => ({ label: item.label, values: rounded(standardizeFeature(item.feature, standardizer)) })),
  };
  const predictions = testing.map((item) => ({ expected: item.label, actual: classifyFeature(item.feature, model).label }));
  const correct = predictions.filter((item) => item.expected === item.actual).length;
  const requestedByRole = {
    train: localItems.filter((item) => item.role === "train").length,
    test: localItems.filter((item) => item.role === "test").length,
  };
  model.training = {
    requestedImages: requestedByRole.train,
    detectedHands: training.length,
    samplesByClass: Object.fromEntries(Object.keys(LABEL_MAP).map((label) => [label, training.filter((item) => item.label === label).length])),
  };
  model.validation = {
    requestedImages: requestedByRole.test,
    detectedHands: testing.length,
    correct,
    accuracy: testing.length ? Number((correct / testing.length).toFixed(4)) : 0,
    samplesByClass: Object.fromEntries(Object.keys(LABEL_MAP).map((label) => [label, testing.filter((item) => item.label === label).length])),
  };
  await writeFile(OUTPUT, `${JSON.stringify(model)}\n`);
  process.stdout.write(`${JSON.stringify({ output: OUTPUT, training: model.training, validation: model.validation }, null, 2)}\n`);
  if (process.argv.includes("--clean")) await rm(workRoot, { recursive: true, force: true });
}

await main();
