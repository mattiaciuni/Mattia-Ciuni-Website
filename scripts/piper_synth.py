"""Synthesize one article with local Piper neural TTS and report real timings.

Called by scripts/gen-audio.mts. Reads a JSON job:
  {"sentences": [{"text": "...", "speech": "..."}], "wav": "out.wav", "timings": "out.json"}
Environment:
  PIPER_VOICE  path to the .onnx voice model (required)
Voice model used by the repo: en_US-joe-medium (CC0 dataset, OHF-Voice/voice-datasets),
published at https://huggingface.co/rhasspy/piper-voices. The earlier ryan model
is CC BY-NC-SA 4.0 (non-commercial) and must not be used as the default.
No network access, no API keys, no text leaves this machine.

Each sentence is synthesized separately so timestamps are exact (sample counts),
then joined with a short editorial pause. A 72-bucket RMS waveform comes from the
final PCM samples — no invented activity.
"""
import json
import os
import sys
import wave
import numpy as np

GAP_SECONDS = 0.26
LEAD_SECONDS = 0.18
WAVEFORM_BUCKETS = 72


def resolve_voice() -> str:
    path = os.environ.get("PIPER_VOICE", "").strip()
    if not path:
        candidates = []
        temp = os.environ.get("TEMP") or os.environ.get("TMPDIR") or "/tmp"
        candidates.append(os.path.join(temp, "piper-voices", "en_US-joe-medium.onnx"))
        candidates.append(os.path.expanduser("~/.cache/piper-voices/en_US-joe-medium.onnx"))
        for candidate in candidates:
            if os.path.exists(candidate):
                path = candidate
                break
    if not path or not os.path.exists(path):
        sys.stderr.write(
            "piper_synth: voice model not found. Set PIPER_VOICE to en_US-joe-medium.onnx "
            "(CC0 dataset; download: https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/joe/medium/en_US-joe-medium.onnx).\n"
        )
        sys.exit(2)
    return path


def main() -> None:
    if len(sys.argv) != 2:
        sys.stderr.write("usage: piper_synth.py job.json\n")
        sys.exit(2)
    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        job = json.load(fh)
    sentences = job.get("sentences") or []
    if not sentences:
        sys.stderr.write("piper_synth: empty sentence list\n")
        sys.exit(3)

    from piper import PiperVoice, SynthesisConfig
    from piper_tts.config import SynthesisConfig as _Cfg  # noqa: F401

    voice = PiperVoice.load(resolve_voice())
    config = SynthesisConfig(
        length_scale=1.06,
        noise_scale=0.5,
        noise_w_scale=0.8,
        normalize_audio=True,
        volume=1.0,
    )

    sample_rate = None
    pcm = []
    timings = []
    cursor_samples = 0
    gap_samples = 0
    lead_samples = 0

    for index, item in enumerate(sentences):
        speech = " ".join(str(item.get("speech") or item.get("text") or "").split())
        if not speech:
            raise SystemExit(f"piper_synth: empty speech for sentence {index}")
        chunks = list(voice.synthesize(speech, syn_config=config))
        if not chunks:
            raise SystemExit(f"piper_synth: no audio for sentence {index}")
        if sample_rate is None:
            sample_rate = int(chunks[0].sample_rate)
            gap_samples = int(round(GAP_SECONDS * sample_rate))
            lead_samples = int(round(LEAD_SECONDS * sample_rate))
        arrays = []
        for chunk in chunks:
            if int(chunk.sample_rate) != sample_rate:
                raise SystemExit("piper_synth: sample rate changed between chunks")
            arrays.append(np.frombuffer(chunk.audio_int16_bytes, dtype=np.int16))
        audio = np.concatenate(arrays) if len(arrays) > 1 else arrays[0]
        if audio.size < sample_rate * 0.12:
            raise SystemExit(f"piper_synth: sentence {index} too short ({audio.size / sample_rate:.2f}s)")

        if index == 0 and lead_samples:
            pcm.append(np.zeros(lead_samples, dtype=np.int16))
            cursor_samples += lead_samples

        start = cursor_samples / sample_rate
        pcm.append(audio)
        cursor_samples += int(audio.size)
        end = cursor_samples / sample_rate
        timings.append({
            "i": index,
            "start": round(start, 3),
            "end": round(end, 3),
            "block": int(item.get("block", 0)),
            "text": str(item.get("text", "")),
        })
        if index < len(sentences) - 1:
            pcm.append(np.zeros(gap_samples, dtype=np.int16))
            cursor_samples += gap_samples

    full = np.concatenate(pcm)
    duration = full.size / sample_rate

    # Real RMS envelope of the finished audio for the square-microdot waveform.
    buckets = np.array_split(full.astype(np.float32) / 32768.0, WAVEFORM_BUCKETS) if full.size >= WAVEFORM_BUCKETS else [full.astype(np.float32) / 32768.0]
    rms = np.array([float(np.sqrt(np.mean(b * b))) if len(b) else 0.0 for b in buckets])
    # Normalize against the loudest bucket; keep true zeros as zeros.
    peak = float(rms.max()) if len(rms) else 0.0
    waveform = [round(float(min(1.0, v / peak)), 3) if peak > 0 else 0.0 for v in rms]
    if len(waveform) < WAVEFORM_BUCKETS:
        waveform += [0.0] * (WAVEFORM_BUCKETS - len(waveform))

    wav_path = job["wav"]
    os.makedirs(os.path.dirname(wav_path), exist_ok=True)
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(full.tobytes())

    result = {
        "sampleRate": sample_rate,
        "duration": round(duration, 3),
        "spokenSeconds": round(sum(t["end"] - t["start"] for t in timings), 3),
        "sentences": timings,
        "waveform": waveform,
        "pcmBytes": int(full.nbytes),
    }
    with open(job["timings"], "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False)
    print(json.dumps({"ok": True, "duration": result["duration"], "sentences": len(timings)}))


if __name__ == "__main__":
    main()
