MAX_LOAN_DAYS = 365
STATUSES = ("open", "returned", "lost")


def close(db, loan_id, status):
    if status not in STATUSES:
        raise ValueError(status)
    db.execute("update loans set status = ? where id = ?", status, loan_id)
