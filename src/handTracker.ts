// Use global handPoseDetection loaded from CDN to bypass Vite bundler issues
declare const handPoseDetection: any;

export interface HandState {
  x: number; // -1 to 1 (left to right)
  y: number; // -1 to 1 (bottom to top)
  isPunching: boolean;
}

export class HandTracker {
  private detector: any = null;

  public async init() {
    // MediaPipe hands through TFJS runtime
    const model = handPoseDetection.SupportedModels.MediaPipeHands;
    const detectorConfig = {
      runtime: 'tfjs',
      modelType: 'lite',
      maxHands: 1
    };
    
    this.detector = await handPoseDetection.createDetector(model, detectorConfig);
  }

  public async detect(video: HTMLVideoElement): Promise<HandState | null> {
    if (!this.detector || video.readyState < 2) return null;

    try {
      const hands = await this.detector.estimateHands(video, { flipHorizontal: false });
      
      if (hands.length === 0) return null;

      const hand = hands[0];
      
      const centerPoint = hand.keypoints[9];
      
      const nx = (centerPoint.x / video.videoWidth) * 2 - 1; 
      const ny = -((centerPoint.y / video.videoHeight) * 2 - 1);

      const wrist = hand.keypoints[0];
      const middleTip = hand.keypoints[12];
      const dist = Math.hypot(wrist.x - middleTip.x, wrist.y - middleTip.y);
      
      const baseDist = Math.hypot(wrist.x - centerPoint.x, wrist.y - centerPoint.y);
      
      const isPunching = (dist / baseDist) < 1.2;

      return {
        x: nx,
        y: ny,
        isPunching
      };
    } catch (e) {
      console.warn('Hand tracking error:', e);
      return null;
    }
  }
}
