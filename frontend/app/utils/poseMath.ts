import type { PoseLandmark, PoseSide } from '../types/pose'

const SIDE_JOINTS = {
  left: {
    shoulder: 11,
    hip: 23,
    knee: 25,
    ankle: 27
  },
  right: {
    shoulder: 12,
    hip: 24,
    knee: 26,
    ankle: 28
  }
} as const

type SidePose = {
  shoulder: PoseLandmark
  hip: PoseLandmark
  knee: PoseLandmark
  ankle: PoseLandmark
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function getLandmarkVisibility(landmark?: PoseLandmark | null): number {
  return landmark?.visibility ?? 0
}

function getSidePose(landmarks: PoseLandmark[], side: PoseSide): SidePose | null {
  const joints = SIDE_JOINTS[side]
  const shoulder = landmarks[joints.shoulder]
  const hip = landmarks[joints.hip]
  const knee = landmarks[joints.knee]
  const ankle = landmarks[joints.ankle]

  if (!shoulder || !hip || !knee || !ankle) {
    return null
  }

  return { shoulder, hip, knee, ankle }
}

export function getTrackedSide(landmarks: PoseLandmark[]): PoseSide | null {
  const leftPose = getSidePose(landmarks, 'left')
  const rightPose = getSidePose(landmarks, 'right')

  if (!leftPose && !rightPose) {
    return null
  }

  const leftConfidence = leftPose
    ? average([leftPose.shoulder, leftPose.hip, leftPose.knee, leftPose.ankle].map(getLandmarkVisibility))
    : 0
  const rightConfidence = rightPose
    ? average([rightPose.shoulder, rightPose.hip, rightPose.knee, rightPose.ankle].map(getLandmarkVisibility))
    : 0

  if (leftConfidence === 0 && rightConfidence === 0) {
    return null
  }

  return leftConfidence >= rightConfidence ? 'left' : 'right'
}

export function getPoseConfidence(landmarks: PoseLandmark[], side: PoseSide): number {
  const pose = getSidePose(landmarks, side)

  if (!pose) {
    return 0
  }

  return average([pose.shoulder, pose.hip, pose.knee, pose.ankle].map(getLandmarkVisibility))
}

export function getKneeAngle(landmarks: PoseLandmark[], side: PoseSide): number | null {
  const pose = getSidePose(landmarks, side)

  if (!pose) {
    return null
  }

  return getAngle(pose.hip, pose.knee, pose.ankle)
}

export function getTorsoAngle(landmarks: PoseLandmark[], side: PoseSide): number | null {
  const pose = getSidePose(landmarks, side)

  if (!pose) {
    return null
  }

  const dx = pose.shoulder.x - pose.hip.x
  const dy = pose.hip.y - pose.shoulder.y

  if (dy <= 0) {
    return null
  }

  return Math.abs(Math.atan2(dx, dy) * 180 / Math.PI)
}

export function getHipDepth(landmarks: PoseLandmark[], side: PoseSide): number | null {
  const pose = getSidePose(landmarks, side)

  if (!pose) {
    return null
  }

  const torsoSpan = pose.ankle.y - pose.shoulder.y

  if (torsoSpan <= 0) {
    return null
  }

  return clamp((pose.hip.y - pose.shoulder.y) / torsoSpan, 0, 1.25)
}

export function average(values: number[]): number {
  if (values.length === 0) {
    return 0
  }

  return values.reduce((total, value) => total + value, 0) / values.length
}

export function getAngle(a: PoseLandmark, b: PoseLandmark, c: PoseLandmark): number | null {
  const abx = a.x - b.x
  const aby = a.y - b.y
  const cbx = c.x - b.x
  const cby = c.y - b.y

  const abLength = Math.hypot(abx, aby)
  const cbLength = Math.hypot(cbx, cby)

  if (abLength === 0 || cbLength === 0) {
    return null
  }

  const dot = abx * cbx + aby * cby
  const cosine = clamp(dot / (abLength * cbLength), -1, 1)

  return Math.acos(cosine) * 180 / Math.PI
}
