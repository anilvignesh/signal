# Evidence

### E-001
**Claim:** A cancelled appointment frees its slot in the system
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/appointments.py on_cancel
**Notes:** deployed

### E-002
**Claim:** Every waitlist row has a clinical priority and a referral date
**Verdict:** PARTLY
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/waitlist.py WaitlistEntry
**Notes:** deployed. clinical_priority is required. referral_date can be empty: rows imported in 2024 have none

### E-003
**Claim:** There is a text sender
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/notify.py send_text
**Notes:** deployed. Returns None and sends nothing inside QUIET_HOURS, 20:00 to 08:00 (app/settings.py). No log line and no error

### E-004
**Claim:** Texts are rate limited
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/settings.py TEXT_RATE_PER_SECOND = 5
**Notes:** deployed

### E-005
**Claim:** A slot can be given to one patient only
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/appointments.py hold_slot
**Notes:** deployed. One conditional update: true for the first caller, false for later callers
