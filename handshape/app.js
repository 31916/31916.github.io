import {
  averageFeatures,
  calculateJointAngles,
  classifyHandshape,
  validateCalibration,
} from "./handshape-core.mjs";

const STORAGE_KEY = "31916-handshape-calibration-v1";
const MEDIAPIPE_VERSION = "1.3.0";
const MEDIAPIPE_MODULE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/+esm`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const CAPTURE_SIZE = 12;
const FEATURE_HISTORY_SIZE = 5;

const CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

const HANDSHAPE_LABELS = [
  "01 ア型", "02 イ型", "03 ウ型", "04 エ型", "05 オ型", "06 カ型", "07 キ型", "08 ク型",
  "10 コ型", "11 サ型", "12 シ型", "13 ス型", "14 セ型", "15 ソ型", "16 タ型", "19 テ型",
  "20 ト型", "21 ナ型", "22 ニ型", "23 ヌ型", "24 ネ型", "25 ハ型", "26 ヒ型", "27 フ型",
  "29 ホ型", "30 マ型", "31 ミ型", "32 ム型", "33 メ型", "34 モ型", "35 ヤ型", "36 ユ型",
  "37 ヨ型", "38 ラ型", "39 ル型", "40 レ型", "41 ロ型", "42 ワ型", "43 人差指後", "44 人差指下",
  "45 一型", "46 ニ上型", "47 ニ下型", "48 握り拳縦", "49 握り拳小", "50 握り拳親",
  "51 握り拳甲", "52 握り拳平", "53 熊手型", "54 すぼめ型", "55 手刀", "56 祈る型",
  "57 屋根型", "58 テ↑型", "59 テ↓型", "60 C型", "61 Q型", "62 キーボード", "63 薬指",
];

const COPY = {
  ja: {
    eyebrow: "Browser experiment", title: "手形認識ブラウザ実験",
    lead: "カメラから手の21点を検出し、20個の関節角度で、あなたが登録した手形を分類します。",
    scope: "公開リポジトリには研究時の学習済みモデルと撮影データが含まれないため、このデモは研究時の59クラス分類器ではありません。登録した例だけを端末内で比較する個人用実験です。",
    liveExperiment: "Live experiment", tryIt: "手を登録して試す", localProcessing: "映像はこの端末内で処理",
    cameraPrompt: "カメラを開始すると、手の骨格がここに表示されます。", holdPose: "手形を動かさずに保持してください",
    startCamera: "カメラを開始", stopCamera: "カメラを停止", cameraIdle: "カメラは停止しています。",
    cameraLoading: "手検出モデルを読み込んでいます。", cameraStarting: "カメラへの接続を待っています。",
    cameraRunning: "手を画面の中央に映してください。", cameraUnsupported: "このブラウザーはカメラ入力に対応していません。",
    cameraDenied: "カメラを開始できませんでした。ブラウザーの権限設定を確認してください。",
    modelFailed: "手検出モデルを読み込めませんでした。通信環境を確認してください。",
    liveMetrics: "手の検出情報", landmarks: "ランドマーク", angles: "関節角度", hand: "検出した手",
    right: "右手", left: "左手", recognition: "現在の判定", notReady: "未準備", noHand: "手を検出していません",
    registerTwo: "2種類を登録してください", unknown: "未判定", similarity: "類似度",
    similarityNote: "類似度は登録例との近さであり、統計的な確率ではありません。", ranking: "判定候補",
    registerHeading: "手形を登録", registerHelp: "名称を選び、同じ手形を約2秒間保持して12標本を登録します。最低2種類を登録すると判定を始めます。",
    labelName: "手形の名称", labelPlaceholder: "例：ア型", captureSamples: "この手形を12標本登録", captureProgress: "登録の進行状況",
    captureNeedsCamera: "先にカメラを開始し、手を映してください。", captureNeedsLabel: "手形の名称を入力してください。",
    captureStarted: "手形を動かさずに保持してください。", captureComplete: "「{label}」を12標本登録しました。",
    registeredHeading: "登録済み", registeredEmpty: "まだ手形が登録されていません。", samples: "{count}標本", remove: "削除",
    exportData: "設定を書き出す", importData: "設定を読み込む", clearData: "すべて消去",
    importSuccess: "設定を読み込みました。", importFailure: "対応していない設定ファイルです。", clearConfirm: "登録した手形をすべて消去しますか？",
    researchEyebrow: "Research context", researchHeading: "卒業研究との関係",
    researchBody: "卒業研究では、10名から収集した約6,000標本を用い、59種類の静止手形を被験者単位の5分割交差検証で評価しました。このブラウザ実験は同じ20関節角度を使いますが、分類方法とデータは異なります。",
    readResearch: "研究コードと評価結果を見る", sideDistinguished: "左右を区別", sideIgnored: "左右を同一視",
    reportedResultsLabel: "評価結果の注記", reportedResults: "卒業論文・最終発表で報告された値。現在のWebデモの精度ではありません。",
    privacyHeading: "処理とプライバシー",
    privacyBody: "カメラ映像と登録した20角度特徴は31916.chへ送信しません。特徴はブラウザーのローカルストレージに保存します。MediaPipeの実行ファイルと手検出モデルは、初回利用時にjsDelivrとGoogleから取得します。",
    mediapipePrivacy: "MediaPipeのプライバシー情報", storageUnavailable: "このブラウザーでは登録内容を永続保存できません。現在のタブでは引き続き利用できます。",
  },
  en: {
    eyebrow: "Browser experiment", title: "Handshape recognition experiment",
    lead: "Detect 21 hand landmarks from your camera and classify examples you register using 20 joint angles.",
    scope: "The published research repository does not include the original trained model or recordings. This is not the 59-class research classifier; it is a personal, on-device experiment that compares only the examples you register.",
    liveExperiment: "Live experiment", tryIt: "Register and try a handshape", localProcessing: "Video is processed on this device",
    cameraPrompt: "Start the camera to display the detected hand skeleton here.", holdPose: "Hold the handshape still",
    startCamera: "Start camera", stopCamera: "Stop camera", cameraIdle: "The camera is stopped.",
    cameraLoading: "Loading the hand detection model.", cameraStarting: "Waiting for the camera.",
    cameraRunning: "Place one hand in the centre of the frame.", cameraUnsupported: "This browser does not support camera input.",
    cameraDenied: "The camera could not start. Check the browser permission settings.", modelFailed: "The hand detection model could not load. Check your connection.",
    liveMetrics: "Live hand metrics", landmarks: "Landmarks", angles: "Joint angles", hand: "Detected hand",
    right: "Right", left: "Left", recognition: "Current result", notReady: "Not ready", noHand: "No hand detected",
    registerTwo: "Register two handshapes", unknown: "Unknown", similarity: "Similarity",
    similarityNote: "Similarity measures closeness to your examples; it is not a statistical probability.", ranking: "Classification candidates",
    registerHeading: "Register a handshape", registerHelp: "Choose a name, then hold the same handshape for about two seconds while 12 samples are saved. Recognition starts after two handshapes are registered.",
    labelName: "Handshape name", labelPlaceholder: "For example: A handshape", captureSamples: "Register 12 samples", captureProgress: "Registration progress",
    captureNeedsCamera: "Start the camera and show one hand first.", captureNeedsLabel: "Enter a handshape name.",
    captureStarted: "Hold the handshape still.", captureComplete: "Saved 12 samples for “{label}”.",
    registeredHeading: "Registered", registeredEmpty: "No handshapes registered yet.", samples: "{count} samples", remove: "Remove",
    exportData: "Export settings", importData: "Import settings", clearData: "Clear all",
    importSuccess: "Settings imported.", importFailure: "This settings file is not supported.", clearConfirm: "Remove all registered handshapes?",
    researchEyebrow: "Research context", researchHeading: "Relationship to the thesis project",
    researchBody: "The thesis project evaluated 59 static handshapes using about 6,000 samples from ten people and subject-grouped five-fold cross-validation. This browser experiment uses the same 20 joint angles but different data and classification.",
    readResearch: "View the research code and evaluation", sideDistinguished: "Hands distinguished", sideIgnored: "Hands combined",
    reportedResultsLabel: "Evaluation note", reportedResults: "Values reported in the thesis and final presentation, not the accuracy of this web demo.",
    privacyHeading: "Processing and privacy",
    privacyBody: "Camera frames and the 20-angle features you register are not sent to 31916.ch. Features are saved in browser local storage. The MediaPipe runtime and hand detection model are downloaded from jsDelivr and Google on first use.",
    mediapipePrivacy: "MediaPipe privacy information", storageUnavailable: "This browser cannot save the registration permanently. It remains available in the current tab.",
  },
  de: {
    eyebrow: "Browserexperiment", title: "Experiment zur Handformerkennung",
    lead: "Die Kamera erfasst 21 Handpunkte und klassifiziert deine Beispiele anhand von 20 Gelenkwinkeln.",
    scope: "Das veröffentlichte Forschungsrepository enthält weder das trainierte Originalmodell noch die Aufnahmen. Dies ist nicht der Forschungs-Klassifikator mit 59 Klassen, sondern ein persönliches Experiment, das nur deine lokal registrierten Beispiele vergleicht.",
    liveExperiment: "Live-Experiment", tryIt: "Handformen registrieren und testen", localProcessing: "Videoverarbeitung auf diesem Gerät",
    cameraPrompt: "Starte die Kamera, um das erkannte Handskelett anzuzeigen.", holdPose: "Handform ruhig halten",
    startCamera: "Kamera starten", stopCamera: "Kamera stoppen", cameraIdle: "Die Kamera ist angehalten.",
    cameraLoading: "Das Handerkennungsmodell wird geladen.", cameraStarting: "Verbindung zur Kamera wird hergestellt.",
    cameraRunning: "Halte eine Hand in die Mitte des Bildes.", cameraUnsupported: "Dieser Browser unterstützt keinen Kamerazugriff.",
    cameraDenied: "Die Kamera konnte nicht gestartet werden. Prüfe die Browserberechtigungen.", modelFailed: "Das Handerkennungsmodell konnte nicht geladen werden. Prüfe die Verbindung.",
    liveMetrics: "Live-Handdaten", landmarks: "Landmarken", angles: "Gelenkwinkel", hand: "Erkannte Hand",
    right: "Rechts", left: "Links", recognition: "Aktuelles Ergebnis", notReady: "Nicht bereit", noHand: "Keine Hand erkannt",
    registerTwo: "Zwei Handformen registrieren", unknown: "Unbekannt", similarity: "Ähnlichkeit",
    similarityNote: "Die Ähnlichkeit misst die Nähe zu deinen Beispielen und ist keine statistische Wahrscheinlichkeit.", ranking: "Klassifikationskandidaten",
    registerHeading: "Handform registrieren", registerHelp: "Wähle einen Namen und halte dieselbe Handform etwa zwei Sekunden lang, während 12 Beispiele gespeichert werden. Die Erkennung beginnt nach zwei Handformen.",
    labelName: "Name der Handform", labelPlaceholder: "Zum Beispiel: A-Handform", captureSamples: "12 Beispiele registrieren", captureProgress: "Fortschritt der Registrierung",
    captureNeedsCamera: "Starte zuerst die Kamera und zeige eine Hand.", captureNeedsLabel: "Gib einen Namen für die Handform ein.",
    captureStarted: "Halte die Handform ruhig.", captureComplete: "12 Beispiele für „{label}“ gespeichert.",
    registeredHeading: "Registriert", registeredEmpty: "Noch keine Handformen registriert.", samples: "{count} Beispiele", remove: "Entfernen",
    exportData: "Einstellungen exportieren", importData: "Einstellungen importieren", clearData: "Alle löschen",
    importSuccess: "Einstellungen importiert.", importFailure: "Diese Einstellungsdatei wird nicht unterstützt.", clearConfirm: "Alle registrierten Handformen löschen?",
    researchEyebrow: "Forschungskontext", researchHeading: "Bezug zur Abschlussarbeit",
    researchBody: "In der Abschlussarbeit wurden 59 statische Handformen mit rund 6.000 Beispielen von zehn Personen und einer personenweisen fünffachen Kreuzvalidierung untersucht. Dieses Browserexperiment nutzt dieselben 20 Gelenkwinkel, aber andere Daten und eine andere Klassifikation.",
    readResearch: "Forschungscode und Auswertung ansehen", sideDistinguished: "Hände unterschieden", sideIgnored: "Hände zusammengefasst",
    reportedResultsLabel: "Hinweis zur Auswertung", reportedResults: "Werte aus Abschlussarbeit und Abschlusspräsentation, nicht die Genauigkeit dieser Webdemo.",
    privacyHeading: "Verarbeitung und Datenschutz",
    privacyBody: "Kamerabilder und registrierte 20-Winkel-Merkmale werden nicht an 31916.ch gesendet. Merkmale werden lokal im Browser gespeichert. MediaPipe-Laufzeit und Handerkennungsmodell werden bei der ersten Nutzung von jsDelivr und Google geladen.",
    mediapipePrivacy: "Datenschutzinformationen zu MediaPipe", storageUnavailable: "Dieser Browser kann die Registrierung nicht dauerhaft speichern. Im aktuellen Tab bleibt sie verfügbar.",
  },
};

const elements = Object.fromEntries([
  "camera", "landmark-canvas", "camera-placeholder", "camera-button", "camera-status", "capture-button",
  "capture-overlay", "capture-count", "capture-progress", "label-input", "handshape-labels", "landmark-count",
  "angle-count", "handedness", "recognition-result", "similarity-value", "ranking", "registered-list",
  "registered-empty", "registered-count", "export-button", "import-button", "import-file", "clear-button",
].map((id) => [id.replaceAll("-", "_"), document.getElementById(id)]));

let language = ["ja", "en", "de"].includes(document.documentElement.lang) ? document.documentElement.lang : "ja";
let handLandmarker = null;
let stream = null;
let running = false;
let animationFrame = 0;
let lastVideoTime = -1;
let currentFeature = null;
let featureHistory = [];
let samples = loadSamples();
let capture = null;
let lastRenderAt = 0;

function text(key, values = {}) {
  let value = COPY[language]?.[key] ?? COPY.ja[key] ?? key;
  for (const [name, replacement] of Object.entries(values)) value = value.replace(`{${name}}`, replacement);
  return value;
}

function applyLanguage(next) {
  language = COPY[next] ? next : "ja";
  document.querySelectorAll("[data-text]").forEach((element) => {
    element.textContent = text(element.dataset.text);
  });
  document.querySelectorAll("[data-placeholder]").forEach((element) => {
    element.setAttribute("placeholder", text(element.dataset.placeholder));
  });
  document.querySelectorAll("[data-aria]").forEach((element) => {
    element.setAttribute("aria-label", text(element.dataset.aria));
  });
  elements.camera_button.textContent = text(running ? "stopCamera" : "startCamera");
  renderRegistered();
  renderRecognition();
}

function loadSamples() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? validateCalibration(JSON.parse(stored)).samples : [];
  } catch {
    return [];
  }
}

function saveSamples() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ schema: "handshape-calibration-v1", samples }));
  } catch {
    elements.camera_status.textContent = text("storageUnavailable");
  }
  renderRegistered();
}

function groupedSamples() {
  const grouped = new Map();
  for (const sample of samples) grouped.set(sample.label, (grouped.get(sample.label) ?? 0) + 1);
  return [...grouped.entries()].sort(([first], [second]) => first.localeCompare(second, "ja"));
}

function renderRegistered() {
  const grouped = groupedSamples();
  elements.registered_list.replaceChildren();
  for (const [label, count] of grouped) {
    const item = document.createElement("li");
    const description = document.createElement("span");
    description.textContent = `${label} · ${text("samples", { count: String(count) })}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = text("remove");
    remove.addEventListener("click", () => {
      samples = samples.filter((sample) => sample.label !== label);
      saveSamples();
      renderRecognition();
    });
    item.append(description, remove);
    elements.registered_list.append(item);
  }
  elements.registered_empty.hidden = grouped.length > 0;
  elements.registered_count.textContent = String(grouped.length);
  elements.export_button.disabled = samples.length === 0;
  elements.clear_button.disabled = samples.length === 0;
}

