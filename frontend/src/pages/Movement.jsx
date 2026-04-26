import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const EXERCISE_PROMPTS = {
  "Parkinson's Disease":    { title: "Bilateral Arm Raises", instruction: "Stand or sit upright. Raise BOTH arms slowly above your head, hold for 2 seconds, then lower. Repeat 8 times. Move as BIG and exaggerated as you can.", focus: ["tremor control", "large amplitude movement", "bilateral symmetry"] },
  "Multiple Sclerosis":     { title: "Seated Arm Extensions", instruction: "Sit in a chair. Extend one arm fully forward, hold 3 seconds, return. Alternate arms. Repeat 6 times each. Pause if you feel fatigued.", focus: ["range of motion", "fatigue management", "controlled speed"] },
  "Stroke Rehabilitation":  { title: "Affected Side Reach", instruction: "Reach your affected arm forward and to the side as far as comfortable. Hold 2 seconds, return slowly. Repeat 8 times.", focus: ["affected limb activation", "symmetry recovery", "reach distance"] },
  "ALS":                    { title: "Gentle Shoulder Rolls", instruction: "Roll both shoulders forward 5 times, then backward 5 times. Keep movements slow and within a comfortable range.", focus: ["range preservation", "controlled motion", "avoiding fatigue"] },
  "Cerebral Palsy":         { title: "Controlled Arm Sweeps", instruction: "Slowly sweep both arms from your sides up to shoulder height and back down. Focus on smooth, controlled movement. Repeat 8 times.", focus: ["movement smoothness", "spasticity management", "coordination"] },
  "Traumatic Brain Injury": { title: "Bilateral Coordination", instruction: "Raise your right arm and left knee simultaneously, hold 2 seconds, return. Switch sides. Repeat 6 times each side.", focus: ["bilateral coordination", "balance", "motor planning"] },
  "Huntington's Disease":   { title: "Slow Arm Raises with Hold", instruction: "Raise both arms to shoulder height very slowly (count to 4 up, count to 4 down). Focus on controlling the movement. Repeat 6 times.", focus: ["movement control", "chorea suppression", "deliberate pacing"] },
  "Other":                  { title: "Arm Range of Motion", instruction: "Raise both arms slowly from your sides to above your head. Hold 2 seconds at the top. Lower slowly. Repeat 8 times.", focus: ["range of motion", "symmetry", "movement control"] },
}

const STEPS = [
  { id: 1, label: "Reading video frames",                  icon: "🎬" },
  { id: 2, label: "Running MediaPipe pose analysis",       icon: "🦾" },
  { id: 3, label: "Fetching condition benchmarks",         icon: "📊" },
  { id: 4, label: "Claude writing coaching feedback",      icon: "🧠" },
]

