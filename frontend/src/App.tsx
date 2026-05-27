import { useEffect, useRef, useState } from "react";
import * as poseDetection from "@tensorflow-models/pose-detection";
import "@tensorflow/tfjs-backend-webgl";

import "./index.css";
import ArchiveView from "./ArchiveView";
import TrackerView from "./TrackerView";
import { usePoseTracking } from "./usePoseTracking";
import { usePoseModel } from "./usePoseModel";
import { useRecording } from "./useRecording";

import type { AngleSample } from "./types";

function App() {
  const [page, setPage] = useState<"tracker" | "archive">("tracker");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<poseDetection.PoseDetector | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const currentSessionIdRef = useRef<string>("");
  const lastRecordedVideoRef = useRef<Blob | null>(null);
  const isRecordingRef = useRef(false);

  const recordingStartVideoTimeRef = useRef<number>(0);
  const recordingStartMsRef = useRef<number>(0);

  const samplesRef = useRef<AngleSample[]>([]);
  const lastSampleRef = useRef(0);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isModelReady, setIsModelReady] = useState(false);

  const [leftKnee, setLeftKnee] = useState<number | null>(null);
  const [rightKnee, setRightKnee] = useState<number | null>(null);
  const [leftHip, setLeftHip] = useState<number | null>(null);
  const [rightHip, setRightHip] = useState<number | null>(null);
  const [leftShoulder, setLeftShoulder] = useState<number | null>(null);
  const [rightShoulder, setRightShoulder] = useState<number | null>(null);

  const [samples, setSamples] = useState<AngleSample[]>([]);

  const [consentAccepted, setConsentAccepted] = useState<boolean>(() => {
    return localStorage.getItem("poseTrackerConsent") === "true";
  });

  const [showConsentUI, setShowConsentUI] = useState(() => {
    return localStorage.getItem("poseTrackerConsent") !== "true";
  });

  useEffect(() => {
    localStorage.setItem("poseTrackerConsent", String(consentAccepted));
  }, [consentAccepted]);


  async function startCamera() {
    if (!consentAccepted) {
      alert("Please accept the consent before using the camera.");
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 },
      audio: false,
    });

    streamRef.current = stream;

    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
    }

    setIsCameraOn(true);
    setSamples([]);
    samplesRef.current = [];
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCameraOn(false);
  }

  usePoseModel({
    detectorRef,
    setIsModelReady,
  });

  const {
    isRecording,
    isSaving,
    startRecording,
    stopRecording,
  } = useRecording({
    streamRef,
    videoRef,
    mediaRecorderRef,
    recordedChunksRef,
    currentSessionIdRef,
    lastRecordedVideoRef,
    isRecordingRef,
    recordingStartVideoTimeRef,
    recordingStartMsRef,
    samplesRef,
    lastSampleRef,
    consentAccepted,
    setSamples,
  });

  usePoseTracking({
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
  });

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const syncLiveCanvas = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    };

    video.addEventListener("loadedmetadata", syncLiveCanvas);
    video.addEventListener("loadeddata", syncLiveCanvas);

    return () => {
      video.removeEventListener("loadedmetadata", syncLiveCanvas);
      video.removeEventListener("loadeddata", syncLiveCanvas);
    };
  }, [isCameraOn]);

  const trackerProps = {
    state: {
      isModelReady,
      showConsentUI,
      consentAccepted,
      isCameraOn,
      isRecording,
      isSaving,
      samples,
      leftKnee,
      rightKnee,
      leftHip,
      rightHip,
      leftShoulder,
      rightShoulder,
    },
    refs: {
      videoRef,
      canvasRef,
    },
    actions: {
      setConsentAccepted,
      setShowConsentUI,
      setPage,
      startCamera,
      stopCamera,
      startRecording,
      stopRecording,
    },
  };

  return (
    <div className="app-page">
      {page === "tracker" ? (
        <TrackerView {...trackerProps} />
      ) : (
        <ArchiveView setPage={setPage} />
      )}
    </div>
  );
}

export default App;
