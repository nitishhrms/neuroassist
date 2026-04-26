import numpy as np
import librosa
import soundfile as sf
import os

# Point librosa/audioread at the bundled ffmpeg so WebM/MP4 audio loads correctly
try:
    import imageio_ffmpeg
    os.environ.setdefault("PATH", "")
    _ffmpeg_dir = os.path.dirname(imageio_ffmpeg.get_ffmpeg_exe())
    os.environ["PATH"] = _ffmpeg_dir + os.pathsep + os.environ["PATH"]
except Exception:
    pass

try:
    import parselmouth
    from parselmouth.praat import call
    PARSELMOUTH_AVAILABLE = True
except ImportError:
    PARSELMOUTH_AVAILABLE = False


def extract_features(audio_path: str) -> dict:
    """
    Extract clinical acoustic features from an audio file.
    Uses librosa for general features + parselmouth (Praat) for
    jitter/shimmer/HNR — the same features in the Parkinson's dataset.
    """
    # Load audio — librosa handles WebM/WAV/MP3
    y, sr = librosa.load(audio_path, sr=None, mono=True)
    duration = librosa.get_duration(y=y, sr=sr)

    # ── Pitch (F0) ────────────────────────────────────────────────────────
    f0, voiced_flag, _ = librosa.pyin(y, fmin=librosa.note_to_hz('C2'),
                                          fmax=librosa.note_to_hz('C7'), sr=sr)
    f0_voiced = f0[voiced_flag & ~np.isnan(f0)]
    pitch_mean     = float(np.mean(f0_voiced))     if len(f0_voiced) > 0 else 0.0
    pitch_variance = float(np.std(f0_voiced))      if len(f0_voiced) > 0 else 0.0
    pitch_range    = float(np.ptp(f0_voiced))      if len(f0_voiced) > 0 else 0.0

    # ── Volume / Energy ───────────────────────────────────────────────────
    rms = librosa.feature.rms(y=y)[0]
    volume_mean        = float(np.mean(rms))
    volume_consistency = float(max(0.0, min(1.0, 1 - np.std(rms) / (np.mean(rms) + 1e-8))))

    # ── Speech Rate (syllable onsets per second) ──────────────────────────
    onset_frames = librosa.onset.onset_detect(y=y, sr=sr, units='time')
    speech_rate  = float(len(onset_frames) / duration) if duration > 0 else 0.0

    # ── Pause Frequency ───────────────────────────────────────────────────
    intervals   = librosa.effects.split(y, top_db=30)
    speech_time = sum((e - s) for s, e in intervals) / sr
    pause_ratio = float(1 - (speech_time / duration)) if duration > 0 else 0.0
    pause_count = max(0, len(intervals) - 1)

    # ── Clinical features via parselmouth (Praat) ─────────────────────────
    jitter_pct = None
    shimmer    = None
    hnr_db     = None

    if PARSELMOUTH_AVAILABLE:
        try:
            wav_path = audio_path.rsplit('.', 1)[0] + '_praat.wav'
            sf.write(wav_path, y, sr, subtype='PCM_16')

            snd = parselmouth.Sound(wav_path)
            pp  = call(snd, "To PointProcess (periodic, cc)", 75, 500)

            jitter_pct = call(pp,        "Get jitter (local)",   0, 0, 0.0001, 0.02, 1.3)
            shimmer    = call([snd, pp], "Get shimmer (local)",  0, 0, 0.0001, 0.02, 1.3, 1.6)
            harmonicity = call(snd,      "To Harmonicity (cc)",  0.01, 75, 0.1, 1.0)
            hnr_db     = call(harmonicity, "Get mean",           0, 0)

            jitter_pct = round(float(jitter_pct) * 100, 4) if jitter_pct else None
            shimmer    = round(float(shimmer), 4)           if shimmer    else None
            hnr_db     = round(float(hnr_db), 2)            if hnr_db     else None

            if os.path.exists(wav_path):
                os.remove(wav_path)
        except Exception:
            pass  # fall back to librosa-only features

    return {
        "pitch_mean":          round(pitch_mean, 2),
        "pitch_variance":      round(pitch_variance, 2),
        "pitch_range":         round(pitch_range, 2),
        "volume_consistency":  round(volume_consistency, 4),
        "speech_rate":         round(speech_rate, 2),
        "pause_ratio":         round(pause_ratio, 4),
        "pause_count":         pause_count,
        "jitter_percent":      jitter_pct,
        "shimmer":             shimmer,
        "hnr_db":              hnr_db,
        "duration_seconds":    round(duration, 1),
    }
