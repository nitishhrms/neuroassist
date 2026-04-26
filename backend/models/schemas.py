from pydantic import BaseModel
from typing import Optional
from enum import Enum


class Condition(str, Enum):
    parkinsons = "Parkinson's Disease"
    ms = "Multiple Sclerosis"
    stroke = "Stroke Rehabilitation"
    als = "ALS"
    cerebral_palsy = "Cerebral Palsy"
    tbi = "Traumatic Brain Injury"
    huntingtons = "Huntington's Disease"
    other = "Other"


class Severity(str, Enum):
    mild = "mild"
    moderate = "moderate"
    severe = "severe"


class Patient(BaseModel):
    name: str
    condition: Condition
    severity: Severity
    age: Optional[int] = None
    caregiver_email: Optional[str] = None


class MovementResult(BaseModel):
    patient_name: str
    condition: str
    score: float
    tremor_index: Optional[float] = None
    range_of_motion: Optional[float] = None
    symmetry_score: Optional[float] = None
    rep_speed_consistency: Optional[float] = None
    feedback: str
    recommendations: list[str]


class VoiceResult(BaseModel):
    patient_name: str
    condition: str
    score: float
    pitch_variance: Optional[float] = None
    speech_rate: Optional[float] = None
    pause_frequency: Optional[float] = None
    volume_consistency: Optional[float] = None
    feedback: str
    recommendations: list[str]


class SessionReport(BaseModel):
    patient: Patient
    movement_result: Optional[MovementResult] = None
    voice_result: Optional[VoiceResult] = None
    overall_score: float
    summary: str
    next_steps: list[str]
    email_sent: bool = False
