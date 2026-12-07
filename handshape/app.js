import { normalizeHandResults, sortHandResults } from "./gesture-utils.mjs";

import { classifyKana, kana } from "./kana.mjs";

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
    title: "手形認識",
    lead: "実写の見本で日本手話の指文字を練習できます。カメラ映像の判定は端末内で行います。",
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
    supportedCaption: "HaGRIDの公開画像から、7種類と「該当なし」を学習しています。",
    supportedAlt: "HaGRIDの公開画像から学習した7種類のジェスチャー一覧",
    modelNote: "HaGRIDの公開画像から抽出したランドマークで学習した軽量モデルです。元画像はサイトに含みません。卒業研究の59クラス分類器ではなく、手話を翻訳するものではありません。",
    modelNoteWithStats: "HaGRIDの公開画像から検出できた{train}標本で学習し、独立した{test}標本で上位1候補一致率{accuracy}%でした。元画像はサイトに含みません。卒業研究の59クラス分類器ではなく、手話を翻訳するものではありません。",
    researchTitle: "骨格推定と機械学習による日本手話の手形認識",
    researchIntro: "日本手話に現れる59種類の静止した手形を対象に、手の関節角度から形を分類し、左右や向きが認識にどう影響するかを調べました。手形から手話単語を検索する仕組みへの応用を想定しています。",
    researchResults: "卒業論文・最終発表の結果",
    researchCondition: "評価条件",
    researchAccuracy: "報告正解率",
    researchSeparate: "左右を別のラベルとして採点",
    researchCombined: "同じ手形なら左右を問わず正解",
    researchResultNote: "この差は、左右の取り違えを誤りに数えるかどうかで生じます。数値は卒業論文と最終発表で報告されたものです。",
    researchMethod: "実験方法",
    researchMethodCopy: "10名の手形を撮影しました。研究資料に記載されたデータ規模は約6,000標本です。MediaPipeで手の21点を推定し、20個の関節角度を全結合ニューラルネットワークに入力しました。5分割交差検証では学習用と評価用のデータを参加者ごとに分けました。",
    researchErrors: "誤認識と今後の課題",
    researchErrorsCopy: "左右を区別しない場合、ア型は99.00%、握り拳平は20.00%、Q型は25.00%でした。手の向きだけが異なる形や、指が隠れる姿勢では誤認識が見られました。手の向きを表す特徴や、動きの情報を取り入れることが今後の課題です。",
    repositoryLink: "研究の詳細と出典をGitHubで見る",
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
    title: "Handshape recognition",
    lead: "Practice Japanese fingerspelling with photo examples. Camera recognition runs on your device.",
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
    supportedCaption: "The model learns seven gestures and a no-gesture class from public HaGRID images.",
    supportedAlt: "Seven gestures learned from public HaGRID images",
    modelNote: "This lightweight model is trained on hand landmarks extracted from public HaGRID images. Source images are not included in the site. It is not the thesis project's 59-class classifier and does not translate sign language.",
    modelNoteWithStats: "The model was trained on {train} detected samples from public HaGRID images and achieved {accuracy}% top-1 accuracy on {test} separate samples. Source images are not included in the site. It is not the thesis project's 59-class classifier and does not translate sign language.",
    researchTitle: "Japanese Sign Language handshape recognition with landmark estimation and machine learning",
    researchIntro: "I classified 59 static Japanese Sign Language handshapes using hand joint angles and examined how handedness and orientation affect recognition. One potential application is looking up signs by handshape.",
    researchResults: "Results from the thesis and final presentation",
    researchCondition: "Scoring rule",
    researchAccuracy: "Reported accuracy",
    researchSeparate: "Score left and right hands as distinct labels",
    researchCombined: "Count the correct handshape on either hand",
    researchResultNote: "The scores differ because the two rules count left–right mix-ups differently. The figures come from the thesis and final presentation.",
    researchMethod: "Experimental method",
    researchMethodCopy: "I filmed handshapes from 10 participants. The research materials report a dataset of about 6,000 samples. I used MediaPipe to estimate 21 points per hand and fed 20 joint angles into a fully connected neural network. Five-fold cross-validation kept each participant’s data together when splitting training and evaluation sets.",
    researchErrors: "Recognition errors and future work",
    researchErrorsCopy: "When left and right hands were scored together, accuracy was 99.00% for the A handshape, 20.00% for the flat fist, and 25.00% for the Q handshape. The model confused some shapes that differ in orientation and struggled when fingers were obscured. Future work could incorporate hand orientation and motion features.",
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
    title: "Handformerkennung",
    lead: "Übe das japanische Fingeralphabet mit Fotos. Die Kameraerkennung läuft auf deinem Gerät.",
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
    supportedCaption: "Das Modell lernt sieben Gesten und eine Negativklasse aus öffentlichen HaGRID-Bildern.",
    supportedAlt: "Sieben aus öffentlichen HaGRID-Bildern gelernte Gesten",
    modelNote: "Dieses kompakte Modell wurde mit Handpunkten aus öffentlichen HaGRID-Bildern trainiert. Die Quellbilder sind nicht Teil der Website. Es ist weder der 59-Klassen-Klassifikator der Abschlussarbeit noch eine Übersetzung von Gebärdensprache.",
    modelNoteWithStats: "Das Modell wurde mit {train} erkannten Beispielen aus öffentlichen HaGRID-Bildern trainiert und erreichte bei {test} unabhängigen Beispielen eine Top-1-Genauigkeit von {accuracy}%. Die Quellbilder sind nicht Teil der Website. Es ist weder der 59-Klassen-Klassifikator der Abschlussarbeit noch eine Übersetzung von Gebärdensprache.",
    researchTitle: "Handformerkennung in der Japanischen Gebärdensprache mit Gelenkpunkten und maschinellem Lernen",
    researchIntro: "Ich klassifizierte 59 statische Handformen der Japanischen Gebärdensprache anhand von Gelenkwinkeln und untersuchte den Einfluss von Handseite und Ausrichtung. Eine mögliche Anwendung ist die Suche nach Gebärden anhand ihrer Handform.",
    researchResults: "Ergebnisse aus Abschlussarbeit und Abschlusspräsentation",
    researchCondition: "Bewertungsregel",
    researchAccuracy: "Berichtete Trefferquote",
    researchSeparate: "Linke und rechte Hand als getrennte Klassen bewerten",
    researchCombined: "Die richtige Handform auf beiden Handseiten anerkennen",
    researchResultNote: "Die Werte unterscheiden sich, weil die beiden Regeln Verwechslungen von links und rechts unterschiedlich werten. Die Zahlen stammen aus der Abschlussarbeit und der Abschlusspräsentation.",
    researchMethod: "Versuchsmethode",
    researchMethodCopy: "Ich filmte die Handformen von 10 Personen. Die Forschungsunterlagen nennen einen Umfang von rund 6.000 Beispielen. MediaPipe schätzte 21 Punkte pro Hand. Aus diesen berechnete ich 20 Gelenkwinkel als Eingabe für ein vollständig verbundenes neuronales Netz. Bei der fünffachen Kreuzvalidierung wurden die Daten nach Personen in Trainings- und Bewertungsgruppen aufgeteilt.",
    researchErrors: "Fehler und weitere Forschung",
    researchErrorsCopy: "Bei gemeinsamer Bewertung beider Handseiten lag die Trefferquote für die A-Form bei 99,00 %, für die flache Faust bei 20,00 % und für die Q-Form bei 25,00 %. Fehler traten bei ähnlichen Formen mit unterschiedlicher Ausrichtung und bei verdeckten Fingern auf. Künftige Modelle könnten die Handausrichtung und Bewegungsmerkmale einbeziehen.",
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
const modelNote = document.querySelector("#model-note-copy");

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

