import type { PoseLandmark, SquatMetrics } from '../types/pose'
import { getHipDepth, getKneeAngle, getPoseConfidence, getTorsoAngle, getTrackedSide } from '../utils/poseMath'

const BOTTOM_ANGLE = 105
const STANDING_ANGLE = 158
const BOTTOM_DEPTH = 0.62
const STANDING_DEPTH = 0.56
const TRACKING_THRESHOLD = 0.55
const ANGLE_DELTA = 1.2
const DEPTH_DELTA = 0.003
const SMOOTHING = 0.35

function smoothValue(nextValue: number | null, previousValue: number | null) {
  if (nextValue === null) {
    return null
  }

  if (previousValue === null) {
    return nextValue
  }

  return previousValue + (nextValue - previousValue) * SMOOTHING
}

export function useSquatAnalyzer() {
  const metrics = ref<SquatMetrics>({
    reps: 0,
    phase: 'tracking',
    kneeAngle: null,
    torsoAngle: null,
    depth: null,
    confidence: 0,
    side: null,
    hint: 'Stand sideways and keep your full body visible.'
  })

  let previousKneeAngle: number | null = null
  let previousDepth: number | null = null
  let repBottomReached = false

  function resetTracking() {
    metrics.value = {
      ...metrics.value,
      phase: 'tracking',
      kneeAngle: null,
      torsoAngle: null,
      depth: null,
      confidence: 0,
      side: null,
      hint: 'Stand sideways and keep your full body visible.'
    }

    previousKneeAngle = null
    previousDepth = null
    repBottomReached = false
  }

  function resetSession() {
    metrics.value.reps = 0
    resetTracking()
  }

  function ingestLandmarks(landmarks: PoseLandmark[] | null) {
    if (!landmarks?.length) {
      resetTracking()
      return
    }

    const trackedSide = getTrackedSide(landmarks)

    if (!trackedSide) {
      resetTracking()
      return
    }

    const confidence = getPoseConfidence(landmarks, trackedSide)
    const rawKneeAngle = getKneeAngle(landmarks, trackedSide)
    const rawTorsoAngle = getTorsoAngle(landmarks, trackedSide)
    const rawDepth = getHipDepth(landmarks, trackedSide)

    if (confidence < TRACKING_THRESHOLD || rawKneeAngle === null || rawTorsoAngle === null || rawDepth === null) {
      resetTracking()
      return
    }

    const kneeAngle = smoothValue(rawKneeAngle, previousKneeAngle)
    const torsoAngle = smoothValue(rawTorsoAngle, metrics.value.torsoAngle)
    const depth = smoothValue(rawDepth, previousDepth)

    if (kneeAngle === null || torsoAngle === null || depth === null) {
      resetTracking()
      return
    }

    const kneeDelta = previousKneeAngle === null ? 0 : kneeAngle - previousKneeAngle
    const depthDelta = previousDepth === null ? 0 : depth - previousDepth
    let nextPhase = metrics.value.phase
    let nextHint = 'Tracking stable.'
    let nextReps = metrics.value.reps

    if (nextPhase === 'tracking' && kneeAngle > STANDING_ANGLE && depth < STANDING_DEPTH + 0.03) {
      nextPhase = 'standing'
    }

    switch (nextPhase) {
      case 'standing':
        nextHint = 'Ready for the next rep.'

        if (kneeDelta < -ANGLE_DELTA && depthDelta > DEPTH_DELTA) {
          nextPhase = 'descending'
          nextHint = 'Lower with control.'
        }
        break

      case 'descending':
        nextHint = torsoAngle > 38 ? 'Keep your chest a bit higher.' : 'Lower with control.'

        if (kneeAngle < BOTTOM_ANGLE || depth > BOTTOM_DEPTH) {
          repBottomReached = true
          nextPhase = 'bottom'
          nextHint = 'Good depth. Drive back up.'
        }
        break

      case 'bottom':
        nextHint = torsoAngle > 40 ? 'Stay tall out of the bottom.' : 'Drive up through your feet.'

        if (kneeDelta > ANGLE_DELTA && depthDelta < -DEPTH_DELTA) {
          nextPhase = 'ascending'
        }
        break

      case 'ascending':
        nextHint = 'Finish tall at the top.'

        if (repBottomReached && kneeAngle > STANDING_ANGLE && depth < STANDING_DEPTH) {
          nextReps += 1
          repBottomReached = false
          nextPhase = 'standing'
          nextHint = 'Rep counted. Reset at the top.'
        } else if (kneeAngle < BOTTOM_ANGLE || depth > BOTTOM_DEPTH) {
          nextPhase = 'bottom'
        }
        break

      case 'tracking':
        nextHint = 'Stand tall to let the tracker lock in.'
        break
    }

    previousKneeAngle = kneeAngle
    previousDepth = depth

    metrics.value = {
      reps: nextReps,
      phase: nextPhase,
      kneeAngle,
      torsoAngle,
      depth,
      confidence,
      side: trackedSide,
      hint: nextHint
    }
  }

  return {
    metrics,
    ingestLandmarks,
    resetSession,
    resetTracking
  }
}
