import { useEffect } from "react";
import * as poseDetection from "@tensorflow-models/pose-detection";
import * as tf from "@tensorflow/tfjs";

type UsePoseModelParams = {
  detectorRef: React.RefObject<poseDetection.PoseDetector | null>;
  setIsModelReady: React.Dispatch<React.SetStateAction<boolean>>;
};

export function usePoseModel({
  detectorRef,
  setIsModelReady,
}: UsePoseModelParams) {
  useEffect(() => {
    async function loadModel() {
      await tf.setBackend("webgl");
      await tf.ready();

      detectorRef.current = await poseDetection.createDetector(
        poseDetection.SupportedModels.MoveNet
      );

      setIsModelReady(true);
    }

    loadModel();
  }, [detectorRef, setIsModelReady]);
}