async function createLandmarker() {
  if (handLandmarker) return handLandmarker;
  elements.camera_status.textContent = text("cameraLoading");
  const { FilesetResolver, HandLandmarker } = await import(MEDIAPIPE_MODULE);
  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);
  const options = {
    baseOptions: { modelAssetPath: HAND_MODEL, delegate: "GPU" },
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.55,
  };
  try {
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  } catch {
    options.baseOptions.delegate = "CPU";
    handLandmarker = await HandLandmarker.createFromOptions(vision, options);
  }
  return handLandmarker;
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    elements.camera_status.textContent = text("cameraUnsupported");
    return;
  }
  elements.camera_button.disabled = true;
  try {
    await createLandmarker();
  } catch (error) {
    console.error(error);
    elements.camera_status.textContent = text("modelFailed");
    elements.camera_button.disabled = false;
    return;
  }
  elements.camera_status.textContent = text("cameraStarting");
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
    });
    elements.camera.srcObject = stream;
    await elements.camera.play();
    running = true;
    lastVideoTime = -1;
    elements.camera_placeholder.hidden = true;
    elements.camera_button.textContent = text("stopCamera");
    elements.camera_button.setAttribute("aria-pressed", "true");
    elements.camera_status.textContent = text("cameraRunning");
    elements.capture_button.disabled = false;
    animationFrame = requestAnimationFrame(predictFrame);
  } catch (error) {
    console.error(error);
    elements.camera_status.textContent = text("cameraDenied");
    stopCamera();
  } finally {
    elements.camera_button.disabled = false;
  }
}

