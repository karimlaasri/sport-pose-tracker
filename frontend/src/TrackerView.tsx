type TrackerState = {
  isModelReady: boolean;
  showConsentUI: boolean;
  consentAccepted: boolean;
  isCameraOn: boolean;
  isRecording: boolean;
  isSaving: boolean;
  samples: { t_ms: number }[];
  leftKnee: number | null;
  rightKnee: number | null;
  leftHip: number | null;
  rightHip: number | null;
  leftShoulder: number | null;
  rightShoulder: number | null;
};

type TrackerRefs = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
};

type TrackerActions = {
  setConsentAccepted: React.Dispatch<React.SetStateAction<boolean>>;
  setShowConsentUI: React.Dispatch<React.SetStateAction<boolean>>;
  setPage: React.Dispatch<React.SetStateAction<"tracker" | "archive">>;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
};

type TrackerViewProps = {
  state: TrackerState;
  refs: TrackerRefs;
  actions: TrackerActions;
};

function TrackerView({ state, refs, actions }: TrackerViewProps) {
  return (
    <>
      <h1 className="app-title">Pose Tracker</h1>

      <p className="app-subtitle">
        Model status: {state.isModelReady ? "MoveNet ready" : "Loading model..."}
      </p>

      <div className="card">
        {state.showConsentUI && (
          <div className="consent-box">
            <strong>Consent</strong>

            <p className="consent-text">
              This app uses your camera to estimate body poses and can record a
              video + export joint-angle data (JSON). Data is processed locally
              in your browser unless you later upload it.
            </p>

            <label className="consent-label">
              <input
                type="checkbox"
                checked={state.consentAccepted}
                onChange={(e) => {
                  const v = e.target.checked;
                  actions.setConsentAccepted(v);
                  if (v) actions.setShowConsentUI(false);
                }}
              />
              I agree to the camera processing and recording.
            </label>
          </div>
        )}

        <div className="button-row">
          <button
            className="btn"
            onClick={actions.startCamera}
            disabled={
              !state.consentAccepted || state.isCameraOn || !state.isModelReady
            }
          >
            Start camera
          </button>

          <button
            className="btn btn-danger"
            onClick={actions.stopCamera}
            disabled={!state.isCameraOn}
          >
            Stop camera
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => actions.setPage("archive")}
          >
            Open Archive
          </button>
        </div>

        <div className="button-row">
          <button
            className="btn"
            onClick={actions.startRecording}
            disabled={
              !state.consentAccepted ||
              !state.isCameraOn ||
              state.isRecording ||
              state.isSaving
            }
          >
            Start recording
          </button>

          <button
            className="btn btn-danger"
            onClick={actions.stopRecording}
            disabled={!state.isRecording}
          >
            Stop recording
          </button>
        </div>

        {state.isSaving && (
          <div className="saving-text">Saving to Supabase...</div>
        )}

        <div className="stats-grid">
          <div className="stat-box">
            <strong>Knee angles</strong>
            <div>Left: {state.leftKnee ?? "-"}°</div>
            <div>Right: {state.rightKnee ?? "-"}°</div>
          </div>

          <div className="stat-box">
            <strong>Hip angles</strong>
            <div>Left: {state.leftHip ?? "-"}°</div>
            <div>Right: {state.rightHip ?? "-"}°</div>
          </div>

          <div className="stat-box">
            <strong>Shoulder angles</strong>
            <div>Left: {state.leftShoulder ?? "-"}°</div>
            <div>Right: {state.rightShoulder ?? "-"}°</div>
          </div>

          <div className="stat-box">
            <strong>Samples</strong>
            <div>{state.samples.length}</div>
          </div>
        </div>
      </div>

      <div className="video-wrap">
        <video ref={refs.videoRef} className="video-player" playsInline muted />
        <canvas ref={refs.canvasRef} className="video-canvas" />
      </div>
    </>
  );
}

export default TrackerView;