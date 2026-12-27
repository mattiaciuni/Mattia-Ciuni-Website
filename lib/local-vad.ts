export type VADCallback = (speaking: boolean) => void;

export interface VADOptions {
  /** Receives the real measured RMS (0..1) for every processed frame. */
  onLevel?: (level: number) => void;
  /** Called when a speech segment ends after at least 200 ms of voiced audio. */
  onEndpoint?: () => void;
  /** Multiplier over the adaptive noise floor that marks speech onset. */
  onsetFactor?: number;
  /** Minimum silence before an endpoint is allowed (default 800 ms). */
  minSilenceMs?: number;
  /** Maximum silence once the trailing energy is decaying (default 1200 ms). */
  maxSilenceMs?: number;
}

export interface EndpointFrameEvents {
  /** Speech onset confirmed for two consecutive frames. */
  speechStarted: boolean;
  /** The current speech segment ended (below the silence window). */
  speechEnded: boolean;
  /** The segment contained at least 200 ms of voiced audio. */
  endpoint: boolean;
}

const DEFAULT_ONSET_FACTOR = 2.5;
const DEFAULT_MIN_SILENCE_MS = 800;
const DEFAULT_MAX_SILENCE_MS = 1200;
const MIN_VOICED_MS = 200;
const ONSET_FRAMES = 2;
const NOISE_EMA_ALPHA = 0.05;
const MIN_NOISE_FLOOR = 0.0005;
const DECAY_STEPS_TO_MAX = 10;

/**
 * Pure adaptive endpoint detector. It consumes measured RMS frames with
 * monotonic timestamps (ms) and is independent from the browser audio graph,
 * which makes the thresholds testable without a microphone.
 */
export class AdaptiveEndpointDetector {
  private threshold: number;
  private onsetFactor: number;
  private minSilenceMs: number;
  private maxSilenceMs: number;

  private noiseFloor: number;
  private speaking = false;
  private onsetCount = 0;
  private candidateStartMs = 0;
  private speechStartMs = 0;
  private lastVoicedMs = 0;
  private silenceStartMs: number | null = null;
  private silenceWindowMs: number;
  private prevRms = 0;
  private decaySteps = 0;

  constructor(
    threshold = 0.015,
    options: Pick<VADOptions, "onsetFactor" | "minSilenceMs" | "maxSilenceMs"> = {},
  ) {
    this.threshold = Math.max(0, threshold);
    this.onsetFactor = options.onsetFactor ?? DEFAULT_ONSET_FACTOR;
    this.minSilenceMs = options.minSilenceMs ?? DEFAULT_MIN_SILENCE_MS;
    this.maxSilenceMs = Math.max(this.minSilenceMs, options.maxSilenceMs ?? DEFAULT_MAX_SILENCE_MS);
    this.noiseFloor = Math.max(MIN_NOISE_FLOOR, this.threshold * 0.5);
    this.silenceWindowMs = this.minSilenceMs;
  }

  private onsetThreshold(): number {
    return Math.max(this.threshold, this.noiseFloor * this.onsetFactor);
  }

  private releaseThreshold(): number {
    return Math.max(this.threshold * 0.5, this.noiseFloor * this.onsetFactor * 0.6);
  }

  private updateNoiseFloor(rms: number): void {
    this.noiseFloor = Math.max(
      MIN_NOISE_FLOOR,
      this.noiseFloor * (1 - NOISE_EMA_ALPHA) + rms * NOISE_EMA_ALPHA,
    );
  }

  private resetSilence(): void {
    this.silenceStartMs = null;
    this.silenceWindowMs = this.minSilenceMs;
    this.prevRms = 0;
    this.decaySteps = 0;
  }

  reset(): void {
    this.noiseFloor = Math.max(MIN_NOISE_FLOOR, this.threshold * 0.5);
    this.speaking = false;
    this.onsetCount = 0;
    this.candidateStartMs = 0;
    this.speechStartMs = 0;
    this.lastVoicedMs = 0;
    this.resetSilence();
  }

  getNoiseFloor(): number {
    return this.noiseFloor;
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  processFrame(rms: number, nowMs: number): EndpointFrameEvents {
    const events: EndpointFrameEvents = { speechStarted: false, speechEnded: false, endpoint: false };
    const level = Number.isFinite(rms) && rms > 0 ? rms : 0;
    const onset = this.onsetThreshold();

    if (!this.speaking) {
      if (level >= onset) {
        if (this.onsetCount === 0) this.candidateStartMs = nowMs;
        this.onsetCount += 1;
        if (this.onsetCount >= ONSET_FRAMES) {
          this.speaking = true;
          this.speechStartMs = this.candidateStartMs;
          this.lastVoicedMs = nowMs;
          this.onsetCount = 0;
          this.resetSilence();
          events.speechStarted = true;
        }
      } else {
        this.onsetCount = 0;
        this.updateNoiseFloor(level);
      }
      return events;
    }

    // While speaking, a lower release threshold adds hysteresis so the tail of
    // a word is not mistaken for silence.
    if (level >= this.releaseThreshold()) {
      this.lastVoicedMs = nowMs;
      this.resetSilence();
      return events;
    }

    if (this.silenceStartMs === null) {
      this.silenceStartMs = nowMs;
      this.silenceWindowMs = this.minSilenceMs;
      this.prevRms = level;
      this.decaySteps = 0;
    } else {
      // A decaying tail extends the allowed pause from 800 ms towards 1200 ms;
      // an abrupt/flat silence keeps the shorter 800 ms window.
      if (level < this.prevRms && this.prevRms > MIN_NOISE_FLOOR) {
        this.decaySteps = Math.min(DECAY_STEPS_TO_MAX, this.decaySteps + 1);
        const span = this.maxSilenceMs - this.minSilenceMs;
        this.silenceWindowMs = this.minSilenceMs + (span * this.decaySteps) / DECAY_STEPS_TO_MAX;
      }
      this.prevRms = level;
    }

    if (nowMs - this.silenceStartMs >= this.silenceWindowMs) {
      const voicedMs = this.lastVoicedMs - this.speechStartMs;
      this.speaking = false;
      this.onsetCount = 0;
      this.resetSilence();
      events.speechEnded = true;
      if (voicedMs >= MIN_VOICED_MS) events.endpoint = true;
      // Do not let the silence frames distort the learned floor immediately.
      this.updateNoiseFloor(level);
    }

    return events;
  }
}

const WORKLET_NAME = "noesia-rms-vad";
const WORKLET_SOURCE = `
class NoesiaRmsProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sum = 0;
    this.count = 0;
    this.target = Math.max(64, Math.round(sampleRate / 100));
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const data = input[0];
    for (let i = 0; i < data.length; i++) this.sum += data[i] * data[i];
    this.count += data.length;
    if (this.count >= this.target) {
      const rms = Math.sqrt(this.sum / this.count);
      this.port.postMessage({ rms });
      this.sum = 0;
      this.count = 0;
    }
    return true;
  }
}
registerProcessor("${WORKLET_NAME}", NoesiaRmsProcessor);
`;

export class EnergyVAD {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private threshold: number;
  private callback: VADCallback;
  private options: VADOptions;
  private endpointCallbacks = new Set<() => void>();
  private detector: AdaptiveEndpointDetector;
  private speaking = false;
  private level = 0;