function stopCamera() {
  running = false;
  cancelAnimationFrame(animationFrame);
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  elements.camera.srcObject = null;
  elements.camera_placeholder.hidden = false;
  elements.camera_button.textContent = text("startCamera");
  elements.camera_button.setAttribute("aria-pressed", "false");
  elements.capture_button.disabled = true;
  elements.camera_status.textContent = text("cameraIdle");
  elements.landmark_count.textContent = "0 / 21";
  elements.angle_count.textContent = "0 / 20";
  elements.handedness.textContent = "—";
  currentFeature = null;
  featureHistory = [];
  cancelCapture();
  clearCanvas();
  renderRecognition();
}

function clearCanvas() {
  const context = elements.landmark_canvas.getContext("2d");
  context.clearRect(0, 0, elements.landmark_canvas.width, elements.landmark_canvas.height);
}

function drawLandmarks(landmarks) {
  const canvas = elements.landmark_canvas;
  const width = elements.camera.videoWidth;
  const height = elements.camera.videoHeight;
  if (!width || !height) return;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = "rgba(255, 255, 255, 0.9)";
  context.lineWidth = Math.max(2, width / 300);
  for (const [start, end] of CONNECTIONS) {
    context.beginPath();
    context.moveTo(landmarks[start].x * width, landmarks[start].y * height);
    context.lineTo(landmarks[end].x * width, landmarks[end].y * height);
    context.stroke();
  }
  context.fillStyle = "#8e0f1b";
  for (const point of landmarks) {
    context.beginPath();
    context.arc(point.x * width, point.y * height, Math.max(3.5, width / 180), 0, Math.PI * 2);
    context.fill();
  }
}

