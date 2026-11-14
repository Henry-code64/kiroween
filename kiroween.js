// Teachable Machine pose model runner.
// Must be served over http(s) (or localhost) so the model files can be fetched
// and the webcam permission works.

const MODEL_URL = "./my-pose-model/";
const MIN_CONFIDENCE = 0.7;

let model;
let webcam;
let maxPredictions;

const startBtn = document.getElementById("start-btn");
const statusEl = document.getElementById("status");
const topLabelEl = document.getElementById("top-label");
const labelContainer = document.getElementById("label-container");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

// Called whenever the top pose changes. Hook your app logic in here.
function onPoseChange(className, probability) {
  topLabelEl.textContent = `Detected: ${className} (${(probability * 100).toFixed(0)}%)`;
}

async function init() {
  startBtn.disabled = true;
  statusEl.textContent = "Loading model...";

  try {
    model = await tmPose.load(
      MODEL_URL + "model.json",
      MODEL_URL + "metadata.json"
    );
    maxPredictions = model.getTotalClasses();

    statusEl.textContent = "Starting camera...";
    webcam = new tmPose.Webcam(canvas.width, canvas.height, true); // flip
    await webcam.setup();
    await webcam.play();

    // One bar per class
    labelContainer.innerHTML = "";
    for (let i = 0; i < maxPredictions; i++) {
      labelContainer.appendChild(document.createElement("div"));
    }

    statusEl.textContent = "Running.";
    window.requestAnimationFrame(loop);
  } catch (err) {
    console.error(err);
    statusEl.textContent = `Error: ${err.message}. Serve this folder over http and allow camera access.`;
    startBtn.disabled = false;
  }
}

async function loop() {
  webcam.update();
  await predict();
  window.requestAnimationFrame(loop);
}

let lastClass = null;

async function predict() {
  const { pose, posenetOutput } = await model.estimatePose(webcam.canvas);
  const prediction = await model.predict(posenetOutput);

  let best = prediction[0];
  for (let i = 0; i < maxPredictions; i++) {
    const p = prediction[i];
    if (p.probability > best.probability) best = p;
    labelContainer.childNodes[i].textContent =
      `${p.className.trim()}: ${p.probability.toFixed(2)}`;
  }

  if (best.probability >= MIN_CONFIDENCE && best.className !== lastClass) {
    lastClass = best.className;
    onPoseChange(best.className.trim(), best.probability);
  }

  drawPose(pose);
}

function drawPose(pose) {
  ctx.drawImage(webcam.canvas, 0, 0);
  if (pose) {
    const minPartConfidence = 0.5;
    tmPose.drawKeypoints(pose.keypoints, minPartConfidence, ctx);
    tmPose.drawSkeleton(pose.keypoints, minPartConfidence, ctx);
  }
}

startBtn.addEventListener("click", init);
