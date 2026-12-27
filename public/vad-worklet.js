class VADProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.threshold = 0.015;
    this.silenceFrames = 0;
    this.silenceThreshold = 30;
    this.speaking = false;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const data = input[0];
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    const rms = Math.sqrt(sum / data.length);
    if (rms > this.threshold) {
      this.silenceFrames = 0;
      if (!this.speaking) {
        this.speaking = true;
        this.port.postMessage({ speaking: true, rms });
      }
    } else {
      this.silenceFrames++;
      if (this.speaking && this.silenceFrames > this.silenceThreshold) {
        this.speaking = false;
        this.port.postMessage({ speaking: false, rms });
      }
    }
    return true;
  }
}
registerProcessor("vad-processor", VADProcessor);