import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

function ScoreRing({ score }) {
  const color = score >= 75 ? '#22c55e' : score >= 50 ? '#eab308' : '#ef4444'
  const r = 54
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  return (
    <div className="relative w-36 h-36 flex items-center justify-center">
      <svg className="absolute inset-0 -rotate-90" width="144" height="144">
        <circle cx="72" cy="72" r={r} fill="none" stroke="#1e293b" strokeWidth="10" />
        <circle
          cx="72" cy="72" r={r} fill="none"
          stroke={color} strokeWidth="10"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1.2s ease' }}
        />
      </svg>
      <div className="text-center z-10">
        <p className="text-4xl font-bold text-white">{score}</p>
        <p className="text-slate-400 text-xs">/ 100</p>
      </div>
    </div>
  )
}

function MiniCard({ label, score }) {
  const color = score >= 75 ? 'text-green-400 border-green-800' : score >= 50 ? 'text-yellow-400 border-yellow-800' : 'text-red-400 border-red-800'
  return (
    <div className={`bg-slate-900 border rounded-lg px-3 py-2 text-center ${color}`}>
      <p className="text-xl font-bold">{score}</p>
      <p className="text-slate-400 text-xs mt-0.5">{label}</p>
    </div>
  )
}

export default function Report({ patient, movementResult, voiceResult }) {
  const navigate = useNavigate()
  const [summary,    setSummary]    = useState(null)
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState('')
  const [emailState, setEmailState] = useState('idle')    // idle | sending | sent | failed
  const [calState,   setCalState]   = useState('idle')
  const [calLink,    setCalLink]    = useState('')
  const [meetLink,   setMeetLink]   = useState('')

  useEffect(() => {
    if (!patient) { navigate('/'); return }
    generateReport(false)
  }, [])

  const generateReport = async (sendEmail) => {
    setLoading(true)
    setError('')
    try {
      const { data } = await axios.post('http://localhost:8000/report/generate', {
        patient_name:    patient.name,
        condition:       patient.condition,
        severity:        patient.severity,
        caregiver_email: sendEmail ? (patient.caregiver_email || '') : '',
        movement_result: movementResult || null,
        voice_result:    voiceResult    || null,
      })
      setSummary(data.summary)
      if (sendEmail && data.email_sent) setEmailState('sent')
      else if (sendEmail)               setEmailState('failed')
    } catch (e) {
      setError('Failed to generate report. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const scheduleAppointment = async () => {
    setCalState('scheduling')
    try {
      const { data } = await axios.post('http://localhost:8000/report/schedule', {
        patient_name:    patient.name,
        condition:       patient.condition,
        caregiver_email: patient.caregiver_email || '',
        flag_reason:     summary?.flag_reason || '',
      })
      if (data.success) {
        setCalState('scheduled')
        setCalLink(data.event_link || '')
        setMeetLink(data.meet_link || '')
      } else {
        setCalState('failed')
      }
    } catch {
      setCalState('failed')
    }
  }

  const sendEmail = async () => {
    if (!patient.caregiver_email) return
    setEmailState('sending')
    try {
      const { data } = await axios.post('http://localhost:8000/report/generate', {
        patient_name:    patient.name,
        condition:       patient.condition,
        severity:        patient.severity,
        caregiver_email: patient.caregiver_email,
        movement_result: movementResult || null,
        voice_result:    voiceResult    || null,
      })
      setEmailState(data.email_sent ? 'sent' : 'failed')
    } catch {
      setEmailState('failed')
    }
  }

  if (!patient) return null

  return (
    <div className="flex-1 p-8 max-w-4xl mx-auto w-full">

      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-1">
          <span className="px-2 py-0.5 rounded text-xs font-medium bg-indigo-950 text-indigo-300 border border-indigo-800">{patient.condition}</span>
          <span className="text-slate-500 text-xs capitalize">{patient.severity} severity</span>
        </div>
        <h1 className="text-2xl font-bold text-white">Session Report</h1>
        <p className="text-slate-400 text-sm mt-1">Patient: <span className="text-white">{patient.name}</span></p>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-slate-400">Claude is generating your session summary…</p>
        </div>
      )}

      {error && !loading && (
        <div className="bg-red-950/30 border border-red-900 rounded-xl px-5 py-4 text-red-400 text-sm mb-6">
          {error}
          <button onClick={() => generateReport(false)} className="ml-4 underline text-red-300 hover:text-red-200">Retry</button>
        </div>
      )}

      {!loading && summary && (
        <div className="space-y-6">

          {/* Overall score + flag banner */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center gap-8">
              <ScoreRing score={summary.overall_score ?? 0} />
              <div className="flex-1">
                <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-2">Overall Session Score</p>
                <p className="text-slate-200 leading-relaxed text-sm">{summary.summary}</p>
                {summary.flag_for_review && (
                  <div className="mt-3 flex items-center gap-2 text-yellow-400 text-sm bg-yellow-950/30 border border-yellow-800 rounded-lg px-3 py-2">
                    <span>⚠</span>
                    <span>Review recommended — one or more scores fell below clinical threshold. Please consult your therapist.</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Assessment cards */}
          <div className="grid grid-cols-2 gap-4">
            {/* Movement */}
            <div className={`bg-slate-900 border rounded-xl p-5 ${movementResult ? 'border-slate-700' : 'border-slate-800 opacity-50'}`}>
              <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">Movement Assessment</p>
              {movementResult ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <MiniCard label="Overall" score={movementResult.score ?? 0} />
                    <MiniCard label="Symmetry" score={Math.round((movementResult.symmetry_score ?? 0) * 100)} />
                  </div>
                  <p className="text-slate-400 text-xs leading-relaxed line-clamp-3">{movementResult.feedback}</p>
                </>
              ) : (
                <p className="text-slate-500 text-sm">— Skipped this session</p>
              )}
            </div>

            {/* Voice */}
            <div className={`bg-slate-900 border rounded-xl p-5 ${voiceResult ? 'border-slate-700' : 'border-slate-800 opacity-50'}`}>
              <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-3">Voice Assessment</p>
              {voiceResult ? (
                <>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <MiniCard label="Overall" score={voiceResult.score ?? 0} />
                    <MiniCard label="Clarity" score={voiceResult.clarity_score ?? 0} />
                  </div>
                  <p className="text-slate-400 text-xs leading-relaxed line-clamp-3">{voiceResult.feedback}</p>
                  {voiceResult.flag_concern && (
                    <p className="text-yellow-500 text-xs mt-2">⚠ Clinical concern flagged</p>
                  )}
                </>
              ) : (
                <p className="text-slate-500 text-sm">— Skipped this session</p>
              )}
            </div>
          </div>

          {/* Next steps */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-wide mb-4">Recommended Next Steps</p>
            <ul className="space-y-3">
              {(summary.next_steps || []).map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-300">
                  <span className="w-5 h-5 rounded-full bg-indigo-950 border border-indigo-800 text-indigo-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ul>
          </div>

          {/* Encouragement */}
          {summary.encouragement && (
            <div className="bg-indigo-950/40 border border-indigo-800 rounded-xl px-5 py-4">
              <p className="text-indigo-200 italic text-sm">"{summary.encouragement}"</p>
            </div>
          )}

          {/* AgentMail send */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="text-sm font-medium text-white mb-0.5">Send Report to Caregiver</p>
                <p className="text-slate-400 text-xs">
                  {patient.caregiver_email
                    ? <>Via AgentMail → <span className="text-indigo-300">{patient.caregiver_email}</span></>
                    : 'No caregiver email entered at intake'}
                </p>
              </div>

              {patient.caregiver_email ? (
                <button
                  onClick={sendEmail}
                  disabled={emailState === 'sending' || emailState === 'sent'}
                  className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                    emailState === 'sent'    ? 'bg-green-800 text-green-200 cursor-default' :
                    emailState === 'failed'  ? 'bg-red-800 hover:bg-red-700 text-red-200' :
                    emailState === 'sending' ? 'bg-slate-700 text-slate-400 cursor-wait' :
                    'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                >
                  {emailState === 'sent'    && <><span>✓</span> Sent via AgentMail</>}
                  {emailState === 'sending' && <><span className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" /> Sending…</>}
                  {emailState === 'failed'  && <>✗ Failed — Retry</>}
                  {emailState === 'idle'    && <>📨 Send Report</>}
                </button>
              ) : (
                <span className="text-slate-600 text-xs italic">Add email at intake to enable</span>
              )}
            </div>
          </div>

          {/* Composio — Google Calendar scheduling */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="text-sm font-medium text-white mb-0.5 flex items-center gap-2">
                  Schedule Follow-up Appointment
                  {summary?.flag_for_review && (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-yellow-950 text-yellow-400 border border-yellow-800">Recommended</span>
                  )}
                </p>
                <p className="text-slate-400 text-xs">
                  Via Composio → Google Calendar · Booked 48 hours from now
                </p>
                {calState === 'scheduled' && (
                  <div className="flex gap-3 mt-1">
                    {calLink && <a href={calLink} target="_blank" rel="noreferrer" className="text-indigo-400 text-xs underline">View in Calendar →</a>}
                    {meetLink && <a href={meetLink} target="_blank" rel="noreferrer" className="text-green-400 text-xs underline">Join Google Meet →</a>}
                  </div>
                )}
              </div>

              <button
                onClick={scheduleAppointment}
                disabled={calState === 'scheduling' || calState === 'scheduled'}
                className={`px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 ${
                  calState === 'scheduled' ? 'bg-green-800 text-green-200 cursor-default' :
                  calState === 'failed'    ? 'bg-red-800 hover:bg-red-700 text-red-200' :
                  calState === 'scheduling'? 'bg-slate-700 text-slate-400 cursor-wait' :
                  'bg-emerald-700 hover:bg-emerald-600 text-white'
                }`}
              >
                {calState === 'scheduled'  && <>✓ Appointment Scheduled</>}
                {calState === 'scheduling' && <><span className="w-4 h-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" /> Scheduling…</>}
                {calState === 'failed'     && <>✗ Failed — Retry</>}
                {calState === 'idle'       && <>📅 Schedule Appointment</>}
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => navigate('/voice')}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-lg transition-colors text-sm"
            >
              ← Back to Voice
            </button>
            <button
              onClick={() => { window.location.href = '/' }}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition-colors"
            >
              Start New Session
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
