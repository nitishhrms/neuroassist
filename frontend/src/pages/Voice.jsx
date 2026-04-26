import { useState, useRef, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const PROMPTS = {
  "Parkinson's Disease":    { title: "The Rainbow Passage", text: "When the sunlight strikes raindrops in the air, they act as a prism and form a rainbow. The rainbow is a division of white light into many beautiful colors.", tip: "Read LOUD and clear — exaggerate every word. LSVT LOUD therapy." },
  "Multiple Sclerosis":     { title: "Steady Passage", text: "Many years ago the world was much simpler. People walked to work, cooked their own meals, and spent their evenings talking with family and friends.", tip: "Read at a comfortable pace. Pause whenever you need to rest." },
  "Stroke Rehabilitation":  { title: "Articulation Exercise", text: "Say clearly: pa-pa-pa ... ta-ta-ta ... ka-ka-ka. Now say slowly: The big black cat sat on the flat mat.", tip: "Focus on clarity of each sound. Go slowly." },
  "ALS":                    { title: "Short Passage", text: "The blue sky is clear today. I can see far away. The sun is bright.", tip: "Short passage to conserve energy. Speak at your own pace." },
  "Cerebral Palsy":         { title: "Clear Speech", text: "Good morning. How are you today? The weather is nice outside. I enjoy reading books.", tip: "Focus on smooth, controlled speech. Take your time." },
  "Traumatic Brain Injury": { title: "Word Finding", text: "Please name five animals you can think of. Then say: I walked to the store to buy some bread and milk.", tip: "Take your time. It is fine to pause while thinking." },
  "Huntington's Disease":   { title: "Slow Deliberate Reading", text: "Sun. Tree. House. River. Mountain. Now slowly: The morning sun rises over the quiet hills.", tip: "Say each word deliberately. Slow down between sentences." },
  "Other":                  { title: "General Passage", text: "The quick brown fox jumps over the lazy dog. A good voice carries clearly across a room.", tip: "Speak at a natural pace in your normal voice." },
}

const STEPS = [
  { id: 1, label: "Reading audio file",                      icon: "🎙" },
  { id: 2, label: "Extracting pitch, jitter, shimmer & HNR", icon: "📈" },
  { id: 3, label: "Fetching voice benchmarks from Nozomio",  icon: "📊" },
  { id: 4, label: "Claude analyzing voice patterns",          icon: "🧠" },
]

// Pick the best supported MIME type for this browser
function getSupportedMimeType() {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4']
  return types.find(t => MediaRecorder.isTypeSupported(t)) || ''
}

// ── Live / frozen waveform ────────────────────────────────────────────────────
function Waveform({ analyserRef, isRecording, frozenData }) {
  const canvasRef = useRef()
  const animRef   = useRef()

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const W = canvas.width
    const H = canvas.height

    ctx.fillStyle = '#0f172a'
    ctx.fillRect(0, 0, W, H)

    if (isRecording && analyserRef.current) {
      const bufLen    = analyserRef.current.frequencyBinCount
      const dataArray = new Uint8Array(bufLen)
      analyserRef.current.getByteTimeDomainData(dataArray)

      ctx.shadowBlur  = 8
      ctx.shadowColor = '#6366f1'
      ctx.lineWidth   = 2
      ctx.strokeStyle = '#6366f1'
      ctx.beginPath()
      const slice = W / bufLen
      let x = 0
      for (let i = 0; i < bufLen; i++) {
        const y = (dataArray[i] / 128.0) * (H / 2)
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        x += slice
      }
      ctx.lineTo(W, H / 2)
      ctx.stroke()
      ctx.shadowBlur = 0
      animRef.current = requestAnimationFrame(draw)

    } else if (frozenData && frozenData.length > 0) {
      ctx.lineWidth   = 1.5
      ctx.strokeStyle = '#4f46e5'
      ctx.beginPath()
      const slice = W / frozenData.length
      let x = 0
      for (let i = 0; i < frozenData.length; i++) {
        const y = (frozenData[i] / 128.0) * (H / 2)
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        x += slice
      }
      ctx.stroke()

    } else {
      ctx.lineWidth   = 1
      ctx.strokeStyle = '#1e293b'
      ctx.beginPath()
      ctx.moveTo(0, H / 2)
      ctx.lineTo(W, H / 2)
      ctx.stroke()
    }
  }, [isRecording, analyserRef, frozenData])

  useEffect(() => {
    cancelAnimationFrame(animRef.current)
    draw()
    return () => cancelAnimationFrame(animRef.current)
  }, [draw])

  return (
    <canvas
      ref={canvasRef}
      width={700} height={100}
      className="w-full rounded-lg bg-slate-950"
      style={{ height: '100px' }}
    />
  )
}

