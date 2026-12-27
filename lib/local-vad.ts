export type VADCallback = (speaking: boolean) => void;

export class EnergyVAD {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private rafId: number | null = null;
  private threshold: number;
  private callback: VADCallback;
  private speaking = false;
  private silenceFrames = 0;
  private readonly SILENCE_THRESHOLD_FRAMES = 30; // ~0.5s at 60fps

  constructor(threshold = 0.015, callback: VADCallback) {
    this.threshold = threshold;
    this.callback = callback;
  }

  async start(stream: MediaStream): Promise<void> {
    this.audioContext = new AudioContext();
    try {
      await this.audioContext.audioWorklet.addModule("/vad-worklet.js");
      this.source = this.audioContext.createMediaStreamSource(stream);
      const worklet = new AudioWorkletNode(this.audioContext, "vad-processor");
      worklet.port.onmessage = (e) => {
        if (e.data.speaking && !this.speaking) {
          this.speaking = true;
          this.callback(true);
        } else if (!e.data.speaking && this.speaking) {
          this.speaking = false;
          this.callback(false);
        }
      };
      this.source.connect(worklet);
      worklet.connect(this.audioContext.destination);
    } catch {
      // Fallback to analyser-based VAD
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      this.source = this.audioContext.createMediaStreamSource(stream);
      this.source.connect(this.analyser);
      this.detect();
    }
  }

  private detect() {
    if (!this.analyser) return;
    const data = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);

    if (rms > this.threshold) {
      this.silenceFrames = 0;
      if (!this.speaking) {
        this.speaking = true;
        this.callback(true);
      }
    } else {
      this.silenceFrames++;
      if (this.speaking && this.silenceFrames > this.SILENCE_THRESHOLD_FRAMES) {
        this.speaking = false;
        this.callback(false);
      }
    }
    this.rafId = requestAnimationFrame(() => this.detect());
  }

  stop() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    if (this.source) this.source.disconnect();
    if (this.audioContext) this.audioContext.close();
    this.source = null;
    this.analyser = null;
    this.audioContext = null;
    this.speaking = false;
  }

  isSpeaking() {
    return this.speaking;
  }
}