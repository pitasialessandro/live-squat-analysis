export type PoseLandmark = {
  x: number
  y: number
  z: number
  visibility?: number
}

export type PoseSide = 'left' | 'right'

export type SquatPhase = 'tracking' | 'standing' | 'descending' | 'bottom' | 'ascending'

export type SquatMetrics = {
  reps: number
  phase: SquatPhase
  kneeAngle: number | null
  torsoAngle: number | null
  depth: number | null
  confidence: number
  side: PoseSide | null
  hint: string
}
