<script setup lang="ts">
import type { PoseLandmarker, PoseLandmarkerResult } from '@mediapipe/tasks-vision'
import { useSquatAnalyzer } from '../composables/useSquatAnalyzer'
import { drawPose, syncCanvasSize, clearCanvas } from '../utils/drawing'
import type { PoseLandmark } from '../types/pose'

const videoElement = ref<HTMLVideoElement | null>(null)
const canvasElement = ref<HTMLCanvasElement | null>(null)
const stream = ref<MediaStream | null>(null)
const isMounted = ref(false)
const isStarting = ref(false)
const isPoseLoading = ref(false)
const isStreaming = ref(false)
const errorMessage = ref('')

const readinessChecklist = [
  'Use a side view and keep the full body in frame.',
  'Place the camera around hip height.',
  'Start each rep from a still standing position.'
]

const { metrics, ingestLandmarks, resetSession, resetTracking } = useSquatAnalyzer()

const metricCards = computed(() => [
  {
    label: 'Reps',
    value: String(metrics.value.reps)
  },
  {
    label: 'Phase',
    value: metrics.value.phase
  },
  {
    label: 'Knee angle',
    value: metrics.value.kneeAngle === null ? '--' : `${Math.round(metrics.value.kneeAngle)}°`
  },
  {
    label: 'Torso angle',
    value: metrics.value.torsoAngle === null ? '--' : `${Math.round(metrics.value.torsoAngle)}°`
  }
])

const trackingStatus = computed(() => metrics.value.side ? `${metrics.value.side} side tracked` : 'Waiting for tracking')
const confidenceValue = computed(() => `${Math.round(metrics.value.confidence * 100)}%`)

let poseLandmarker: PoseLandmarker | null = null
let animationFrameId: number | null = null
let lastProcessedTime = -1

async function ensurePoseLandmarker() {
  if (poseLandmarker || !isMounted.value) {
    return
  }

  isPoseLoading.value = true

  try {
    const vision = await import('@mediapipe/tasks-vision')
    const filesetResolver = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    )

    poseLandmarker = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task'
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.6,
      minPosePresenceConfidence: 0.6,
      minTrackingConfidence: 0.6
    })
  } finally {
    isPoseLoading.value = false
  }
}

function stopFrameLoop() {
  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId)
    animationFrameId = null
  }
}

function processFrame() {
  const video = videoElement.value
  const canvas = canvasElement.value

  if (!video || !canvas) {
    return
  }

  const ctx = canvas.getContext('2d')

  if (!ctx) {
    return
  }

  if (!syncCanvasSize(canvas, video)) {
    animationFrameId = requestAnimationFrame(processFrame)
    return
  }

  const canProcess = poseLandmarker
    && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
    && video.currentTime !== lastProcessedTime

  if (!canProcess) {
    animationFrameId = requestAnimationFrame(processFrame)
    return
  }

  if (!poseLandmarker) {
    animationFrameId = requestAnimationFrame(processFrame)
    return
  }

  lastProcessedTime = video.currentTime

  const result = poseLandmarker.detectForVideo(video, performance.now()) as PoseLandmarkerResult
  const landmarks = (result.landmarks?.[0] as PoseLandmark[] | undefined) ?? null

  clearCanvas(ctx, canvas)

  if (landmarks) {
    ingestLandmarks(landmarks)
    drawPose(ctx, canvas, landmarks, metrics.value.side)
  } else {
    resetTracking()
  }

  animationFrameId = requestAnimationFrame(processFrame)
}

async function startWebcam() {
  errorMessage.value = ''

  if (!isMounted.value || !navigator.mediaDevices?.getUserMedia) {
    errorMessage.value = 'Webcam access is not available in this browser.'
    return
  }

  isStarting.value = true

  try {
    await ensurePoseLandmarker()

    const nextStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user'
      }
    })

    stream.value = nextStream

    if (videoElement.value) {
      videoElement.value.srcObject = nextStream
      await videoElement.value.play()
    }

    lastProcessedTime = -1
    isStreaming.value = true
    processFrame()
  } catch {
    errorMessage.value = 'Unable to start the webcam or load pose tracking.'
    stopWebcam()
  } finally {
    isStarting.value = false
  }
}

function stopWebcam() {
  stopFrameLoop()

  stream.value?.getTracks().forEach(track => track.stop())
  stream.value = null

  if (videoElement.value) {
    videoElement.value.srcObject = null
  }

  const canvas = canvasElement.value
  const ctx = canvas?.getContext('2d')

  if (canvas && ctx) {
    clearCanvas(ctx, canvas)
  }

  isStreaming.value = false
  resetSession()
}

onMounted(() => {
  isMounted.value = true
})

onBeforeUnmount(() => {
  stopWebcam()
  poseLandmarker?.close()
  poseLandmarker = null
})
</script>