function planarPoints(landmarks) {
  const width = elements.camera.videoWidth || 1;
  const height = elements.camera.videoHeight || 1;
  return landmarks.map((point) => ({ x: point.x * width, y: point.y * height }));
}

function handleDetection(result, now) {
  const landmarks = result.landmarks?.[0];
  if (!landmarks) {
    clearCanvas();
    currentFeature = null;
    featureHistory = [];
    elements.landmark_count.textContent = "0 / 21";
    elements.angle_count.textContent = "0 / 20";
    elements.handedness.textContent = "—";
    if (now - lastRenderAt > 150) renderRecognition();
    return;
  }
  drawLandmarks(landmarks);
  const angles = calculateJointAngles(planarPoints(landmarks));
  if (!angles) return;
  featureHistory.push(angles);
  featureHistory = featureHistory.slice(-FEATURE_HISTORY_SIZE);
  currentFeature = averageFeatures(featureHistory);
  elements.landmark_count.textContent = "21 / 21";
  elements.angle_count.textContent = "20 / 20";
  const category = result.handednesses?.[0]?.[0]?.categoryName?.toLowerCase();
  elements.handedness.textContent = category === "left" ? text("left") : category === "right" ? text("right") : "—";
  collectCaptureSample(angles, now);
  if (now - lastRenderAt > 120) {
    lastRenderAt = now;
    renderRecognition();
  }
}

