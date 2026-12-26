class WaitlistEntry:
    patient_id: int
    doctor_id: int
    clinical_priority: int      # 1 is most urgent, required
    referral_date: "date | None"  # empty for rows imported in 2024


def for_doctor(db, doctor_id):
    return db.query(WaitlistEntry, doctor_id=doctor_id)
