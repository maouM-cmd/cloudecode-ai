import '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

export interface ScanResult {
  className: string;
  stats: {
    hp: number;
    atk: number;
    def: number;
    spd: number;
  };
  skill: string;
}

export class Scanner {
  private model: cocoSsd.ObjectDetection | null = null;

  public async init() {
    this.model = await cocoSsd.load();
  }

  public async scan(element: HTMLVideoElement | HTMLImageElement): Promise<ScanResult | null> {
    if (!this.model) return null;

    const predictions = await this.model.detect(element);
    
    if (predictions.length === 0) {
      return null;
    }

    const bestPrediction = predictions.reduce((prev, current) => 
      (prev.score > current.score) ? prev : current
    );

    return this.generateStats(bestPrediction);
  }

  private generateStats(prediction: cocoSsd.DetectedObject): ScanResult {
    const seedStr = prediction.class + prediction.bbox.join(',') + prediction.score.toString();
    let seed = 0;
    for (let i = 0; i < seedStr.length; i++) {
      seed = ((seed << 5) - seed) + seedStr.charCodeAt(i);
      seed |= 0;
    }
    
    const hash = (offset: number) => Math.abs(Math.sin(seed + offset)) * 100;

    const hp = Math.floor(hash(1) * 0.8 + 20); 
    const atk = Math.floor(hash(2) * 0.9 + 10); 
    const def = Math.floor(hash(3) * 0.9 + 10);
    const spd = Math.floor(hash(4) * 0.9 + 10);

    const skills = [
      "OVERCLOCK DRIVE", "PLASMA SHIELD", "QUANTUM BURST", 
      "NANITE REPAIR", "STEALTH CLOAK", "GRAVITY BOMB", 
      "NEURAL HACK", "KINETIC STRIKE", "BEAM MAGNUM", "FUNNEL SWARM"
    ];
    const skillIndex = Math.floor(Math.abs(Math.sin(seed + 5)) * skills.length);

    return {
      className: prediction.class.toUpperCase(),
      stats: { hp, atk, def, spd },
      skill: skills[skillIndex]
    };
  }
}