<template>
  <div class="page-shell min-h-screen text-stone-900">
    <div class="mx-auto flex min-h-screen max-w-[90rem] flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-12">
      <main class="grid flex-1 gap-6 py-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(20rem,0.7fr)] lg:items-start">
        <section class="paper-panel-strong rounded-[2rem] p-4 sm:p-5 lg:p-6">
          <div class="mb-5 flex flex-col gap-4 border-b border-stone-900/8 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p class="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-stone-500">
                Capture panel
              </p>
              <h2 class="mt-2 text-2xl font-semibold tracking-tight text-stone-950 sm:text-3xl">
                Side-view squat analysis
              </h2>
              <p class="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
                Keep your whole body in frame and let the tracker stabilize before the first rep.
              </p>
            </div>

            <div class="rounded-full border border-green-900/10 bg-green-50/80 px-4 py-2 text-sm font-medium text-green-800">
              {{ trackingStatus }}
            </div>
          </div>

          <div class="relative aspect-video overflow-hidden rounded-[1.7rem] border border-stone-900/10 bg-stone-950 shadow-[0_24px_80px_rgba(29,24,20,0.18)]">
            <video
              ref="videoElement"
              class="h-full w-full object-cover"
              autoplay
              muted
              playsinline
            />

            <canvas
              ref="canvasElement"
              class="pointer-events-none absolute inset-0 h-full w-full"
            />

            <div class="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-4 sm:px-5">
              <div class="rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-xs font-medium tracking-[0.12em] text-white/78 uppercase backdrop-blur">
                MotionScore live
              </div>
              <div class="rounded-full border border-white/10 bg-black/35 px-3 py-1.5 text-xs font-medium text-white/78 backdrop-blur">
                {{ metrics.phase }}
              </div>
            </div>

            <div
              v-if="!isStreaming"
              class="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[linear-gradient(180deg,rgba(20,24,20,0.58),rgba(20,24,20,0.76))] px-6 text-center"
            >
              <div class="space-y-3">
                <p class="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-white/55">
                  Camera standby
                </p>
                <h3 class="font-display text-3xl text-white sm:text-4xl">
                  Start the webcam when you are set.
                </h3>
                <p class="mx-auto max-w-xl text-sm leading-6 text-white/68 sm:text-base">
                  Stand sideways, keep your full body visible, and begin once tracking locks in cleanly.
                </p>
              </div>
            </div>
          </div>

          <div class="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex flex-wrap gap-3">
              <UButton
                color="primary"
                size="xl"
                class="rounded-full bg-green-700 px-5 text-white hover:bg-green-800 disabled:bg-green-400 disabled:text-white"
                :loading="isStarting || isPoseLoading"
                :disabled="isStreaming"
                @click="startWebcam"
              >
                Start webcam
              </UButton>

              <UButton
                color="neutral"
                variant="outline"
                size="xl"
                class="rounded-full border-stone-900/12 bg-white/70 px-5 text-stone-700 hover:bg-stone-100"
                :disabled="!isStreaming"
                @click="stopWebcam"
              >
                Stop session
              </UButton>
            </div>

            <p class="max-w-md text-sm leading-6 text-stone-500">
              The overlay runs fully in the browser, so you can iterate on setup without leaving the page.
            </p>
          </div>

          <div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,0.72fr)]">
            <div class="rounded-[1.5rem] border border-stone-900/8 bg-white/75 px-5 py-4">
              <p class="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-stone-500">
                Live coaching cue
              </p>
              <p class="mt-3 text-base leading-7 text-stone-700 sm:text-lg">
                {{ metrics.hint }}
              </p>
            </div>

            <div class="rounded-[1.5rem] border border-green-900/10 bg-green-50/70 px-5 py-4">
              <p class="text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-green-800/75">
                Current phase
              </p>
              <p class="mt-3 text-lg font-semibold capitalize text-stone-950">
                {{ metrics.phase }}
              </p>
            </div>
          </div>

          <p
            v-if="errorMessage"
            class="mt-4 rounded-[1.35rem] border border-rose-300/80 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {{ errorMessage }}
          </p>
        </section>

        <section class="space-y-5">
          <div class="paper-panel rounded-[2rem] p-5 sm:p-6">
            <div class="flex items-end justify-between gap-4">
              <div>
                <p class="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-stone-500">
                  Session metrics
                </p>
                <h3 class="mt-2 text-2xl font-semibold tracking-tight text-stone-950">
                  Read the set at a glance
                </h3>
              </div>
              <p class="text-sm text-stone-500">
                Updated live
              </p>
            </div>

            <div class="mt-5 grid grid-cols-2 gap-3">
              <div
                v-for="card in metricCards"
                :key="card.label"
                class="metric-tile rounded-[1.4rem] p-4 sm:p-5"
              >
                <p class="text-sm text-stone-500">
                  {{ card.label }}
                </p>
                <p class="mt-3 text-2xl font-semibold tracking-tight text-stone-950 sm:text-[2rem]">
                  {{ card.value }}
                </p>
              </div>
            </div>

            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <div class="rounded-[1.35rem] border border-stone-900/8 bg-white/70 px-4 py-4">
                <p class="text-sm text-stone-500">
                  Tracking quality
                </p>
                <p class="mt-2 text-xl font-semibold text-stone-950">
                  {{ confidenceValue }}
                </p>
              </div>
              <div class="rounded-[1.35rem] border border-stone-900/8 bg-white/70 px-4 py-4">
                <p class="text-sm text-stone-500">
                  Tracked side
                </p>
                <p class="mt-2 text-xl font-semibold capitalize text-stone-950">
                  {{ metrics.side ?? '--' }}
                </p>
              </div>
            </div>
          </div>

          <div class="paper-panel rounded-[2rem] p-5 sm:p-6">
            <p class="text-[0.72rem] font-semibold uppercase tracking-[0.24em] text-stone-500">
              Setup checklist
            </p>
            <h3 class="mt-2 text-2xl font-semibold tracking-tight text-stone-950">
              Before you start the set
            </h3>
            <ul class="mt-5 space-y-3 text-sm leading-6 text-stone-600 sm:text-base">
              <li
                v-for="item in readinessChecklist"
                :key="item"
                class="rounded-[1.35rem] border border-stone-900/8 bg-white/72 px-4 py-3"
              >
                {{ item }}
              </li>
            </ul>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>
