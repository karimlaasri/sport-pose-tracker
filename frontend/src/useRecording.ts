import { useState } from "react";
import { supabase } from "./supabaseClient";
import type { AngleSample } from "./types";

type UseRecordingParams = {
  streamRef: React.RefObject<MediaStream | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  mediaRecorderRef: React.RefObject<MediaRecorder | null>;
  recordedChunksRef: React.RefObject<Blob[]>;
  currentSessionIdRef: React.RefObject<string>;
  lastRecordedVideoRef: React.RefObject<Blob | null>;
  isRecordingRef: React.RefObject<boolean>;
  recordingStartVideoTimeRef: React.RefObject<number>;
  recordingStartMsRef: React.RefObject<number>;
  samplesRef: React.RefObject<AngleSample[]>;
  lastSampleRef: React.RefObject<number>;
  consentAccepted: boolean;
  setSamples: React.Dispatch<React.SetStateAction<AngleSample[]>>;
};

export function useRecording({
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
}: UseRecordingParams) {
  const [isRecording, setIsRecording] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasRecordedVideo, setHasRecordedVideo] = useState(false);

  const getSignedUploadUrl = async (sid: string) => {
    const sessionResult = await supabase.auth.getSession();
    const accessToken = sessionResult.data.session?.access_token;

    if (!accessToken) {
      throw new Error("Missing Supabase access token. Please log in again.");
    }

    const response = await fetch("/api/getUploadUrl", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ sessionId: sid }),
    });

    const rawBody = await response.text();
    let body: any = null;

    try {
      body = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      body = null;
    }

    if (!response.ok) {
      throw new Error(
        body?.error ??
          `Failed to get signed upload URL. HTTP ${response.status} ${response.statusText}`
      );
    }

    if (!body?.path || !body?.token) {
      throw new Error("Backend returned an invalid signed upload URL response.");
    }

    return body as { path: string; signedUrl: string; token: string };
  };

  async function startRecording() {
    if (!streamRef.current) return;

    if (!consentAccepted) {
      alert("Please accept the consent before recording.");
      return;
    }

    const userResult = await supabase.auth.getUser();
    const user = userResult.data.user;

    if (!user) {
      alert("Not logged in");
      return;
    }

    const sid = crypto.randomUUID();
    currentSessionIdRef.current = sid;

    recordedChunksRef.current = [];
    lastRecordedVideoRef.current = null;
    setHasRecordedVideo(false);

    let recorder: MediaRecorder;
    try {
      const preferredMimeTypes = [
        "video/webm; codecs=vp9",
        "video/webm; codecs=vp8",
        "video/webm",
      ];

      const supportedMimeType = preferredMimeTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      recorder = supportedMimeType
        ? new MediaRecorder(streamRef.current, { mimeType: supportedMimeType })
        : new MediaRecorder(streamRef.current);
    } catch (err: any) {
      console.error("MediaRecorder setup failed", err);
      alert(
        "Recording is not supported by this browser: " +
          (err?.message ?? "unknown error")
      );
      return;
    }

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    // The real recording clock starts here. The pose hook uses this same
    // performance clock to create t_ms, so Archive can match sample.t_ms with
    // video.currentTime * 1000 without the stale separate-sampler drift.
    recorder.onstart = () => {
      setSamples([]);
      samplesRef.current = [];
      lastSampleRef.current = 0;
      recordingStartMsRef.current = performance.now();
      recordingStartVideoTimeRef.current = videoRef.current?.currentTime ?? 0;
      isRecordingRef.current = true;
    };

    recorder.onstop = async () => {
      // Freeze the sample collector first, then save exactly what was collected.
      isRecordingRef.current = false;
      setSamples([...samplesRef.current]);
      setIsSaving(true);

      try {
        const recordingMimeType = recorder.mimeType || "video/webm";
        const blob = new Blob(recordedChunksRef.current, {
          type: recordingMimeType,
        });

        lastRecordedVideoRef.current = blob;
        setHasRecordedVideo(true);

        const durationMs = Math.round(
          performance.now() - recordingStartMsRef.current
        );

        if (blob.size === 0) {
          throw new Error("Recorded video blob is empty.");
        }
        const uploadData = await getSignedUploadUrl(sid);
        const videoPath = uploadData.path;

        const { error: upErr } = await supabase.storage
          .from("videos")
          .uploadToSignedUrl(videoPath, uploadData.token, blob, {
            contentType: recordingMimeType,
          });

        if (upErr) throw upErr;

        const { error: sErr } = await supabase.from("sessions").insert({
          session_id: sid,
          created_at: new Date().toISOString(),
          sport: "squat",
          fps_target: 30,
          consent_accepted: true,
          user_id: user.id,
          user_name: user.email,
          duration_ms: durationMs,
          video_path: videoPath,
        });

        if (sErr) throw sErr;

        console.log("C) session insert OK");

        const rows = samplesRef.current.map((s) => ({
          session_id: sid,
          user_id: user.id,
          t_ms: s.t_ms,
          left_knee: s.leftKnee,
          right_knee: s.rightKnee,
          left_hip: s.leftHip,
          right_hip: s.rightHip,
          left_shoulder: s.leftShoulder,
          right_shoulder: s.rightShoulder,
          kps: s.kps,
        }));

        console.log("B) samples insert start", rows.length);

        let sampleInsertError: string | null = null;

        if (rows.length > 0) {
          const chunkSize = 250;

          for (let i = 0; i < rows.length; i += chunkSize) {
            const chunk = rows.slice(i, i + chunkSize);
            const { error: aErr } = await supabase.from("samples").insert(chunk);

            if (aErr) {
              sampleInsertError = aErr.message;
              break;
            }
          }
        }
       
        if (sampleInsertError) {
          alert(`Video saved, but pose samples failed: ${sampleInsertError}`);
        } else if (rows.length === 0) {
          alert(
            "Video saved, but no pose samples were collected. Check console DEBUG logs."
          );
        } else {
          alert("Saved to Supabase!");
        }
      } catch (err: any) {
        alert("Save failed: " + (err?.message ?? "unknown error"));
      } finally {
        setIsSaving(false);
      }
    };

    try {
      recorder.start();
    } catch (err: any) {
      isRecordingRef.current = false;
      console.error("MediaRecorder start failed", err);
      alert("Recording failed to start: " + (err?.message ?? "unknown error"));
      return;
    }

    mediaRecorderRef.current = recorder;
    setIsRecording(true);
  }

  function stopRecording() {
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setIsRecording(false);
  }

  return {
    isRecording,
    isSaving,
    hasRecordedVideo,
    startRecording,
    stopRecording,
  };
}
