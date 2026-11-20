import { initFocusTracker, readFrame, stepFocus } from '../core/focus'
import type { FocusState } from '../core/focus'
import type { CustomPoseNet } from '@teachablemachine/pose'

/**
 * Runs the Teachable Machine pose model on the live camera, in the browser only.
 * Frames are drawn to an off-screen canvas, read by the model, then overwritten by the next
 * frame. Nothing is stored, recorded or sent. Only the focus state leaves this file.
 *
 * Both models are bundled in `public/models` so no request leaves the site:
 * - `focus/`: our Teachable Machine classifier (from `ai detection/my-pose-model`)
 * - `posenet/`: Google's PoseNet MobileNetV1 0.75 base model the classifier sits on
 */
const MODELS = `${import.meta.env.BASE_URL}models/`
/** Time between frames. About 5 readings a second is plenty for focus and keeps CPU low. */
const FRAME_INTERVAL_MS = 200
/** Matches the PoseNet input resolution the classifier was trained with. */
const INPUT_SIZE = 257

interface ModelSettings {
  posenet: { architecture: 'MobileNetV1'; outputStride: 16; inputResolution: number; multiplier: 0.75 }
}

let modelPromise: Promise<CustomPoseNet> | null = null

/** Loads the models once per page. TensorFlow.js is split into its own chunk and loaded here. */
function loadModel(): Promise<CustomPoseNet> {
  modelPromise ??= (async () => {
    const [tmPose, posenet, tf] = await Promise.all([
      import('@teachablemachine/pose'),
      import('@tensorflow-models/posenet'),
      import('@tensorflow/tfjs'),
    ])
    const metadata = await (await fetch(`${MODELS}focus/metadata.json`)).json()
    const settings = (metadata.modelSettings as ModelSettings).posenet
    const [classifier, base] = await Promise.all([
      tf.loadLayersModel(`${MODELS}focus/model.json`),
      posenet.load({
        architecture: settings.architecture,
        outputStride: settings.outputStride,
        inputResolution: settings.inputResolution,
        multiplier: settings.multiplier,
        modelUrl: `${MODELS}posenet/model-stride16.json`,
      }),
    ])
    return new tmPose.CustomPoseNet(classifier, base, metadata)
  })()
  modelPromise.catch(() => {
    modelPromise = null // let the next attempt retry
  })
  return modelPromise
}

export interface FocusDetector {
  stop(): void
}

/**
 * Starts reading focus from `video`. `onFocus` is called each time the shown state changes.
 * Rejects if the model cannot load; the camera itself keeps working.
 */
export async function startFocusDetector(
  video: HTMLVideoElement,
  onFocus: (state: FocusState) => void,
): Promise<FocusDetector> {
  const model = await loadModel()
  const canvas = document.createElement('canvas')
  canvas.width = INPUT_SIZE
  canvas.height = INPUT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D is not available')

  let tracker = initFocusTracker()
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const frame = async () => {
    if (stopped) return
    try {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        // Centre square crop, the same framing Teachable Machine uses when training.
        const side = Math.min(video.videoWidth, video.videoHeight)
        const sx = (video.videoWidth - side) / 2
        const sy = (video.videoHeight - side) / 2
        ctx.drawImage(video, sx, sy, side, side, 0, 0, INPUT_SIZE, INPUT_SIZE)
        const { pose, posenetOutput } = await model.estimatePose(canvas)
        const predictions = await model.predict(posenetOutput)
        const next = stepFocus(tracker, readFrame(predictions, pose ? pose.score : null))
        if (!stopped && next.state !== null && next.state !== tracker.state) onFocus(next.state)
        tracker = next
      }
    } catch (err) {
      console.error(err) // one bad frame should not stop detection
    }
    if (!stopped) timer = setTimeout(frame, FRAME_INTERVAL_MS)
  }
  void frame()

  return {
    stop() {
      stopped = true
      clearTimeout(timer)
      ctx.clearRect(0, 0, INPUT_SIZE, INPUT_SIZE)
    },
  }
}
