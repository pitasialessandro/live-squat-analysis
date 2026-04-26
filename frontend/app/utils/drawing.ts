import type { PoseLandmark, PoseSide } from '../types/pose'

const CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28]
]

const SIDE_POINTS = {
  left: [11, 23, 25, 27],
  right: [12, 24, 26, 28]
} as const

const SIDE_POINT_SET = {
  left: new Set<number>(SIDE_POINTS.left),
  right: new Set<number>(SIDE_POINTS.right)
} as const

const VISIBILITY_THRESHOLD = 0.35

function getPoint(landmark: PoseLandmark, width: number, height: number) {
  return {
    x: landmark.x * width,
    y: landmark.y * height
  }
}

function isVisible(landmark?: PoseLandmark) {
  return (landmark?.visibility ?? 0) >= VISIBILITY_THRESHOLD
}

export function clearCanvas(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) {
  ctx.clearRect(0, 0, canvas.width, canvas.height)
}

export function syncCanvasSize(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  if (!video.videoWidth || !video.videoHeight) {
    return false
  }

  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
  }

  return true
}

export function drawPose(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  landmarks: PoseLandmark[],
  trackedSide: PoseSide | null
) {
  clearCanvas(ctx, canvas)

  const width = canvas.width
  const height = canvas.height

  ctx.lineWidth = 4
  ctx.lineCap = 'round'

  for (const [startIndex, endIndex] of CONNECTIONS) {
    const start = landmarks[startIndex]
    const end = landmarks[endIndex]

    if (!isVisible(start) || !isVisible(end)) {
      continue
    }

    if (!start || !end) {
      continue
    }

    const from = getPoint(start, width, height)
    const to = getPoint(end, width, height)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)'
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  }

  for (const [index, landmark] of landmarks.entries()) {
    if (!landmark || !isVisible(landmark)) {
      continue
    }

    const point = getPoint(landmark, width, height)
    const highlight = trackedSide ? SIDE_POINT_SET[trackedSide].has(index) : false

    ctx.fillStyle = highlight ? '#34d399' : '#e2e8f0'
    ctx.beginPath()
    ctx.arc(point.x, point.y, highlight ? 6 : 4, 0, Math.PI * 2)
    ctx.fill()
  }
}
