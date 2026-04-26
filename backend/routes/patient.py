from fastapi import APIRouter
from models.schemas import Patient

router = APIRouter()

# In-memory session store (sufficient for hackathon demo)
current_patient: dict = {}


@router.post("/register")
def register_patient(patient: Patient):
    current_patient.clear()
    current_patient.update(patient.model_dump())
    return {"message": "Patient registered", "patient": current_patient}


@router.get("/current")
def get_current_patient():
    if not current_patient:
        return {"message": "No patient registered"}
    return current_patient
