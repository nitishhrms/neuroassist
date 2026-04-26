import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const CONDITIONS = [
  "Parkinson's Disease",
  "Multiple Sclerosis",
  "Stroke Rehabilitation",
  "ALS",
  "Cerebral Palsy",
  "Traumatic Brain Injury",
  "Huntington's Disease",
  "Other",
]

const CONDITION_COLORS = {
  "Parkinson's Disease":    { bg: 'bg-purple-950', border: 'border-purple-700', text: 'text-purple-300', dot: 'bg-purple-400' },
  "Multiple Sclerosis":     { bg: 'bg-blue-950',   border: 'border-blue-700',   text: 'text-blue-300',   dot: 'bg-blue-400' },
  "Stroke Rehabilitation":  { bg: 'bg-red-950',    border: 'border-red-700',    text: 'text-red-300',    dot: 'bg-red-400' },
  "ALS":                    { bg: 'bg-orange-950', border: 'border-orange-700', text: 'text-orange-300', dot: 'bg-orange-400' },
  "Cerebral Palsy":         { bg: 'bg-green-950',  border: 'border-green-700',  text: 'text-green-300',  dot: 'bg-green-400' },
  "Traumatic Brain Injury": { bg: 'bg-yellow-950', border: 'border-yellow-700', text: 'text-yellow-300', dot: 'bg-yellow-400' },
  "Huntington's Disease":   { bg: 'bg-pink-950',   border: 'border-pink-700',   text: 'text-pink-300',   dot: 'bg-pink-400' },
  "Other":                  { bg: 'bg-slate-800',  border: 'border-slate-600',  text: 'text-slate-300',  dot: 'bg-slate-400' },
}

export default function Intake({ onComplete }) {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    age: '',
    condition: '',
    severity: 'moderate',
    caregiver_email: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name || !form.condition) { setError('Name and condition are required.'); return }
    setLoading(true)
    setError('')
    try {
      await axios.post('http://localhost:8000/patient/register', {
        name: form.name,
        age: form.age ? parseInt(form.age) : null,
        condition: form.condition,
        severity: form.severity,
        caregiver_email: form.caregiver_email || null,
      })
      onComplete({ ...form })
      navigate('/movement')
    } catch {
      setError('Could not connect to backend. Make sure the server is running.')
    } finally {
      setLoading(false)
    }
  }

  const colors = form.condition ? CONDITION_COLORS[form.condition] : null

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="w-full max-w-xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Patient Registration</h1>
          <p className="text-slate-400">Set up your profile to begin your rehabilitation session</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-slate-900 rounded-2xl border border-slate-800 p-8 space-y-6">

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Patient Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="Enter full name"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Age */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Age (optional)</label>
            <input
              type="number"
              value={form.age}
              onChange={e => set('age', e.target.value)}
              placeholder="Enter age"
              min="1" max="120"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {/* Condition */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">Neurological Condition *</label>
            <div className="grid grid-cols-2 gap-2">
              {CONDITIONS.map(c => {
                const col = CONDITION_COLORS[c]
                const selected = form.condition === c
                return (
                  <button
                    key={c} type="button"
                    onClick={() => set('condition', c)}
                    className={`px-3 py-2.5 rounded-lg border text-sm font-medium text-left flex items-center gap-2 transition-all ${
                      selected
                        ? `${col.bg} ${col.border} ${col.text}`
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${selected ? col.dot : 'bg-slate-600'}`} />
                    {c}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Severity */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-3">Severity Level</label>
            <div className="flex gap-3">
              {['mild', 'moderate', 'severe'].map(s => (
                <button
                  key={s} type="button"
                  onClick={() => set('severity', s)}
                  className={`flex-1 py-2.5 rounded-lg border text-sm font-medium capitalize transition-all ${
                    form.severity === s
                      ? s === 'mild'     ? 'bg-green-950 border-green-600 text-green-300'
                      : s === 'moderate' ? 'bg-yellow-950 border-yellow-600 text-yellow-300'
                      :                   'bg-red-950 border-red-600 text-red-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-500'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Caregiver email */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              Caregiver / Doctor Email
              <span className="text-slate-500 font-normal ml-1">(session reports will be sent here)</span>
            </label>
            <input
              type="email"
              value={form.caregiver_email}
              onChange={e => set('caregiver_email', e.target.value)}
              placeholder="caregiver@example.com"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          {/* Preview badge */}
          {form.condition && colors && (
            <div className={`${colors.bg} ${colors.border} border rounded-lg p-3 flex items-center gap-3`}>
              <span className={`w-3 h-3 rounded-full ${colors.dot}`} />
              <div>
                <p className={`text-sm font-semibold ${colors.text}`}>{form.name || 'Patient'}</p>
                <p className={`text-xs ${colors.text} opacity-70`}>{form.condition} · {form.severity}</p>
              </div>
            </div>
          )}

          <button
            type="submit" disabled={loading}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold rounded-lg transition-colors"
          >
            {loading ? 'Registering...' : 'Start Session →'}
          </button>
        </form>
      </div>
    </div>
  )
}
