import { getHandedness, normalizeHandResults } from "./gesture-utils.mjs";

import { classifyKana } from "./kana.mjs?v=20261208-hands";

const MEDIAPIPE_VERSION = "1.3.0";
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/+esm`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const CLASSIFIER_MODEL = "/handshape/hagrid-landmark-model.json";
const HISTORY_SIZE = 5;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

const COPY = {
  ja: {
    missing: "未検出",
    confidence: "信頼度",
    title: "手形認識",
    workspaceLabel: "ジェスチャー認識デモ",
    cameraPrompt: "カメラを開始すると、手の骨格と判定結果が表示されます。",
    startCamera: "カメラを開始",
    stopCamera: "カメラを停止",
    cameraIdle: "カメラは停止しています。",
    cameraLoading: "手検出器とHaGRID学習モデルを読み込んでいます。",
    cameraStarting: "カメラへの接続を待っています。",
    cameraRunning: "カメラで判定しています。",
    cameraUnsupported: "このブラウザーはカメラ入力に対応していません。",
    cameraDenied: "カメラを開始できませんでした。ブラウザーの権限設定を確認してください。",
    modelFailed: "認識モデルを読み込めませんでした。通信環境を確認してください。",
    currentResults: "現在の判定",
    resultAria: "両手の判定結果",
    noHands: "手を検出していません",
    left: "左手",
    right: "右手",
    unknownHand: "検出した手",
    notRecognized: "判定なし",
    supportedAlt: "HaGRIDの公開画像から学習した7種類のジェスチャー一覧",
    repositoryLink: "研究の詳細をGitHubで見る",
    gestures: {
      Closed_Fist: "閉じた拳",
      Open_Palm: "開いた手",
      Pointing_Up: "上を指す",
      Thumb_Down: "親指を下",
      Thumb_Up: "親指を上",
      Victory: "Vサイン",
      OK: "OKサイン",
      None: "判定なし",
    },
  },
  en: {
    missing: "Not detected",
    confidence: "Confidence",
    title: "Handshape recognition",
    workspaceLabel: "Gesture recognition demo",
    cameraPrompt: "Start the camera to show both hand skeletons and recognition results.",
    startCamera: "Start camera",
    stopCamera: "Stop camera",
    cameraIdle: "The camera is stopped.",
    cameraLoading: "Loading the hand detector and HaGRID-trained model.",
    cameraStarting: "Waiting for the camera.",
    cameraRunning: "Camera recognition is active.",
    cameraUnsupported: "This browser does not support camera input.",
    cameraDenied: "The camera could not start. Check your browser permission settings.",
    modelFailed: "The recognition model could not load. Check your connection.",
    currentResults: "Current results",
    resultAria: "Recognition results for both hands",
    noHands: "No hands detected",
    left: "Left hand",
    right: "Right hand",
    unknownHand: "Detected hand",
    notRecognized: "No match",
    supportedAlt: "Seven gestures learned from public HaGRID images",
    repositoryLink: "View the research details and sources on GitHub",
    gestures: {
      Closed_Fist: "Closed fist",
      Open_Palm: "Open palm",
      Pointing_Up: "Pointing up",
      Thumb_Down: "Thumb down",
      Thumb_Up: "Thumb up",
      Victory: "Victory",
      OK: "OK sign",
      None: "No match",
    },
  },
  de: {
    missing: "Nicht erkannt",
    confidence: "Konfidenz",
    title: "Handformerkennung",
    workspaceLabel: "Demo zur Gestenerkennung",
    cameraPrompt: "Starte die Kamera, um beide Handskelette und Ergebnisse anzuzeigen.",
    startCamera: "Kamera starten",
    stopCamera: "Kamera stoppen",
    cameraIdle: "Die Kamera ist ausgeschaltet.",
    cameraLoading: "Handerkennung und HaGRID-Modell werden geladen.",
    cameraStarting: "Verbindung zur Kamera wird hergestellt.",
    cameraRunning: "Die Kameraerkennung ist aktiv.",
    cameraUnsupported: "Dieser Browser unterstützt keinen Kamerazugriff.",
    cameraDenied: "Die Kamera konnte nicht gestartet werden. Prüfe die Browserberechtigungen.",
    modelFailed: "Das Erkennungsmodell konnte nicht geladen werden. Prüfe die Verbindung.",
    currentResults: "Aktuelle Erkennung",
    resultAria: "Erkennungsergebnisse für beide Hände",
    noHands: "Keine Hände erkannt",
    left: "Linke Hand",
    right: "Rechte Hand",
    unknownHand: "Erkannte Hand",
    notRecognized: "Keine Zuordnung",
    supportedAlt: "Sieben aus öffentlichen HaGRID-Bildern gelernte Gesten",
    repositoryLink: "Forschungsdetails und Quellen auf GitHub ansehen",
    gestures: {
      Closed_Fist: "Geschlossene Faust",
      Open_Palm: "Offene Hand",
      Pointing_Up: "Nach oben zeigen",
      Thumb_Down: "Daumen nach unten",
      Thumb_Up: "Daumen nach oben",
      Victory: "V-Zeichen",
      OK: "OK-Zeichen",
      None: "Keine Zuordnung",
    },
  },
};

const video = document.querySelector("#camera");
const canvas = document.querySelector("#landmark-canvas");
const context = canvas.getContext("2d");
const stage = document.querySelector("[data-camera-stage]");
const placeholder = document.querySelector("#camera-placeholder");
const cameraButton = document.querySelector("#camera-button");
const cameraStatus = document.querySelector("#camera-status");
const handResults = document.querySelector("#hand-results");

let language = ["ja", "en", "de"].includes(document.documentElement.lang) ? document.documentElement.lang : "ja";
let landmarker;
let classifier;
let runtimePromise;
let classifierPromise;
let stream;
let animationFrame;
let lastVideoTime = -1;
let lastHands = [];
const histories = new Map();

function copy() {
  return COPY[language] || COPY.ja;
}

function applyCopy() {
  const strings = copy();
  document.querySelectorAll("[data-text]").forEach((element) => {
    const value = strings[element.dataset.text];
    if (typeof value === "string") element.textContent = value;
  });
  document.querySelectorAll("[data-alt]").forEach((element) => {
    const value = strings[element.dataset.alt];
    if (typeof value === "string") element.alt = value;
  });
  document.querySelectorAll("[data-aria]").forEach((element) => {
    const value = strings[element.dataset.aria];
    if (typeof value === "string") element.setAttribute("aria-label", value);
  });
  cameraButton.textContent = stream ? strings.stopCamera : strings.startCamera;
  renderResults(lastHands);
}

async function loadClassifier() {
  if (classifier) return classifier;
  if (!classifierPromise) {
    classifierPromise = fetch(CLASSIFIER_MODEL)
      .then((response) => {
        if (!response.ok) throw new Error(`Classifier request failed: ${response.status}`);
        return response.json();
      })
      .then((model) => {
        if (model.schemaVersion !== 1 || !Array.isArray(model.samples) || !model.samples.length) throw new Error("Unsupported classifier model");
        classifier = model;
        return model;
      })
      .catch((error) => {
        classifierPromise = undefined;
        throw error;
      });
  }
  return classifierPromise;
}

async function createLandmarker(delegate) {
  const vision = await import(MEDIAPIPE_MODULE);
  const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  return vision.HandLandmarker.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: HAND_MODEL, delegate },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
  });
}

async function loadRuntime() {
  if (landmarker && classifier) return { landmarker, classifier };
  if (!runtimePromise) {
    runtimePromise = Promise.all([
      createLandmarker("GPU").catch(() => createLandmarker("CPU")),
      loadClassifier(),
    ]).then(([detector, model]) => {
      landmarker = detector;
      classifier = model;
      return { landmarker, classifier };
    }).catch((error) => {
      runtimePromise = undefined;
      throw error;
    });
  }
  return runtimePromise;
}

function setStatus(key) {
  cameraStatus.textContent = copy()[key];
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(stage.clientWidth));
  const height = Math.max(1, Math.round(stage.clientHeight));
  const targetWidth = Math.round(width * ratio);
  const targetHeight = Math.round(height * ratio);
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}

function projectPoint(point, width, height) {
  const sourceWidth = video.videoWidth || width;
  const sourceHeight = video.videoHeight || height;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const renderedWidth = sourceWidth * scale;
  const renderedHeight = sourceHeight * scale;
  const offsetX = (renderedWidth - width) / 2;
  const offsetY = (renderedHeight - height) / 2;
  return {
    x: (1 - point.x) * renderedWidth - offsetX,
    y: point.y * renderedHeight - offsetY,
  };
}

function drawResults(result) {
  const { width, height } = resizeCanvas();
  context.clearRect(0, 0, width, height);
  const landmarks = Array.isArray(result?.landmarks) ? result.landmarks : [];
  const colors = ["#aec4d4", "#e5d3af"];

  landmarks.slice(0, 2).forEach((points, index) => {
    const color = colors[index % colors.length];
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = Math.max(2, width / 320);
    context.lineCap = "round";
    CONNECTIONS.forEach(([from, to]) => {
      const first = points[from];
      const second = points[to];
      if (!first || !second) return;
      const start = projectPoint(first, width, height);
      const end = projectPoint(second, width, height);
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(end.x, end.y);
      context.stroke();
    });
    points.forEach((point) => {
      const projected = projectPoint(point, width, height);
      context.beginPath();
      context.arc(projected.x, projected.y, Math.max(2.6, width / 220), 0, Math.PI * 2);
      context.fill();
    });
  });
}

function stabilizeHands(hands) {
  const active = new Set();
  const stabilized = hands.map((hand) => {
    const key = hand.handedness === "Unknown" ? `index-${hand.index}` : hand.handedness;
    active.add(key);
    const history = histories.get(key) || [];
    history.push({ categoryName: hand.categoryName, score: hand.score });
    if (history.length > HISTORY_SIZE) history.shift();
    histories.set(key, history);
    const votes = new Map();
    history.forEach((entry) => votes.set(entry.categoryName, (votes.get(entry.categoryName) || 0) + Math.max(entry.score, 0.2)));
    const categoryName = [...votes.entries()].sort((first, second) => second[1] - first[1])[0][0];
    const matching = history.filter((entry) => entry.categoryName === categoryName);
    return { ...hand, categoryName, score: matching.reduce((sum, entry) => sum + entry.score, 0) / matching.length };
  });
  [...histories.keys()].forEach((key) => { if (!active.has(key)) histories.delete(key); });
  return stabilized;
}

const mode = document.querySelector("#practice-mode");
const resultRows = ["Left", "Right"].map(side => {
  const row = document.createElement("li");
  row.className = "hand-result";
  const label = document.createElement("span");
  const shape = document.createElement("strong");
  const confidence = document.createElement("small");
  row.append(label, shape, confidence);
  return { side, row, label, shape, confidence };
});
handResults.replaceChildren(...resultRows.map(entry => entry.row));

function renderResults(hands) {
  const strings = copy();
  for (const { side, label, shape, confidence } of resultRows) {
    const hand = hands.find(entry => entry.handedness === side);
    const name = hand?.categoryName;
    const accepted = name && name !== "None";
    const value = accepted ? `${Math.round(hand.score * 100)}%` : "—";
    label.textContent = side === "Left" ? strings.left : strings.right;
    shape.textContent = hand ? (strings.gestures[name] || name) : strings.missing;
    confidence.textContent = `${strings.confidence} ${value}`;
  }
}

mode.addEventListener("change", () => {
  const isKana = mode.value === "kana";
  document.querySelector("#kana-guide").hidden = !isKana;
  document.querySelector("#gesture-guide").hidden = isKana;
  document.querySelector("#method-label").textContent = isKana ? "指文字" : "HaGRID / k-NN";
  histories.clear();
  lastHands = [];
  renderResults(lastHands);
});

const detail = document.querySelector("#kana-detail");
document.querySelector(".syllabary").addEventListener("click", event => {
  const item = event.target.closest("a[data-kana]");
  if (!item || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  document.querySelector("#detail-kana").textContent = `指文字「${item.dataset.kana}」`;
  document.querySelector("#detail-photo").src = item.href;
  const motions = {
    "の": "人差し指で「ノ」を書きます。",
    "も": "親指と人差し指を合わせます。",
    "り": "人差し指と中指をそろえて「リ」を書きます。",
    "を": "「お」の手形を手前に引きます。",
    "ん": "人差し指で「ン」を書きます。",
  };
  document.querySelector("#detail-motion").textContent = motions[item.dataset.kana] || "";
  detail.showModal();
});

function classifyFrame(result) {
  const hands = mode.value === "gesture" ? normalizeHandResults(result, classifier)
    : result.landmarks.map((points, index) => ({
      index,
      handedness: getHandedness(result, index),
      ...(classifyKana(points, video.videoWidth / video.videoHeight) || { categoryName: "None", score: 0 }),
    }));
  // Resolve duplicate laterality predictions before adding a frame to either history.
  const labels = result.handedness ?? result.handednesses ?? [];
  hands.sort((a, b) => (labels[b.index]?.[0]?.score ?? 0) - (labels[a.index]?.[0]?.score ?? 0));
  const sides = new Set();
  const assigned = [];
  for (const hand of hands) {
    if (hand.handedness === "Unknown" || sides.has(hand.handedness)) continue;
    sides.add(hand.handedness);
    assigned.push(hand);
  }
  return stabilizeHands(assigned);
}

function recognizeFrame() {
  if (!stream || !landmarker || !classifier) return;
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const result = landmarker.detectForVideo(video, performance.now());
      lastHands = classifyFrame(result);
      renderResults(lastHands);
      drawResults(result);
    } catch (error) {
      console.error("Gesture recognition failed", error);
    }
  }
  animationFrame = requestAnimationFrame(recognizeFrame);
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    setStatus("cameraUnsupported");
    return;
  }

  cameraButton.disabled = true;
  setStatus("cameraLoading");
  try {
    await loadRuntime();
  } catch (error) {
    console.error("Gesture runtime failed to load", error);
    setStatus("modelFailed");
    cameraButton.disabled = false;
    return;
  }

  setStatus("cameraStarting");
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 960 },
      },
    });
    video.srcObject = stream;
    await video.play();
    placeholder.hidden = true;
    cameraButton.textContent = copy().stopCamera;
    cameraButton.setAttribute("aria-pressed", "true");
    setStatus("cameraRunning");
    lastVideoTime = -1;
    recognizeFrame();
  } catch (error) {
    console.error("Camera failed to start", error);
    stream = undefined;
    setStatus("cameraDenied");
  } finally {
    cameraButton.disabled = false;
  }
}

function stopCamera() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = undefined;
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  video.srcObject = null;
  placeholder.hidden = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  histories.clear();
  lastHands = [];
  renderResults(lastHands);
  cameraButton.textContent = copy().startCamera;
  cameraButton.setAttribute("aria-pressed", "false");
  setStatus("cameraIdle");
}

cameraButton.addEventListener("click", () => {
  if (stream) stopCamera();
  else startCamera();
});

window.addEventListener("resize", () => {
  if (stream) resizeCanvas();
});

document.addEventListener("portfolio:languagechange", (event) => {
  language = ["ja", "en", "de"].includes(event.detail?.language) ? event.detail.language : "ja";
  applyCopy();
});

window.addEventListener("pagehide", stopCamera);

applyCopy();
loadClassifier().catch(() => {});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("/handshape/service-worker.js").catch(() => {});
}
