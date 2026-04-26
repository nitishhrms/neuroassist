"""
Run once before the hackathon demo:
  python nozomio_seed.py

Seeds the Nozomio knowledge base with condition-specific exercise protocols
and clinical benchmarks for all 7 supported neurological conditions.
"""
import asyncio
import httpx
import os
from dotenv import load_dotenv

load_dotenv("../.env")

API_KEY = os.getenv("NOZOMIO_API_KEY")
BASE_URL = "https://api.nozomio.com/v1"  # replace with actual URL from Nozomio docs

DOCUMENTS = [
    {
        "title": "Parkinson's Disease — Physiotherapy Protocols",
        "content": """
Parkinson's Disease Exercise Protocols:
- LSVT BIG: Large-amplitude whole-body movements to counteract motor symptoms
- Treadmill training: Rhythmic walking with auditory cues at 0.5–1.5 mph
- Tai Chi: Balance and flexibility training, proven to reduce fall risk by 35%
- Resistance training: Target major muscle groups 2-3x/week
- Boxing therapy (Rock Steady): Non-contact boxing for coordination and strength

Benchmarks (mild): tremor <0.02, ROM >0.30, symmetry >0.85
Benchmarks (moderate): tremor <0.05, ROM >0.20, symmetry >0.70
Benchmarks (severe): tremor <0.10, ROM >0.10, symmetry >0.55

Voice protocols:
- LSVT LOUD: High-effort phonation to increase vocal loudness
- Target: speech rate 100–120 wpm, pitch variance >15 Hz
- Exercises: sustained 'ahh', pitch glides, sentence repetition
        """,
        "metadata": {"condition": "Parkinson's Disease"}
    },
    {
        "title": "Multiple Sclerosis — Physiotherapy Protocols",
        "content": """
Multiple Sclerosis Exercise Protocols:
- Aquatic therapy: Reduces heat sensitivity during exercise
- Yoga and stretching: Addresses spasticity and flexibility
- Resistance training at low intensity with longer rest periods
- Balance training: Single-leg stands, wobble boards
- Energy conservation techniques: Pacing strategies to manage fatigue

Benchmarks (mild): tremor <0.01, ROM >0.35, symmetry >0.88
Benchmarks (moderate): tremor <0.03, ROM >0.25, symmetry >0.72
Benchmarks (severe): tremor <0.07, ROM >0.15, symmetry >0.58

Voice protocols:
- Breath support exercises for fatigue-related dysarthria
- Slow, deliberate speech at 100–130 wpm
- Vocal strengthening with sustained phonation
        """,
        "metadata": {"condition": "Multiple Sclerosis"}
    },
    {
        "title": "Stroke Rehabilitation — Physiotherapy Protocols",
        "content": """
Stroke Rehabilitation Exercise Protocols:
- Constraint-Induced Movement Therapy (CIMT): Force use of affected limb
- Mirror therapy: Visual feedback for motor re-learning
- Task-specific training: ADL practice (reaching, grasping, transfers)
- Gait retraining with assistive devices
- Electrical stimulation for muscle activation

Benchmarks (mild): tremor <0.01, ROM >0.40, symmetry >0.80
Benchmarks (moderate): tremor <0.03, ROM >0.25, symmetry >0.60
Benchmarks (severe): tremor <0.06, ROM >0.12, symmetry >0.45

Voice protocols:
- Speech-Language Therapy for aphasia
- Melodic Intonation Therapy for expressive aphasia
- Augmentative communication support
        """,
        "metadata": {"condition": "Stroke Rehabilitation"}
    },
    {
        "title": "ALS — Physiotherapy Protocols",
        "content": """
ALS Exercise Protocols:
- Low to moderate aerobic exercise to preserve function
- Range-of-motion exercises to prevent contractures
- Breathing exercises: Diaphragmatic training
- Energy conservation and adaptive equipment training
- Hydrotherapy for low-load strengthening

Benchmarks (mild): tremor <0.02, ROM >0.30, symmetry >0.82
Benchmarks (moderate): tremor <0.05, ROM >0.18, symmetry >0.65
Benchmarks (severe): tremor <0.09, ROM >0.08, symmetry >0.50

Voice protocols:
- Pacing strategies and low-effort speech
- AAC device training as speech deteriorates
- Speech banking (recording voice for future synthesis)
        """,
        "metadata": {"condition": "ALS"}
    },
    {
        "title": "Cerebral Palsy — Physiotherapy Protocols",
        "content": """
Cerebral Palsy Exercise Protocols:
- Bobath/NDT approach: Normalizing tone and movement patterns
- Hippotherapy: Horseback riding for core stability
- Constraint-induced movement therapy for hemiplegia
- Hydrotherapy for spasticity management
- Functional electrical stimulation

Benchmarks (mild): tremor <0.03, ROM >0.28, symmetry >0.78
Benchmarks (moderate): tremor <0.06, ROM >0.18, symmetry >0.62
Benchmarks (severe): tremor <0.11, ROM >0.09, symmetry >0.48

Voice protocols:
- Articulation therapy for dysarthria
- Breath support and phonation exercises
- AAC training for non-verbal patients
        """,
        "metadata": {"condition": "Cerebral Palsy"}
    },
    {
        "title": "Traumatic Brain Injury — Physiotherapy Protocols",
        "content": """
TBI Rehabilitation Exercise Protocols:
- Cognitive-motor dual-task training
- Balance retraining: Vestibular rehabilitation
- Strength training to address hemiparesis
- Aerobic conditioning at low-moderate intensity
- ADL retraining with occupational therapy

Benchmarks (mild): tremor <0.01, ROM >0.38, symmetry >0.87
Benchmarks (moderate): tremor <0.04, ROM >0.24, symmetry >0.68
Benchmarks (severe): tremor <0.08, ROM >0.11, symmetry >0.52

Voice protocols:
- Cognitive-linguistic therapy
- Slowed speech rate for clarity
- Word-finding and narrative exercises
        """,
        "metadata": {"condition": "Traumatic Brain Injury"}
    },
    {
        "title": "Huntington's Disease — Physiotherapy Protocols",
        "content": """
Huntington's Disease Exercise Protocols:
- Aerobic exercise: Cycling, walking — shown to slow motor decline
- Gait training with visual and auditory cues
- Balance exercises to reduce fall risk
- Yoga for flexibility and mindfulness
- Strengthening to counteract chorea impact on ADLs

Benchmarks (mild): tremor <0.04, ROM >0.25, symmetry >0.75
Benchmarks (moderate): tremor <0.08, ROM >0.15, symmetry >0.58
Benchmarks (severe): tremor <0.14, ROM >0.07, symmetry >0.42

Voice protocols:
- Speech intelligibility training
- Rate control strategies
- AAC planning for future communication needs
        """,
        "metadata": {"condition": "Huntington's Disease"}
    },
]


async def seed():
    print("Seeding Nozomio knowledge base...")
    async with httpx.AsyncClient() as client:
        for doc in DOCUMENTS:
            try:
                r = await client.post(
                    f"{BASE_URL}/documents",
                    headers={"Authorization": f"Bearer {API_KEY}"},
                    json=doc,
                    timeout=15.0,
                )
                r.raise_for_status()
                print(f"  ✓ {doc['title']}")
            except Exception as e:
                print(f"  ✗ {doc['title']}: {e}")
    print("Done.")


if __name__ == "__main__":
    asyncio.run(seed())