function formatModelNote() {
  if (!classifier) return copy().modelNote;
  return copy().modelNoteWithStats
    .replace("{train}", String(classifier.training.detectedHands))
    .replace("{test}", String(classifier.validation.detectedHands))
    .replace("{accuracy}", (classifier.validation.accuracy * 100).toFixed(1));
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
  modelNote.textContent = formatModelNote();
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
        modelNote.textContent = formatModelNote();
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

const mode = document.querySelector("#practice-mode");
const nextKana = document.querySelector("#next-kana");
const feedback = document.querySelector("#kana-feedback");
const targets = Object.keys(kana);
let targetIndex = 0;
let matchingSince = null;
let solved = false;

function showKana(detail = "") {
  const message = `お題「${kana[targets[targetIndex]]}」　${detail}`.trim();
  if (feedback.textContent !== message) feedback.textContent = message;
}

function resetRound() {
  document.querySelector("#target-photo").src = `/handshape/photos/${targets[targetIndex]}-jsl-yubimoji.png`;
  matchingSince = null;
  solved = false;
  showKana();
}

nextKana.addEventListener("click", () => {
  targetIndex = (targetIndex + 1) % targets.length;
  resetRound();
});

mode.addEventListener("change", () => {
  const practicing = mode.value === "kana";
  document.querySelector("#kana-guide").hidden = !practicing;
  document.querySelector("#gesture-guide").hidden = practicing;
  document.querySelector("#target-photo").hidden = !practicing;
  handResults.hidden = practicing;
  feedback.hidden = nextKana.hidden = !practicing;
  document.querySelector("#method-label").textContent = practicing ? "指文字" : "HaGRID / k-NN";
  resetRound();
});

const detail = document.querySelector("#kana-detail");
document.querySelector(".syllabary").addEventListener("click", event => {
  const item = event.target.closest("a[data-kana]");
  if (!item || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  document.querySelector("#detail-kana").textContent = `指文字「${item.dataset.kana}」`;
  document.querySelector("#detail-photo").src = item.href;
  const source = document.querySelector("#detail-source");
  source.href = item.dataset.source;
  source.textContent = item.dataset.author;
  const license = document.querySelector("#detail-license");
  license.href = item.dataset.licenseUrl;
  license.textContent = item.dataset.license;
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

function checkAnswer(result, now) {
  if (solved) return;
  const hands = result.landmarks;
  const guess = hands.length === 1 ? classifyKana(hands[0], video.videoWidth / video.videoHeight) : null;
  if (guess === targets[targetIndex]) {
    matchingSince ??= now;
    solved = now - matchingSince >= 550;
    showKana(solved ? "正解！ 次のお題に進めます。" : "そのまま…");
  } else {
    matchingSince = null;
    showKana(guess ? `判定「${kana[guess]}」` : hands.length === 1 ? "見本と手の向きを合わせてください。" : "片手を映してください。");
  }
}

function recognizeFrame() {
  if (!stream || !landmarker || !classifier) return;
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    try {
      const result = landmarker.detectForVideo(video, performance.now());
      if (mode.value === "kana") checkAnswer(result, performance.now());
      else {
        lastHands = stabilizeHands(normalizeHandResults(result, classifier));
        renderResults(lastHands);
      }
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
  resetRound();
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