  constructor(threshold = 0.015, onSpeechChange?: VADCallback, options: VADOptions = {}) {
    this.threshold = threshold;
    this.callback = onSpeechChange ?? (() => undefined);
    this.options = options;
    this.detector = new AdaptiveEndpointDetector(threshold, options);
    if (options.onEndpoint) this.endpointCallbacks.add(options.onEndpoint);
  }

  onEndpoint(cb: () => void): () => void {
    this.endpointCallbacks.add(cb);
    return () => {
      this.endpointCallbacks.delete(cb);
    };
  }

  getLevel(): number {
    return this.level;
  }

  getNoiseFloor(): number {
    return this.detector.getNoiseFloor();
  }

  isSpeaking(): boolean {
    return this.speaking;
  }

  async start(stream: MediaStream): Promise<void> {
    this.stop();
    this.stream = stream;
    const Ctor =
      typeof window !== "undefined"
        ? window.AudioContext ??
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!Ctor) return;
    const context = new Ctor();
    this.audioContext = context;

    try {
      if (context.state === "suspended") await context.resume().catch(() => undefined);
      if (
        context.audioWorklet &&
        typeof AudioWorkletNode !== "undefined" &&
        typeof Blob !== "undefined" &&
        typeof URL !== "undefined"
      ) {
        const blob = new Blob([WORKLET_SOURCE], { type: "application/javascript" });
        const url = URL.createObjectURL(blob);
        try {
          await context.audioWorklet.addModule(url);
        } finally {
          URL.revokeObjectURL(url);
        }
        const worklet = new AudioWorkletNode(context, WORKLET_NAME, {
          numberOfInputs: 1,
          numberOfOutputs: 1,
          channelCount: 1,
        });
        const source = context.createMediaStreamSource(stream);
        worklet.port.onmessage = (event: MessageEvent) => {
          const data = event.data as { rms?: unknown } | null;
          if (data && typeof data.rms === "number") this.handleFrame(data.rms, performance.now());
        };
        source.connect(worklet);
        worklet.connect(context.destination);
        this.source = source;
        this.worklet = worklet;
        return;
      }
    } catch {
      this.disconnectNodes();
    }

    this.startAnalyserFallback(stream);
  }

  private startAnalyserFallback(stream: MediaStream): void {
    const context = this.audioContext;
    if (!context) return;
    try {
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0;
      const source = context.createMediaStreamSource(stream);
      source.connect(analyser);
      this.source = source;
      this.analyser = analyser;
      const data = new Float32Array(analyser.fftSize);
      const loop = () => {
        if (!this.analyser) return;
        this.analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        this.handleFrame(Math.sqrt(sum / data.length), performance.now());
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    } catch {
      this.stop();
    }
  }

  private handleFrame(rms: number, nowMs: number): void {
    this.level = rms;
    this.options.onLevel?.(rms);
    const events = this.detector.processFrame(rms, nowMs);
    if (events.speechStarted) {
      this.speaking = true;
      this.callback(true);
    }
    if (events.speechEnded) {
      if (this.speaking) {
        this.speaking = false;
        this.callback(false);
      }
      if (events.endpoint) {
        for (const cb of this.endpointCallbacks) cb();
      }
    }
  }

  private disconnectNodes(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    if (this.worklet) {
      this.worklet.port.onmessage = null;
      try {
        this.worklet.disconnect();
      } catch {
        // already disconnected
      }
      this.worklet = null;
    }
    if (this.source) {
      try {
        this.source.disconnect();
      } catch {
        // already disconnected
      }
      this.source = null;
    }
    if (this.analyser) {
      try {
        this.analyser.disconnect();
      } catch {
        // already disconnected
      }
      this.analyser = null;
    }
  }

  stop(): void {
    this.disconnectNodes();
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.audioContext) {
      const context = this.audioContext;
      this.audioContext = null;
      if (context.state !== "closed") void context.close().catch(() => undefined);
    }
    this.speaking = false;
    this.level = 0;
    this.detector.reset();
  }
}
