export type Pt = {
  x: number;
  y: number;
};

// Saved keypoints for one sampled frame
export type PoseKeypoints = {
  leftHip: Pt | null;
  rightHip: Pt | null;
  leftKnee: Pt | null;
  rightKnee: Pt | null;
  leftAnkle: Pt | null;
  rightAnkle: Pt | null;
  leftShoulder: Pt | null;
  rightShoulder: Pt | null;
  leftElbow: Pt | null;
  rightElbow: Pt | null;
  leftWrist: Pt | null;
  rightWrist: Pt | null;
};

// One time-based sample collected during tracking
export type AngleSample = {
  t_ms: number;
  leftKnee: number | null;
  rightKnee: number | null;
  leftHip: number | null;
  rightHip: number | null;
  leftShoulder: number | null;
  rightShoulder: number | null;
  kps: PoseKeypoints;
};

// Session metadata stored in the sessions table
export type SessionRow = {
  session_id: string;
  created_at: string;
  sport: string;
  fps_target: number;
  consent_accepted: boolean;
  duration_ms: number | null;
  video_path: string | null;
  user_id: string;
};

// Per-frame sample row stored in the samples table
export type SampleRow = {
  session_id: string;
  user_id: string;
  t_ms: number;
  left_knee: number | null;
  right_knee: number | null;
  left_hip: number | null;
  right_hip: number | null;
  left_shoulder: number | null;
  right_shoulder: number | null;
  kps: PoseKeypoints;
};

// JSON export structure for a full recorded session
export type PoseSession = {
  sessionId: string;
  createdAt: string;
  sport: string;
  fpsTarget: number;
  consentAccepted: boolean;
  samples: AngleSample[];
};