// ── Breadcrumbs ───────────────────────────────────────────────────────────────
function ProgressBreadcrumbs({ currentStep, currentLabel, pct }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      <div>
        <div className="flex justify-between text-xs text-slate-400 mb-2">
          <span>{currentLabel}</span><span>{pct}%</span>
        </div>
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <div className="space-y-2">
        {STEPS.map(step => {
          const done   = step.id < currentStep
          const active = step.id === currentStep
          return (
            <div key={step.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${active ? 'bg-indigo-950 border border-indigo-800' : done ? 'opacity-60' : 'opacity-30'}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${done ? 'bg-green-600 text-white' : active ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-500'}`}>
                {done ? '✓' : active ? <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin block" /> : step.id}
              </div>
              <span className="text-sm font-medium text-slate-200">{step.icon} {step.label}</span>
              {done   && <span className="ml-auto text-xs text-green-500">done</span>}
              {active && <span className="ml-auto text-xs text-indigo-400 animate-pulse">processing…</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ScoreMeter({ label, value, max = 100, invert = false, unit = '' }) {
  const raw = invert ? (1 - value / max) * 100 : (value / max) * 100
  const pct = Math.min(100, Math.max(0, Math.round(raw)))
  const color = pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className={pct >= 75 ? 'text-green-400' : pct >= 50 ? 'text-yellow-400' : 'text-red-400'}>
          {pct}%{unit && <span className="text-slate-500 ml-1">({value}{unit})</span>}
        </span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-1000 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Voice({ patient, onComplete }) {
  const navigate = useNavigate()

  const [phase, setPhase]         = useState('idle')
  const [timer, setTimer]         = useState(0)
  const [progress, setProgress]   = useState({ step: 0, label: '', pct: 0 })
  const [result, setResult]       = useState(null)
  const [error, setError]         = useState('')
  const [frozenWave, setFrozenWave] = useState(null)
  const [uploadedFile, setUploadedFile] = useState(null)

  const mediaRecorderRef = useRef(null)
  const audioChunksRef   = useRef([])
  const audioBlobRef     = useRef(null)
  const analyserRef      = useRef(null)
  const audioCtxRef      = useRef(null)
  const timerRef         = useRef(null)
  const fileInputRef     = useRef()

  if (!patient) { navigate('/'); return null }
  const prompt = PROMPTS[patient.condition] || PROMPTS['Other']

  // ── Mic recording ─────────────────────────────────────────────────────────
  const startRecording = async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Microphone not supported in this browser. Please upload an audio file instead.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)()
      await audioCtx.resume()                         // un-suspend — required in Chrome
      const source   = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 2048
      source.connect(analyser)
      audioCtxRef.current = audioCtx
      analyserRef.current = analyser

      const mimeType = getSupportedMimeType()
      const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      mediaRecorderRef.current = mr
      audioChunksRef.current   = []

      mr.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data) }

      mr.onstop = () => {
        // Capture waveform snapshot BEFORE clearing analyser
        if (analyserRef.current) {
          const buf = new Uint8Array(analyserRef.current.frequencyBinCount)
          analyserRef.current.getByteTimeDomainData(buf)
          setFrozenWave(Array.from(buf))
          analyserRef.current = null
        }
        const blob = new Blob(audioChunksRef.current, { type: mimeType || 'audio/webm' })
        audioBlobRef.current = blob
        setUploadedFile(null)
        stream.getTracks().forEach(t => t.stop())
        audioCtx.close()
        audioCtxRef.current = null
        clearInterval(timerRef.current)
        setPhase('recorded')
      }

      mr.start(100)
      setPhase('recording')
      setTimer(0)
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)

    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Microphone access denied. Please click "Allow" when the browser asks, or upload an audio file instead.')
      } else if (err.name === 'NotFoundError') {
        setError('No microphone found. Please upload an audio file instead.')
      } else {
        setError(`Recording error: ${err.message}. Try uploading an audio file instead.`)
      }
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop()
    }
    clearInterval(timerRef.current)
  }

  // ── File upload ───────────────────────────────────────────────────────────
  const handleFileUpload = (file) => {
    if (!file) return
    audioBlobRef.current = file
    setUploadedFile(file)
    setFrozenWave(null)
    setPhase('recorded')
    setError('')
  }

  // ── Analyze ───────────────────────────────────────────────────────────────
  const handleAnalyze = async () => {
    if (!audioBlobRef.current) return
    setPhase('analyzing')
    setError('')
    setProgress({ step: 1, label: 'Uploading audio…', pct: 2 })

    try {
      const blob = audioBlobRef.current
      const filename = uploadedFile ? uploadedFile.name : 'recording.webm'

      const form = new FormData()
      form.append('audio', blob, filename)
      form.append('condition',    patient.condition)
      form.append('severity',     patient.severity)
      form.append('patient_name', patient.name)

      const { data } = await axios.post('/api/assess/voice/upload', form)
      const { file_id } = data

      const params = new URLSearchParams({
        condition:    patient.condition,
        severity:     patient.severity,
        patient_name: patient.name,
      })

      const response = await fetch(`/api/assess/voice/stream/${file_id}?${params}`)
      const reader   = response.body.getReader()
      const decoder  = new TextDecoder()
      let buffer     = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const evt = JSON.parse(line.slice(6))
          if (evt.error) { setError(evt.error); setPhase('recorded'); return }
          setProgress({ step: evt.step, label: evt.label, pct: evt.pct })
          if (evt.done) { setResult(evt.result); setPhase('done') }
        }
      }
    } catch (err) {
      setError(`Analysis failed: ${err.message}. Is the backend running on port 8000?`)
      setPhase('recorded')
    }
  }

  const reset = () => {
    setPhase('idle'); setResult(null); setTimer(0)
    setFrozenWave(null); setUploadedFile(null); audioBlobRef.current = null
  }

  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  const raw  = result?.raw_features

  const scoreCards = result ? [
    { label: 'Overall',        value: result.score          ?? 0 },
    { label: 'Pitch Stability', value: result.pitch_score   ?? 0 },
    { label: 'Voice Clarity',  value: result.clarity_score  ?? 0 },
    { label: 'Tremor Control', value: result.tremor_score   ?? 0 },
    { label: 'Rhythm',         value: result.rhythm_score   ?? 0 },
  ] : []

  return (
    <div className="flex-1 p-8 max-w-4xl mx-auto w-full">

      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-950 text-indigo-300 border border-indigo-800">{patient.condition}</span>
          <span className="text-slate-500 text-xs capitalize">{patient.severity} severity</span>
        </div>
        <h1 className="text-2xl font-bold text-white">Voice Assessment</h1>
        <p className="text-slate-400 text-sm mt-1">Patient: <span className="text-white">{patient.name}</span></p>
      </div>

      {phase !== 'done' && (
        <>
          {/* Reading prompt */}
          <div className="bg-slate-900 border border-indigo-900 rounded-xl p-5 mb-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-xl flex-shrink-0">🎙</div>
              <div>
                <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-1">Read Aloud</p>
                <h2 className="text-white font-semibold text-lg mb-2">{prompt.title}</h2>
                <p className="text-slate-200 text-sm leading-relaxed italic border-l-2 border-indigo-700 pl-3">"{prompt.text}"</p>
                <p className="text-slate-500 text-xs mt-3">{prompt.tip}</p>
              </div>
            </div>
          </div>

          {/* Waveform */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-500 uppercase tracking-wide">
                {phase === 'recording' ? '● Live Waveform' : phase === 'recorded' ? (uploadedFile ? 'File uploaded' : 'Recording captured') : 'Waveform'}
              </span>
              {phase === 'recording' && <span className="text-xs font-mono text-red-400 animate-pulse">{fmt(timer)}</span>}
              {phase === 'recorded' && !uploadedFile && <span className="text-xs font-mono text-green-400">{fmt(timer)} recorded</span>}
              {uploadedFile && <span className="text-xs text-green-400">{uploadedFile.name}</span>}
            </div>
            <Waveform
              analyserRef={analyserRef}
              isRecording={phase === 'recording'}
              frozenData={phase === 'recorded' || phase === 'analyzing' ? frozenWave : null}
            />
          </div>

          {error && <p className="text-red-400 text-sm bg-red-950/30 border border-red-900 rounded-lg px-4 py-3 mb-4">{error}</p>}

          {/* Controls */}
          {phase === 'idle' && (
            <div className="space-y-3">
              {/* Mic button */}
              <button
                onClick={startRecording}
                className="w-full py-3 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <span className="w-3 h-3 rounded-full bg-white animate-pulse" />
                Start Recording (Mic)
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-slate-700" />
                <span className="text-slate-500 text-xs">or</span>
                <div className="flex-1 h-px bg-slate-700" />
              </div>

              {/* File upload */}
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={e => handleFileUpload(e.target.files[0])}
              />
              <button
                onClick={() => fileInputRef.current.click()}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 font-medium rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                📂 Upload Audio File (MP3, WAV, WebM)
              </button>
            </div>
          )}

          {phase === 'recording' && (
            <button
              onClick={stopRecording}
              className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-xl transition-colors"
            >
              ■ Stop Recording
            </button>
          )}

          {phase === 'recorded' && (
            <div className="flex gap-3">
              <button onClick={reset} className="px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-xl transition-colors text-sm">
                {uploadedFile ? 'Change File' : 'Re-record'}
              </button>
              <button onClick={handleAnalyze} className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition-colors">
                Analyze Voice
              </button>
            </div>
          )}

          {phase === 'analyzing' && (
            <ProgressBreadcrumbs currentStep={progress.step} currentLabel={progress.label} pct={progress.pct} />
          )}
        </>
      )}

      {/* ── Results ─────────────────────────────────────────────────────── */}
      {phase === 'done' && result && (
        <div className="space-y-5">

          {/* Waveform */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Recorded Waveform</p>
            <Waveform analyserRef={analyserRef} isRecording={false} frozenData={frozenWave} />
          </div>

          {/* Score cards */}
          <div className="grid grid-cols-5 gap-3">
            {scoreCards.map(m => (
              <div key={m.label} className={`bg-slate-900 border rounded-xl p-4 text-center ${m.value >= 75 ? 'border-green-800' : m.value >= 50 ? 'border-yellow-800' : 'border-red-800'}`}>
                <p className={`text-3xl font-bold ${m.value >= 75 ? 'text-green-400' : m.value >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>{m.value}</p>
                <p className="text-slate-400 text-xs mt-1">{m.label}</p>
              </div>
            ))}
          </div>

          {/* Clinical metrics */}
          {raw && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
              <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-4">Clinical Acoustic Metrics</p>
              <div className="grid grid-cols-2 gap-x-8 gap-y-3">
                {raw.jitter_percent  != null && <ScoreMeter label="Jitter % — Vocal Tremor"    value={raw.jitter_percent}        max={2}   invert unit="%" />}
                {raw.shimmer         != null && <ScoreMeter label="Shimmer — Amplitude Var"    value={raw.shimmer}               max={0.3} invert />}
                {raw.hnr_db          != null && <ScoreMeter label="HNR — Voice Clarity (dB)"   value={raw.hnr_db}                max={30} />}
                {raw.pitch_variance  != null && <ScoreMeter label="Pitch Variance (Hz)"         value={raw.pitch_variance}        max={80} />}
                <ScoreMeter label="Volume Consistency"                                           value={raw.volume_consistency * 100} max={100} />
                <ScoreMeter label="Speech Rhythm"                                                value={Math.min(raw.speech_rate * 10, 100)} max={100} />
              </div>
            </div>
          )}

          {/* Coach feedback */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">🧠 Coach's Observation</p>
            <p className="text-slate-200 leading-relaxed">{result.feedback}</p>
            {result.flag_concern && (
              <div className="mt-3 flex items-center gap-2 text-yellow-400 text-sm bg-yellow-950/30 border border-yellow-800 rounded-lg px-3 py-2">
                ⚠ One or more metrics flagged — recommend review at next appointment
              </div>
            )}
          </div>

          {/* Recommendations */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">Voice Therapy Exercises</p>
            <ul className="space-y-2">
              {(result.recommendations || []).map((r, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                  <span className="w-5 h-5 rounded-full bg-indigo-950 border border-indigo-800 text-indigo-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex gap-3">
            <button onClick={reset} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors text-sm">Re-do Assessment</button>
            <button onClick={() => { onComplete(result); navigate('/report') }} className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors">
              Next: Generate Report →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
