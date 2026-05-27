import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import SimpleAngleChart from "./SimpleAngleChart";
import type { AngleSample, SampleRow, SessionRow } from "./types";

type ArchiveViewProps = {
  setPage: React.Dispatch<React.SetStateAction<"tracker" | "archive">>;
};

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleString();
}

function formatDuration(durationMs: number | null) {
  if (durationMs === null) return "-";
  return `${(durationMs / 1000).toFixed(1)} s`;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

async function downloadVideoFile(filename: string, videoUrl: string) {
  const response = await fetch(videoUrl);

  if (!response.ok) {
    throw new Error("Failed to download video.");
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

function exportSessionAsJson(session: SessionRow, samples: AngleSample[]) {
  const exportData = {
    session,
    samples,
  };

  downloadTextFile(
    `pose-session-${session.session_id}.json`,
    JSON.stringify(exportData, null, 2),
    "application/json"
  );
}

function exportSamplesAsCsv(session: SessionRow, samples: AngleSample[]) {
  const separator = ";";

  const header = [
    "t_ms",
    "left_knee",
    "right_knee",
    "left_hip",
    "right_hip",
    "left_shoulder",
    "right_shoulder",
  ];

  const rows = samples.map((s) =>
    [
      s.t_ms,
      s.leftKnee ?? "",
      s.rightKnee ?? "",
      s.leftHip ?? "",
      s.rightHip ?? "",
      s.leftShoulder ?? "",
      s.rightShoulder ?? "",
    ].join(separator)
  );

  const csv = "\uFEFF" + [header.join(separator), ...rows].join("\n");

  downloadTextFile(
    `pose-session-${session.session_id}.csv`,
    csv,
    "text/csv;charset=utf-8"
  );
}

function getNearestSample(
  samples: AngleSample[],
  targetMs: number
): AngleSample | null {
  if (samples.length === 0) return null;

  let result: AngleSample | null = samples[0];

  for (let i = 0; i < samples.length; i++) {
    if (samples[i].t_ms <= targetMs) {
      result = samples[i];
    } else {
      break;
    }
  }

  return result;
}

function formatPlaybackTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";

  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const restSeconds = totalSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(restSeconds).padStart(
    2,
    "0"
  )}`;
}

function getAllSavedPoints(samples: AngleSample[]) {
  return samples.flatMap((sample) =>
    Object.values(sample.kps).filter(
      (pt): pt is NonNullable<typeof pt> =>
        !!pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)
    )
  );
}

function pointLooksNormalized(pt: { x: number; y: number }) {
  return pt.x >= 0 && pt.x <= 1.05 && pt.y >= 0 && pt.y <= 1.05;
}

function detectPixelCoordinateSourceSize(
  video: HTMLVideoElement,
  samples: AngleSample[]
) {
  const points = getAllSavedPoints(samples).filter(
    (pt) => !pointLooksNormalized(pt)
  );

  if (points.length === 0) {
    return null;
  }

  const maxX = Math.max(...points.map((pt) => pt.x));
  const maxY = Math.max(...points.map((pt) => pt.y));

  const naturalWidth = video.videoWidth || 0;
  const naturalHeight = video.videoHeight || 0;

  const candidates = [
    { width: naturalWidth, height: naturalHeight },
    { width: naturalHeight, height: naturalWidth },
    { width: 1280, height: 720 },
    { width: 720, height: 1280 },
    { width: 640, height: 480 },
    { width: 480, height: 640 },
  ].filter((size) => size.width > 0 && size.height > 0);

  const matchingCandidate = candidates.find(
    (size) => maxX <= size.width * 1.05 && maxY <= size.height * 1.05
  );

  if (matchingCandidate) {
    return matchingCandidate;
  }

  return {
    width: Math.max(maxX, naturalWidth || maxX),
    height: Math.max(maxY, naturalHeight || maxY),
  };
}

function syncArchiveCanvasSize(
  video: HTMLVideoElement | null,
  canvas: HTMLCanvasElement | null
) {
  if (!video || !canvas) return null;

  const rect = video.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;

  const dpr = window.devicePixelRatio || 1;
  const cssWidth = rect.width;
  const cssHeight = rect.height;
  const pixelWidth = Math.round(cssWidth * dpr);
  const pixelHeight = Math.round(cssHeight * dpr);

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  return { width: cssWidth, height: cssHeight };
}

function drawArchiveSample(
  video: HTMLVideoElement | null,
  canvas: HTMLCanvasElement | null,
  sample: AngleSample | null,
  allSamples: AngleSample[]
) {
  if (!video || !canvas) return;

  const displaySize = syncArchiveCanvasSize(video, canvas);
  const ctx = canvas.getContext("2d");

  if (!displaySize || !ctx) return;

  ctx.clearRect(0, 0, displaySize.width, displaySize.height);

  if (!sample) return;

  const pixelSourceSize = detectPixelCoordinateSourceSize(video, allSamples);
  const pts = Object.values(sample.kps);

  pts.forEach((pt) => {
    if (!pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) return;

    const drawX = pointLooksNormalized(pt)
      ? pt.x * displaySize.width
      : pixelSourceSize
      ? (pt.x / pixelSourceSize.width) * displaySize.width
      : pt.x;

    const drawY = pointLooksNormalized(pt)
      ? pt.y * displaySize.height
      : pixelSourceSize
      ? (pt.y / pixelSourceSize.height) * displaySize.height
      : pt.y;

    if (
      drawX < -20 ||
      drawY < -20 ||
      drawX > displaySize.width + 20 ||
      drawY > displaySize.height + 20
    ) {
      return;
    }

    ctx.beginPath();
    ctx.arc(drawX, drawY, 6, 0, 2 * Math.PI);
    ctx.fillStyle = "red";
    ctx.fill();
  });
}


function getArchiveCorrectionMs(video: HTMLVideoElement) {
  const pcCorrectionMs = -200;

  const isPortraitVideo =
    video.videoWidth > 0 &&
    video.videoHeight > 0 &&
    video.videoHeight > video.videoWidth;

  const phoneExtraCorrectionMs = isPortraitVideo ? 300 : 0;

  return pcCorrectionMs + phoneExtraCorrectionMs;
}

function ArchiveView({ setPage }: ArchiveViewProps) {

  const archiveVideoRef = useRef<HTMLVideoElement | null>(null);
  const archiveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [archiveSessions, setArchiveSessions] = useState<SessionRow[]>([]);
  const [isArchiveLoading, setIsArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState("");

  const [sportFilter, setSportFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [selectedSession, setSelectedSession] = useState<SessionRow | null>(
    null
  );
  const [selectedVideoUrl, setSelectedVideoUrl] = useState("");
  const [selectedSamples, setSelectedSamples] = useState<AngleSample[]>([]);

  const [, setCurrentPlaybackTimeMs] = useState(0);
  const [archiveDurationSeconds, setArchiveDurationSeconds] = useState(0);
  const [archiveCurrentSeconds, setArchiveCurrentSeconds] = useState(0);
  const [isArchivePlaying, setIsArchivePlaying] = useState(false);

  async function openArchiveSession(session: SessionRow) {
    setSelectedSession(session);
    setSelectedVideoUrl("");
    setSelectedSamples([]);
    setArchiveError("");
    setCurrentPlaybackTimeMs(0);
    setArchiveCurrentSeconds(0);
    setArchiveDurationSeconds(0);
    setIsArchivePlaying(false);

    try {
      if (session.video_path) {
        const { data: signedData, error: signedError } = await supabase.storage
          .from("videos")
          .createSignedUrl(session.video_path, 3600);

        if (signedError) throw signedError;

        setSelectedVideoUrl(signedData.signedUrl);
      }

      const { data: sampleData, error: sampleError } = await supabase
        .from("samples")
        .select("*")
        .eq("session_id", session.session_id)
        .order("t_ms", { ascending: true });

      if (sampleError) throw sampleError;

     

      const rawSamples: AngleSample[] = ((sampleData as SampleRow[] | null) ?? []).map(
        (row) => ({
          t_ms: row.t_ms,
          leftKnee: row.left_knee,
          rightKnee: row.right_knee,
          leftHip: row.left_hip,
          rightHip: row.right_hip,
          leftShoulder: row.left_shoulder,
          rightShoulder: row.right_shoulder,
          kps: row.kps,
        })
      );

      setSelectedSamples(rawSamples);

      
    } catch (err: any) {
      console.error(err);
      setArchiveError(err?.message ?? "Failed to open archive session.");
    }
  }

  async function loadArchive() {
    setIsArchiveLoading(true);
    setArchiveError("");

    try {
      const userResult = await supabase.auth.getUser();
      const user = userResult.data.user;

      if (!user) {
        setArchiveError("Not logged in.");
        setArchiveSessions([]);
        return;
      }

      const { data, error } = await supabase
        .from("sessions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const sessions = data ?? [];
      setArchiveSessions(sessions);

      if (sessions.length > 0) {
        await openArchiveSession(sessions[0]);
      } else {
        setSelectedSession(null);
        setSelectedVideoUrl("");
        setSelectedSamples([]);
      }
    } catch (err: any) {
      console.error(err);
      setArchiveError(err?.message ?? "Failed to load archive.");
    } finally {
      setIsArchiveLoading(false);
    }
  }

  async function deleteSession(session: SessionRow) {

    const { error: saErr } = await supabase
        .from('samples')
        .delete()
        .eq('session_id', session.session_id)

    if (saErr) {
        alert('Could not delete samples.');
        console.error("Could not delete samples.", saErr);
        return;
    }

    if (session.video_path) {
        const { error: vErr } = await supabase
            .storage
            .from('videos')
            .remove([session.video_path])

        if (vErr) {
            alert('Could not delete video.');
            console.error("Could not delete video.", vErr);
            return;

        }
    }
    const { error: seErr } = await supabase
        .from('sessions')
        .delete()
        .eq('session_id', session.session_id)

    if (seErr) {
        alert('Could not delete session row.');
        console.error("Could not delete session row.", seErr);
        return;
    }
    
}

  useEffect(() => {
    loadArchive();
  }, []);


  useEffect(() => {
    const video = archiveVideoRef.current;
    if (!video) return;

    let rafId = 0;
    let frameCallbackId = 0;
    let resizeObserver: ResizeObserver | null = null;

    const renderOverlay = (mediaTimeMs?: number) => {
      const baseMs =
        mediaTimeMs !== undefined ? mediaTimeMs : video.currentTime * 1000;

      const correctionMs = getArchiveCorrectionMs(video);
      const tMs = Math.max(0, baseMs + correctionMs);

      setCurrentPlaybackTimeMs(tMs);
      setArchiveCurrentSeconds(video.currentTime);

      const sample = getNearestSample(selectedSamples, tMs);
      drawArchiveSample(video, archiveCanvasRef.current, sample, selectedSamples);
    };

    const scheduleNextFrame = () => {
      const anyVideo = video as HTMLVideoElement & {
        requestVideoFrameCallback?: (
          callback: (
            now: number,
            metadata: { mediaTime?: number }
          ) => void
        ) => number;
        cancelVideoFrameCallback?: (handle: number) => void;
      };

      if (typeof anyVideo.requestVideoFrameCallback === "function") {
        frameCallbackId = anyVideo.requestVideoFrameCallback(
          (_now, metadata) => {
            renderOverlay(
              metadata.mediaTime !== undefined
                ? metadata.mediaTime * 1000
                : undefined
            );

            if (!video.paused && !video.ended) {
              scheduleNextFrame();
            }
          }
        );
      } else {
        rafId = requestAnimationFrame(() => {
          renderOverlay();

          if (!video.paused && !video.ended) {
            scheduleNextFrame();
          }
        });
      }
    };

    const cancelScheduled = () => {
      cancelAnimationFrame(rafId);

      const anyVideo = video as HTMLVideoElement & {
        cancelVideoFrameCallback?: (handle: number) => void;
      };

      if (
        frameCallbackId &&
        typeof anyVideo.cancelVideoFrameCallback === "function"
      ) {
        anyVideo.cancelVideoFrameCallback(frameCallbackId);
      }

      frameCallbackId = 0;
      rafId = 0;
    };

    const handleLoaded = () => {
      setArchiveDurationSeconds(
        Number.isFinite(video.duration) ? video.duration : 0
      );
      setArchiveCurrentSeconds(video.currentTime);
      renderOverlay();
    };

    const handlePlay = () => {
      setIsArchivePlaying(true);
      cancelScheduled();
      renderOverlay();
      scheduleNextFrame();
    };

    const handlePause = () => {
      setIsArchivePlaying(false);
      cancelScheduled();
      renderOverlay();
    };

    const handleSeeked = () => {
      setArchiveCurrentSeconds(video.currentTime);
      renderOverlay();
    };

    const handleEnded = () => {
      setIsArchivePlaying(false);
      cancelScheduled();
      renderOverlay();
    };

    const handleTimeUpdate = () => {
      setArchiveCurrentSeconds(video.currentTime);
      renderOverlay();
    };

    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => renderOverlay());
      resizeObserver.observe(video);
    }

    window.addEventListener("resize", handleLoaded);

    video.addEventListener("loadedmetadata", handleLoaded);
    video.addEventListener("loadeddata", handleLoaded);
    video.addEventListener("durationchange", handleLoaded);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("seeked", handleSeeked);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("timeupdate", handleTimeUpdate);

    renderOverlay();

    return () => {
      cancelScheduled();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", handleLoaded);
      video.removeEventListener("loadedmetadata", handleLoaded);
      video.removeEventListener("loadeddata", handleLoaded);
      video.removeEventListener("durationchange", handleLoaded);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("seeked", handleSeeked);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("timeupdate", handleTimeUpdate);
    };
  }, [selectedVideoUrl, selectedSamples]);

  async function toggleArchivePlayback() {
    const video = archiveVideoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      await video.play();
    } else {
      video.pause();
    }
  }

  function seekArchiveVideo(seconds: number) {
    const video = archiveVideoRef.current;
    if (!video) return;

    video.currentTime = seconds;
    setArchiveCurrentSeconds(seconds);

    const tMs = Math.max(0, seconds * 1000 + getArchiveCorrectionMs(video));

    const sample = getNearestSample(selectedSamples, tMs);
    drawArchiveSample(video, archiveCanvasRef.current, sample, selectedSamples);
  }

  const kneeChartData = selectedSamples.map((s) => ({
    t_ms: s.t_ms,
    leftKnee: s.leftKnee,
    rightKnee: s.rightKnee,
  }));

  const filteredSessions = archiveSessions.filter((session) => {
    const matchesSport =
      sportFilter === "" ||
      session.sport.toLowerCase().includes(sportFilter.toLowerCase());

    const matchesDate =
      dateFilter === "" || session.created_at.startsWith(dateFilter);

    return matchesSport && matchesDate;
  });

  useEffect(() => {
    if (filteredSessions.length === 0) {
      setSelectedSession(null);
      setSelectedVideoUrl("");
      setSelectedSamples([]);
      setCurrentPlaybackTimeMs(0);
      drawArchiveSample(archiveVideoRef.current, archiveCanvasRef.current, null, []);
      return;
    }

    const selectedStillVisible = filteredSessions.some(
      (session) => session.session_id === selectedSession?.session_id
    );

    if (!selectedStillVisible) {
      openArchiveSession(filteredSessions[0]);
    }
  }, [sportFilter, dateFilter]);

  return (
    <>
      <h1 className="app-title">Archive</h1>
      <p className="app-subtitle">Review your saved recording sessions.</p>

      <div className="archive-topbar">
        <button
          className="btn btn-secondary"
          onClick={() => setPage("tracker")}
        >
          Back to Pose Tracker
        </button>

        <button className="btn btn-secondary" onClick={loadArchive}>
          Refresh
        </button>
      </div>

      {isArchiveLoading && <p>Loading archive...</p>}
      {archiveError && <p className="error-text">Error: {archiveError}</p>}

      {!isArchiveLoading && !archiveError && (
        <div className="archive-layout">
          <div className="archive-left card">
            <h2 className="section-title">Sessions</h2>

            <div className="archive-filters">
              <input
                className="archive-filter-input"
                type="text"
                value={sportFilter}
                onChange={(e) => setSportFilter(e.target.value)}
                placeholder="Filter by sport"
              />

              <input
                className="archive-filter-input"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSportFilter(sportFilter)}
              >
                Search
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                disabled={!sportFilter && !dateFilter}
                onClick={() => {
                  setSportFilter("");
                  setDateFilter("");
                }}
              >
                Clear
              </button>
            </div>

            {archiveSessions.length === 0 ? (
              <p>No saved sessions yet.</p>
            ) : filteredSessions.length === 0 ? (
              <p className="muted-text">No results for these filters.</p>
            ) : (
              <div className="session-list">
                {filteredSessions.map((session) => {
                  const isSelected =
                    selectedSession?.session_id === session.session_id;

                  return (
                    <div
                      key={session.session_id}
                      onClick={() => openArchiveSession(session)}
                      className={
                        isSelected ? "session-card selected" : "session-card"
                      }
                    >
                      <div>
                        <strong>Date:</strong> {formatDate(session.created_at)}
                      </div>
                      <div>
                        <strong>Sport:</strong> {session.sport}
                      </div>
                      <div>
                        <strong>Duration:</strong>{" "}
                        {formatDuration(session.duration_ms)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="archive-right card">
            {selectedSession ? (
              <>
                <h2 className="section-title">Session Details</h2>

                <div className="button-row">
                  <button
                    className="btn btn-secondary"
                    disabled={!selectedVideoUrl}
                    onClick={() =>
                      downloadVideoFile(
                        `pose-session-${selectedSession.session_id}.webm`,
                        selectedVideoUrl
                      )
                    }
                  >
                    Download Video
                  </button>

                  <button
                    className="btn btn-secondary"
                    disabled={selectedSamples.length === 0}
                    onClick={() =>
                      exportSessionAsJson(selectedSession, selectedSamples)
                    }
                  >
                    Download JSON
                  </button>

                  <button
                    className="btn btn-secondary"
                    disabled={selectedSamples.length === 0}
                    onClick={() =>
                      exportSamplesAsCsv(selectedSession, selectedSamples)
                    }
                  >
                    Download CSV
                  </button>

                  <button
                    className="btn btn-secondary"
                    disabled={!selectedSession}
                    onClick={async () => {
                      if (!selectedSession) return;

                      const confirmed = window.confirm(
                        "Are you sure you want to delete this session? This will delete the video and all saved pose samples."
                      );

                      if (!confirmed) return;

                      try {
                        await deleteSession(selectedSession);

                        setArchiveSessions((oldSessions) =>
                          oldSessions.filter(
                            (session) => session.session_id !== selectedSession.session_id
                          )
                        );

                        setSelectedSession(null);
                        setSelectedSamples([]);
                      } catch (error) {
                        console.error("Could not delete session.", error);
                        alert("Could not delete session.");
                      }
                    }}
                  >
                    Delete Session
                  </button>
                </div>

                <div className="detail-row">
                  <strong>Date:</strong> {formatDate(selectedSession.created_at)}
                </div>
                <div className="detail-row">
                  <strong>Sport:</strong> {selectedSession.sport}
                </div>
                <div className="detail-row">
                  <strong>Duration:</strong>{" "}
                  {formatDuration(selectedSession.duration_ms)}
                </div>
                <div className="detail-row">
                  <strong>Session ID:</strong> {selectedSession.session_id}
                </div>
                <div className="detail-row">
                  <strong>Samples:</strong> {selectedSamples.length}
                </div>
                               
                {selectedVideoUrl ? (
                  <div className="archive-video-wrap">
                    <div className="archive-video-stage">
                      <video
                        ref={archiveVideoRef}
                        src={selectedVideoUrl}
                        className="archive-video"
                        playsInline
                        preload="metadata"
                        disablePictureInPicture
                        controlsList="nofullscreen nodownload noremoteplayback"
                      />

                      <canvas
                        ref={archiveCanvasRef}
                        className="archive-canvas"
                      />
                    </div>

                    <div className="archive-player-controls">
                      <button
                        type="button"
                        className="btn btn-secondary archive-play-button"
                        onClick={toggleArchivePlayback}
                      >
                        {isArchivePlaying ? "Pause" : "Play"}
                      </button>

                      <input
                        className="archive-progress"
                        type="range"
                        min="0"
                        max={archiveDurationSeconds || 0}
                        step="0.01"
                        value={Math.min(
                          archiveCurrentSeconds,
                          archiveDurationSeconds || archiveCurrentSeconds
                        )}
                        onChange={(e) =>
                          seekArchiveVideo(Number(e.target.value))
                        }
                        aria-label="Archive video progress"
                      />

                      <span className="archive-time">
                        {formatPlaybackTime(archiveCurrentSeconds)} /{" "}
                        {formatPlaybackTime(archiveDurationSeconds)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p>No video available.</p>
                )}

                {kneeChartData.length > 0 && (
                  <SimpleAngleChart data={kneeChartData} />
                )}
              </>
            ) : (
              <>
                <h2 className="section-title">Session Details</h2>
                <p>Select a session from the left.</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default ArchiveView;