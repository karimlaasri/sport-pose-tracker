import { useEffect } from "react";
import * as poseDetection from "@tensorflow-models/pose-detection";
import { angleDeg, isGood, p, ptOrNull } from "./poseMath";
import type { AngleSample } from "./types";

type UsePoseTrackingParams = {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  detectorRef: React.RefObject<poseDetection.PoseDetector | null>;
  isCameraOn: boolean;
  isRecording: boolean;
  isRecordingRef: React.RefObject<boolean>;
  lastSampleRef: React.RefObject<number>;
  samplesRef: React.RefObject<AngleSample[]>;
  recordingStartMsRef: React.RefObject<number>;
  setLeftKnee: React.Dispatch<React.SetStateAction<number | null>>;
  setRightKnee: React.Dispatch<React.SetStateAction<number | null>>;
  setLeftHip: React.Dispatch<React.SetStateAction<number | null>>;
  setRightHip: React.Dispatch<React.SetStateAction<number | null>>;
  setLeftShoulder: React.Dispatch<React.SetStateAction<number | null>>;
  setRightShoulder: React.Dispatch<React.SetStateAction<number | null>>;
  setSamples: React.Dispatch<React.SetStateAction<AngleSample[]>>;
};

export function usePoseTracking({
  videoRef,
  canvasRef,
  detectorRef,
  isCameraOn,
  isRecording,
  isRecordingRef,
  lastSampleRef,
  samplesRef,
  recordingStartMsRef,
  setLeftKnee,
  setRightKnee,
  setLeftHip,
  setRightHip,
  setLeftShoulder,
  setRightShoulder,
  setSamples,
}: UsePoseTrackingParams) {
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const detector = detectorRef.current;

    if (!video || !canvas || !detector || !isCameraOn) return;

    let rafId = 0;
    let frameCallbackId = 0;
    let stopped = false;

    const runDetection = async (frameNowMs?: number) => {
      if (
        stopped ||
        !videoRef.current ||
        !canvasRef.current ||
        !detectorRef.current
      ) {
        return;
      }

      const poses = await detectorRef.current.estimatePoses(videoRef.current);
      const ctx = canvasRef.current.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);

      poses.forEach((pose) => {
        const byName = (name: string) =>
          pose.keypoints.find((k) => k.name === name);

        const lHip = byName("left_hip");
        const lKnee = byName("left_knee");
        const lAnkle = byName("left_ankle");

        const rHip = byName("right_hip");
        const rKnee = byName("right_knee");
        const rAnkle = byName("right_ankle");

        const lShoulder = byName("left_shoulder");
        const rShoulder = byName("right_shoulder");
        const lElbow = byName("left_elbow");
        const rElbow = byName("right_elbow");
        const lWrist = byName("left_wrist");
        const rWrist = byName("right_wrist");

        const lk =
          isGood(lHip) && isGood(lKnee) && isGood(lAnkle)
            ? angleDeg(p(lHip), p(lKnee), p(lAnkle))
            : null;

        const rk =
          isGood(rHip) && isGood(rKnee) && isGood(rAnkle)
            ? angleDeg(p(rHip), p(rKnee), p(rAnkle))
            : null;

        const lh =
          isGood(lShoulder) && isGood(lHip) && isGood(lKnee)
            ? angleDeg(p(lShoulder), p(lHip), p(lKnee))
            : null;

        const rh =
          isGood(rShoulder) && isGood(rHip) && isGood(rKnee)
            ? angleDeg(p(rShoulder), p(rHip), p(rKnee))
            : null;

        const ls =
          isGood(lElbow) && isGood(lShoulder) && isGood(lHip)
            ? angleDeg(p(lElbow), p(lShoulder), p(lHip))
            : null;

        const rs =
          isGood(rElbow) && isGood(rShoulder) && isGood(rHip)
            ? angleDeg(p(rElbow), p(rShoulder), p(rHip))
            : null;

        const roundedSample: AngleSample = {
          t_ms: 0,
          leftKnee: lk !== null ? Math.round(lk) : null,
          rightKnee: rk !== null ? Math.round(rk) : null,
          leftHip: lh !== null ? Math.round(lh) : null,
          rightHip: rh !== null ? Math.round(rh) : null,
          leftShoulder: ls !== null ? Math.round(ls) : null,
          rightShoulder: rs !== null ? Math.round(rs) : null,
          kps: {
            leftHip: ptOrNull(lHip),
            rightHip: ptOrNull(rHip),
            leftKnee: ptOrNull(lKnee),
            rightKnee: ptOrNull(rKnee),
            leftAnkle: ptOrNull(lAnkle),
            rightAnkle: ptOrNull(rAnkle),
            leftShoulder: ptOrNull(lShoulder),
            rightShoulder: ptOrNull(rShoulder),
            leftElbow: ptOrNull(lElbow),
            rightElbow: ptOrNull(rElbow),
            leftWrist: ptOrNull(lWrist),
            rightWrist: ptOrNull(rWrist),
          },
        };

        setLeftKnee(roundedSample.leftKnee);
        setRightKnee(roundedSample.rightKnee);
        setLeftHip(roundedSample.leftHip);
        setRightHip(roundedSample.rightHip);
        setLeftShoulder(roundedSample.leftShoulder);
        setRightShoulder(roundedSample.rightShoulder);

        const sampleInterval = 1000 / 30;

        const currentRecordingTimeMs = Math.round(
          (frameNowMs ?? performance.now()) - recordingStartMsRef.current
        );

        if (
          isRecordingRef.current &&
          currentRecordingTimeMs >= 0 &&
          currentRecordingTimeMs - lastSampleRef.current >= sampleInterval
        ) {
          lastSampleRef.current = currentRecordingTimeMs;

          const sample: AngleSample = {
            ...roundedSample,
            t_ms: currentRecordingTimeMs,
          };

          samplesRef.current.push(sample);

          if (samplesRef.current.length % 5 === 0) {
            setSamples([...samplesRef.current]);
          }
        }

        pose.keypoints.forEach((kp) => {
          if (kp.score && kp.score > 0.4) {
            ctx.beginPath();
            ctx.arc(kp.x, kp.y, 8, 0, 2 * Math.PI);
            ctx.fillStyle = "red";
            ctx.fill();
          }
        });
      });
    };

    const scheduleNext = () => {
      if (stopped) return;

      const anyVideo = videoRef.current as HTMLVideoElement & {
        requestVideoFrameCallback?: (
          callback: (now: number, metadata: { mediaTime?: number }) => void
        ) => number;
        cancelVideoFrameCallback?: (handle: number) => void;
      };

      if (
        anyVideo &&
        typeof anyVideo.requestVideoFrameCallback === "function"
      ) {
        frameCallbackId = anyVideo.requestVideoFrameCallback(async (now) => {
          await runDetection(now);
          scheduleNext();
        });
      } else {
        rafId = requestAnimationFrame(async (now) => {
          await runDetection(now);
          scheduleNext();
        });
      }
    };

    scheduleNext();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);

      const anyVideo = videoRef.current as HTMLVideoElement & {
        cancelVideoFrameCallback?: (handle: number) => void;
      };

      if (
        frameCallbackId &&
        anyVideo &&
        typeof anyVideo.cancelVideoFrameCallback === "function"
      ) {
        anyVideo.cancelVideoFrameCallback(frameCallbackId);
      }
    };
  }, [
    videoRef,
    canvasRef,
    detectorRef,
    isCameraOn,
    isRecording,
    isRecordingRef,
    lastSampleRef,
    samplesRef,
    recordingStartMsRef,
    setLeftKnee,
    setRightKnee,
    setLeftHip,
    setRightHip,
    setLeftShoulder,
    setRightShoulder,
    setSamples,
  ]);
}