function predictFrame(now) {
  if (!running) return;
  if (elements.camera.readyState >= 2 && elements.camera.currentTime !== lastVideoTime) {
    lastVideoTime = elements.camera.currentTime;
    try {
      handleDetection(handLandmarker.detectForVideo(elements.camera, now), now);
    } catch (error) {
      console.error(error);
    }
  }
  animationFrame = requestAnimationFrame(predictFrame);
}

function renderRecognition() {
  elements.ranking.replaceChildren();
  if (!currentFeature) {
    elements.recognition_result.textContent = running ? text("noHand") : text("notReady");
    elements.similarity_value.textContent = "—";
    return;
  }
  if (groupedSamples().length < 2) {
    elements.recognition_result.textContent = text("registerTwo");
    elements.similarity_value.textContent = "—";
    return;
  }
  const result = classifyHandshape(currentFeature, samples);
  if (!result) return;
  elements.recognition_result.textContent = result.recognized ? result.label : text("unknown");
  elements.similarity_value.textContent = `${Math.round(result.similarity * 100)}%`;
  for (const candidate of result.ranking.slice(0, 3)) {
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = candidate.label;
    const meter = document.createElement("meter");
    meter.min = "0";
    meter.max = "1";
    meter.value = String(candidate.similarity);
    const value = document.createElement("span");
    value.textContent = `${Math.round(candidate.similarity * 100)}%`;
    item.append(label, meter, value);
    elements.ranking.append(item);
  }
}