function ProgressBreadcrumbs({ currentStep, currentLabel, pct }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
      {/* Progress bar */}
      <div>
        <div className="flex justify-between text-xs text-slate-400 mb-2">
          <span>{currentLabel}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Step list */}
      <div className="space-y-2">
        {STEPS.map(step => {
          const done    = step.id < currentStep
          const active  = step.id === currentStep
          const pending = step.id > currentStep
          return (
            <div key={step.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-all ${
              active  ? 'bg-indigo-950 border border-indigo-800' :
              done    ? 'opacity-60' : 'opacity-30'
            }`}>
              {/* Status icon */}
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${
                done   ? 'bg-green-600 text-white' :
                active ? 'bg-indigo-600 text-white' :
                         'bg-slate-700 text-slate-500'
              }`}>
                {done ? '✓' : active ? (
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin block" />
                ) : step.id}
              </div>
              <span className="text-sm font-medium text-slate-200">{step.icon} {step.label}</span>
              {done && <span className="ml-auto text-xs text-green-500">done</span>}
              {active && <span className="ml-auto text-xs text-indigo-400 animate-pulse">processing…</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ScoreMeter({ label, value, max = 1, invert = false }) {
  const pct = Math.round((invert ? (1 - value / max) : (value / max)) * 100)
  const color = pct >= 75 ? 'bg-green-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-red-500'
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className={pct >= 75 ? 'text-green-400' : pct >= 50 ? 'text-yellow-400' : 'text-red-400'}>{pct}%</span>
      </div>
      <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-1000 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function DropZone({ onFile, file }) {
  const inputRef = useRef()
  const [dragging, setDragging] = useState(false)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f && f.type.startsWith('video/')) onFile(f)
  }

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current.click()}
      className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
        dragging ? 'border-indigo-400 bg-indigo-950/30' :
        file     ? 'border-green-600 bg-green-950/20' :
                   'border-slate-600 hover:border-slate-400 bg-slate-800/30'
      }`}
    >
      <input ref={inputRef} type="file" accept="video/*" className="hidden" onChange={e => onFile(e.target.files[0])} />
      {file ? (
        <div>
          <div className="text-3xl mb-2">✓</div>
          <p className="text-green-400 font-semibold">{file.name}</p>
          <p className="text-slate-500 text-sm mt-1">{(file.size / 1024 / 1024).toFixed(1)} MB · click to change</p>
        </div>
      ) : (
        <div>
          <div className="text-4xl mb-3">🎬</div>
          <p className="text-slate-300 font-medium">Drop your video here or click to upload</p>
          <p className="text-slate-500 text-sm mt-1">MP4, MOV · recommended 10–30 seconds</p>
        </div>
      )}
    </div>
  )
}

export default function Movement({ patient, onComplete }) {
  const navigate = useNavigate()
  const [file, setFile]               = useState(null)
  const [originalUrl, setOriginalUrl] = useState(null)
  const [loading, setLoading]         = useState(false)
  const [progress, setProgress]       = useState({ step: 0, label: '', pct: 0 })
  const [result, setResult]           = useState(null)
  const [annotatedUrl, setAnnotatedUrl] = useState(null)
  const [error, setError]             = useState('')

  if (!patient) { navigate('/'); return null }

  const prompt = EXERCISE_PROMPTS[patient.condition] || EXERCISE_PROMPTS['Other']

  const handleFile = (f) => {
    setFile(f)
    setOriginalUrl(URL.createObjectURL(f))
    setResult(null)
    setAnnotatedUrl(null)
    setError('')
  }

  const handleAnalyze = async () => {
    if (!file) return
    setLoading(true)
    setError('')
    setProgress({ step: 1, label: 'Uploading video…', pct: 2 })

    try {
      // ── Step 1: upload file, get job ID immediately ──────────────────
      const form = new FormData()
      form.append('video', file)
      form.append('condition', patient.condition)
      form.append('severity', patient.severity)
      form.append('patient_name', patient.name)

      const { data } = await axios.post('/api/assess/movement/upload', form)
      const { file_id } = data

      // ── Step 2: open SSE stream for live progress ────────────────────
      const params = new URLSearchParams({
        condition:    patient.condition,
        severity:     patient.severity,
        patient_name: patient.name,
      })

      const response = await fetch(`/api/assess/movement/stream/${file_id}?${params}`)
      const reader   = response.body.getReader()
      const decoder  = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()   // keep incomplete line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const evt = JSON.parse(line.slice(6))

          if (evt.error) {
            setError(evt.error)
            setLoading(false)
            return
          }

          setProgress({ step: evt.step, label: evt.label, pct: evt.pct })

          if (evt.done) {
            setResult(evt.result)
            setAnnotatedUrl(`/api/assess/movement/video/${evt.annotated_video_id}`)
            setLoading(false)
          }
        }
      }
    } catch (e) {
      setError('Analysis failed — is the backend running on port 8000?')
      setLoading(false)
    }
  }

  const metrics = result ? [
    { label: 'Range of Motion',   value: result.range_of_motion,      max: 0.5,  invert: false },
    { label: 'Tremor Control',    value: result.tremor_index,          max: 0.15, invert: true  },
    { label: 'Symmetry',          value: result.symmetry_score,        max: 1,    invert: false },
    { label: 'Rep Consistency',   value: result.rep_speed_consistency, max: 1,    invert: false },
  ] : []

  return (
    <div className="flex-1 p-8 max-w-5xl mx-auto w-full">

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-950 text-indigo-300 border border-indigo-800">{patient.condition}</span>
          <span className="text-slate-500 text-xs capitalize">{patient.severity} severity</span>
        </div>
        <h1 className="text-2xl font-bold text-white">Movement Assessment</h1>
        <p className="text-slate-400 text-sm mt-1">Patient: <span className="text-white">{patient.name}</span></p>
      </div>

      {/* Exercise prompt */}
      <div className="bg-slate-900 border border-indigo-900 rounded-xl p-5 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 flex items-center justify-center text-xl flex-shrink-0">🏃</div>
          <div>
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-1">Today's Exercise</p>
            <h2 className="text-white font-semibold text-lg mb-2">{prompt.title}</h2>
            <p className="text-slate-300 text-sm leading-relaxed">{prompt.instruction}</p>
            <div className="flex gap-2 mt-3 flex-wrap">
              {prompt.focus.map(f => (
                <span key={f} className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-400 border border-slate-700">{f}</span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Upload / Progress / Results */}
      {!result ? (
        <div className="space-y-4">
          <DropZone onFile={handleFile} file={file} />

          {file && !loading && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <p className="text-xs text-slate-500 px-4 py-2 border-b border-slate-800">Preview</p>
              <video src={originalUrl} controls className="w-full max-h-56 bg-black" />
            </div>
          )}

          {loading && <ProgressBreadcrumbs currentStep={progress.step} currentLabel={progress.label} pct={progress.pct} />}

          {error && (
            <p className="text-red-400 text-sm bg-red-950/30 border border-red-900 rounded-lg px-4 py-3">{error}</p>
          )}

          <button
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold rounded-xl transition-colors"
          >
            {loading ? 'Analyzing…' : 'Analyze Movement'}
          </button>
        </div>
      ) : (
        <div className="space-y-6">

          {/* Side-by-side videos */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <p className="text-xs text-slate-500 px-3 py-2 border-b border-slate-800">Original</p>
              <video src={originalUrl} controls className="w-full bg-black" />
            </div>
            <div className="bg-slate-900 border border-indigo-900 rounded-xl overflow-hidden">
              <p className="text-xs text-indigo-400 px-3 py-2 border-b border-indigo-900">Skeleton Overlay</p>
              <video src={annotatedUrl} controls className="w-full bg-black" />
            </div>
          </div>

          {/* Score + metrics */}
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col items-center justify-center">
              <p className="text-slate-400 text-xs mb-1">Overall Score</p>
              <p className={`text-5xl font-bold ${
                result.score >= 75 ? 'text-green-400' :
                result.score >= 50 ? 'text-yellow-400' : 'text-red-400'
              }`}>{result.score}</p>
              <p className="text-slate-500 text-xs mt-1">out of 100</p>
            </div>
            <div className="col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
              {metrics.map(m => <ScoreMeter key={m.label} {...m} />)}
            </div>
          </div>

          {/* Coaching note */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">🧠 Coach's Observation</p>
            <p className="text-slate-200 leading-relaxed">{result.feedback}</p>
          </div>

          {/* Recommendations */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">Recommended for Next Session</p>
            <ul className="space-y-2">
              {(result.recommendations || []).map((r, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                  <span className="w-5 h-5 rounded-full bg-indigo-950 border border-indigo-800 text-indigo-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                  {r}
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={() => { setResult(null); setFile(null); setAnnotatedUrl(null); setOriginalUrl(null) }}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors text-sm"
            >
              Re-do Exercise
            </button>
            <button
              onClick={() => { onComplete(result); navigate('/voice') }}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
            >
              Next: Voice Assessment →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
