import { normalizeGestureResults, sortHandResults } from "./gesture-utils.mjs";

const MEDIAPIPE_VERSION = "1.3.0";
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/+esm`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const GESTURE_MODEL = "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";
const SCORE_THRESHOLD = 0.45;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

const COPY = {
  ja: {
    titleMain: "両手ジェスチャー",
    titleSub: "認識",
    lead: "カメラに両手を映すと、左右それぞれの手形を登録なしで判定します。",
    workspaceLabel: "ジェスチャー認識デモ",
    cameraPrompt: "カメラを開始すると、両手の骨格と判定結果が表示されます。",
    startCamera: "カメラを開始",
    stopCamera: "カメラを停止",
    cameraIdle: "カメラは停止しています。",
    cameraLoading: "ジェスチャー認識モデルを読み込んでいます。",
    cameraStarting: "カメラへの接続を待っています。",
    cameraRunning: "両手をカメラに映してください。",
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
    supportedTitle: "判定できる手形",
    supportedCaption: "左右それぞれについて、最も近い標準ジェスチャーを表示します。",
    supportedAlt: "MediaPipeで判定できる7種類のジェスチャー一覧",
    modelNote: "このデモはMediaPipeの学習済み7ジェスチャーモデルを使用します。卒業研究の59クラス分類器ではなく、手話を翻訳するものではありません。",
    repositoryLink: "卒業研究のリポジトリを見る",
    gestures: {
      Closed_Fist: "閉じた拳",
      Open_Palm: "開いた手",
      Pointing_Up: "上を指す",
      Thumb_Down: "親指を下",
      Thumb_Up: "親指を上",
      Victory: "Vサイン",
      ILoveYou: "ILY",
      None: "判定なし",
    },
  },
  en: {
    titleMain: "Dual-hand gesture",
    titleSub: "recognition",
    lead: "Show both hands to the camera to recognize each hand without registering examples.",
    workspaceLabel: "Gesture recognition demo",
    cameraPrompt: "Start the camera to show both hand skeletons and recognition results.",
    startCamera: "Start camera",
    stopCamera: "Stop camera",
    cameraIdle: "The camera is stopped.",
    cameraLoading: "Loading the gesture recognition model.",
    cameraStarting: "Waiting for the camera.",
    cameraRunning: "Show both hands to the camera.",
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
    supportedTitle: "Supported gestures",
    supportedCaption: "The closest built-in gesture is shown for each hand.",
    supportedAlt: "Seven gestures supported by MediaPipe",
    modelNote: "This demo uses MediaPipe's pretrained seven-gesture model. It is not the thesis project's 59-class classifier and does not translate sign language.",
    repositoryLink: "View the thesis repository",
    gestures: {
      Closed_Fist: "Closed fist",
      Open_Palm: "Open palm",
      Pointing_Up: "Pointing up",
      Thumb_Down: "Thumb down",
      Thumb_Up: "Thumb up",
      Victory: "Victory",
      ILoveYou: "I love you",
      None: "No match",
    },
  },
  de: {
    titleMain: "Zweihändige",
    titleSub: "Gestenerkennung",
    lead: "Zeige beide Hände in die Kamera, um jede Hand ohne eigene Registrierung zu erkennen.",
    workspaceLabel: "Demo zur Gestenerkennung",
    cameraPrompt: "Starte die Kamera, um beide Handskelette und Ergebnisse anzuzeigen.",
    startCamera: "Kamera starten",
    stopCamera: "Kamera stoppen",
    cameraIdle: "Die Kamera ist ausgeschaltet.",
    cameraLoading: "Das Modell zur Gestenerkennung wird geladen.",
    cameraStarting: "Verbindung zur Kamera wird hergestellt.",
    cameraRunning: "Zeige beide Hände in die Kamera.",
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
    supportedTitle: "Unterstützte Gesten",
    supportedCaption: "Für jede Hand wird die ähnlichste Standardgeste angezeigt.",
    supportedAlt: "Sieben von MediaPipe unterstützte Gesten",
    modelNote: "Diese Demo nutzt das vortrainierte MediaPipe-Modell mit sieben Gesten. Es ist weder der 59-Klassen-Klassifikator der Abschlussarbeit noch eine Übersetzung von Gebärdensprache.",
    repositoryLink: "Repository der Abschlussarbeit ansehen",
    gestures: {
      Closed_Fist: "Geschlossene Faust",
      Open_Palm: "Offene Hand",
      Pointing_Up: "Nach oben zeigen",
      Thumb_Down: "Daumen nach unten",
      Thumb_Up: "Daumen nach oben",
      Victory: "V-Zeichen",
      ILoveYou: "Ich liebe dich",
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
let recognizer;
let recognizerPromise;
let stream;
let animationFrame;
let lastVideoTime = -1;
let lastHands = [];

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

async function createRecognizer(delegate) {
  const vision = await import(MEDIAPIPE_MODULE);
  const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  return vision.GestureRecognizer.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: GESTURE_MODEL,
      delegate,
    },
    runningMode: "VIDEO",
    numHands: 2,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
    cannedGesturesClassifierOptions: {
      maxResults: 1,
      scoreThreshold: SCORE_THRESHOLD,
    },
  });
}

async function loadRecognizer() {
  if (recognizer) return recognizer;
  if (!recognizerPromise) {
    recognizerPromise = createRecognizer("GPU")
      .catch(() => createRecognizer("CPU"))
      .then((instance) => {
        recognizer = instance;
        return instance;
      })
      .catch((error) => {
        recognizerPromise = undefined;
        throw error;
      });
  }
  return recognizerPromise;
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

function drawResults(result, hands) {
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
      context.beginPath();
      context.moveTo((1 - first.x) * width, first.y * height);
      context.lineTo((1 - second.x) * width, second.y * height);
      context.stroke();
    });

    points.forEach((point) => {
      context.beginPath();
      context.arc((1 - point.x) * width, point.y * height, Math.max(2.6, width / 180), 0, Math.PI * 2);
      context.fill();
    });

    const hand = hands.find((item) => item.index === index);
    const wrist = points[0];
    if (!hand || !wrist) return;
    const handName = hand.handedness === "Left" ? copy().left : hand.handedness === "Right" ? copy().right : copy().unknownHand;
    const gestureName = copy().gestures[hand.categoryName] || copy().notRecognized;
    const label = `${handName} · ${gestureName}`;
    const x = Math.min(Math.max((1 - wrist.x) * width, 8), width - 8);
    const y = Math.min(Math.max(wrist.y * height + 30, 24), height - 10);
    context.font = `700 ${Math.max(13, width / 45)}px "Noto Sans JP", sans-serif`;
    context.textAlign = x > width * .67 ? "right" : "left";
    const metrics = context.measureText(label);
    const padding = 7;
    const boxX = context.textAlign === "right" ? x - metrics.width - padding * 2 : x;
    context.fillStyle = "rgba(48, 36, 31, .86)";
    context.fillRect(boxX, y - 21, metrics.width + padding * 2, 28);
    context.fillStyle = "#f5efe1";
    context.fillText(label, context.textAlign === "right" ? x - padding : x + padding, y);
  });
}

function renderResults(hands) {
  handResults.replaceChildren();
  if (!hands.length) {
    const item = document.createElement("li");
    item.className = "empty-result";
    item.textContent = copy().noHands;
    handResults.append(item);
    return;
  }

  sortHandResults(hands).forEach((hand) => {
    const item = document.createElement("li");
    item.className = "hand-result";
    const side = document.createElement("span");
    side.textContent = hand.handedness === "Left" ? copy().left : hand.handedness === "Right" ? copy().right : copy().unknownHand;
    const gesture = document.createElement("strong");
    gesture.textContent = copy().gestures[hand.categoryName] || copy().notRecognized;
    item.append(side, gesture);
    if (hand.categoryName !== "None") {
      const score = document.createElement("small");
      score.textContent = `${Math.round(hand.score * 100)}%`;
      item.append(score);
    }
    handResults.append(item);
  });
}

function recognizeFrame() {
  if (!stream || !recognizer) return;
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const result = recognizer.recognizeForVideo(video, performance.now());
      lastHands = normalizeGestureResults(result, SCORE_THRESHOLD);
      renderResults(lastHands);
      drawResults(result, lastHands);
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
    await loadRecognizer();
  } catch (error) {
    console.error("Gesture model failed to load", error);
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

window.addEventListener("portfolio:languagechange", (event) => {
  language = ["ja", "en", "de"].includes(event.detail?.language) ? event.detail.language : "ja";
  applyCopy();
});

window.addEventListener("pagehide", stopCamera);

applyCopy();

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("/handshape/service-worker.js").catch(() => {});
}