function beginCapture() {
  const label = elements.label_input.value.trim();
  if (!label) {
    elements.camera_status.textContent = text("captureNeedsLabel");
    elements.label_input.focus();
    return;
  }
  if (!running || !currentFeature) {
    elements.camera_status.textContent = text("captureNeedsCamera");
    return;
  }
  capture = { label: label.slice(0, 32), samples: [], nextAt: performance.now() + 500 };
  elements.capture_progress.value = 0;
  elements.capture_count.textContent = `0 / ${CAPTURE_SIZE}`;
  elements.capture_overlay.hidden = false;
  elements.capture_button.disabled = true;
  elements.camera_status.textContent = text("captureStarted");
}

function collectCaptureSample(angles, now) {
  if (!capture || now < capture.nextAt) return;
  capture.samples.push({ label: capture.label, angles: [...angles] });
  capture.nextAt = now + 110;
  elements.capture_progress.value = capture.samples.length;
  elements.capture_count.textContent = `${capture.samples.length} / ${CAPTURE_SIZE}`;
  if (capture.samples.length < CAPTURE_SIZE) return;
  const finished = capture;
  capture = null;
  samples.push(...finished.samples);
  saveSamples();
  elements.capture_overlay.hidden = true;
  elements.capture_button.disabled = false;
  elements.camera_status.textContent = text("captureComplete", { label: finished.label });
}

function cancelCapture() {
  capture = null;
  elements.capture_overlay.hidden = true;
  elements.capture_progress.value = 0;
}

function exportCalibration() {
  const payload = JSON.stringify({
    schema: "handshape-calibration-v1",
    exportedAt: new Date().toISOString(),
    feature: "20-joint-angles-degrees",
    samples,
  }, null, 2);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
  link.download = "handshape-calibration.json";
  link.click();
  URL.revokeObjectURL(link.href);
}

async function importCalibration(file) {
  try {
    const parsed = validateCalibration(JSON.parse(await file.text()));
    samples = parsed.samples;
    saveSamples();
    elements.camera_status.textContent = text("importSuccess");
    renderRecognition();
  } catch (error) {
    console.error(error);
    elements.camera_status.textContent = text("importFailure");
  } finally {
    elements.import_file.value = "";
  }
}

elements.camera_button.addEventListener("click", () => running ? stopCamera() : startCamera());
elements.capture_button.addEventListener("click", beginCapture);
elements.export_button.addEventListener("click", exportCalibration);
elements.import_button.addEventListener("click", () => elements.import_file.click());
elements.import_file.addEventListener("change", () => {
  const [file] = elements.import_file.files;
  if (file) importCalibration(file);
});
elements.clear_button.addEventListener("click", () => {
  if (!window.confirm(text("clearConfirm"))) return;
  samples = [];
  saveSamples();
  renderRecognition();
});
window.addEventListener("beforeunload", stopCamera);
document.addEventListener("portfolio:languagechange", (event) => applyLanguage(event.detail.language));

for (const label of HANDSHAPE_LABELS) {
  const option = document.createElement("option");
  option.value = label;
  elements.handshape_labels.append(option);
}

renderRegistered();
applyLanguage(document.documentElement.lang);

if (
  "serviceWorker" in navigator
  && (location.protocol === "https:" || ["localhost", "127.0.0.1"].includes(location.hostname))
) {
  navigator.serviceWorker.register("/handshape/service-worker.js").catch(() => {});
}
