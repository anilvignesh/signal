def on_cancel(db, slot_id):
    db.execute("update slots set status = 'free' where id = ?", slot_id)


def hold_slot(db, slot_id, patient_id):
    """Give a free slot to one patient. True for the first caller, False for everyone after."""
    n = db.execute("update slots set status = 'held', patient_id = ? where id = ? and status = 'free'", patient_id, slot_id)
    return n == 1
