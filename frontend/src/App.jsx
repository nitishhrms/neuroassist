import { Routes, Route, useLocation } from 'react-router-dom'
import { useState } from 'react'
import Intake from './pages/Intake'
import Movement from './pages/Movement'
import Voice from './pages/Voice'
import Report from './pages/Report'

const STEPS = [
  { path: '/',         label: 'Patient Intake' },
  { path: '/movement', label: 'Movement' },
  { path: '/voice',    label: 'Voice' },
  { path: '/report',   label: 'Report' },
]

function StepBar({ currentPath }) {
  const idx = STEPS.findIndex(s => s.path === currentPath)
  return (
    <div className="flex items-center justify-center gap-0 py-4 px-6 bg-slate-900 border-b border-slate-800">
      {STEPS.map((step, i) => (
        <div key={step.path} className="flex items-center">
          <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            i === idx
              ? 'bg-indigo-600 text-white'
              : i < idx
              ? 'text-indigo-400'
              : 'text-slate-500'
          }`}>
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
              i < idx ? 'bg-indigo-500 text-white' : i === idx ? 'bg-white text-indigo-600' : 'bg-slate-700 text-slate-400'
            }`}>{i < idx ? '✓' : i + 1}</span>
            {step.label}
          </div>
          {i < STEPS.length - 1 && (
            <div className={`w-8 h-0.5 mx-1 ${i < idx ? 'bg-indigo-500' : 'bg-slate-700'}`} />
          )}
        </div>
      ))}
    </div>
  )
}

function Header() {
  return (
    <div className="flex items-center gap-3 px-6 py-4 bg-slate-900 border-b border-slate-800">
      <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold text-sm">N</div>
      <div>
        <span className="text-white font-semibold text-lg">NeuroAssist</span>
        <span className="text-slate-400 text-sm ml-2">AI Rehabilitation Agent</span>
      </div>
      <div className="ml-auto flex gap-2">
        <span className="px-2 py-1 rounded text-xs bg-indigo-950 text-indigo-300 border border-indigo-800 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />Claude
        </span>
        <span className="px-2 py-1 rounded text-xs bg-emerald-950 text-emerald-300 border border-emerald-800 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />Nozomio Nia
        </span>
        <span className="px-2 py-1 rounded text-xs bg-blue-950 text-blue-300 border border-blue-800 flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />AgentMail
        </span>
      </div>
    </div>
  )
}

export default function App() {
  const location = useLocation()
  const [patient, setPatient] = useState(null)
  const [movementResult, setMovementResult] = useState(null)
  const [voiceResult, setVoiceResult] = useState(null)

  return (
    <div className="min-h-screen flex flex-col bg-slate-950">
      <Header />
      <StepBar currentPath={location.pathname} />
      <main className="flex-1 flex flex-col">
        <Routes>
          <Route path="/"         element={<Intake onComplete={setPatient} />} />
          <Route path="/movement" element={<Movement patient={patient} onComplete={setMovementResult} />} />
          <Route path="/voice"    element={<Voice patient={patient} onComplete={setVoiceResult} />} />
          <Route path="/report"   element={<Report patient={patient} movementResult={movementResult} voiceResult={voiceResult} />} />
        </Routes>
      </main>
    </div>
  )
}
