# Evidence

### E-001
**Claim:** The app can charge and refund a card
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/payments.py charge, refund
**Notes:** deployed. charge sends an idempotency key. refund tries 3 times on a timeout and sends no key

### E-002
**Claim:** A loan can have the status damaged
**Verdict:** NOT FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/loans.py STATUSES = open, returned, lost
**Notes:** nowhere. close() raises on any other status

### E-003
**Claim:** Loans have a maximum length
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/loans.py MAX_LOAN_DAYS = 365
**Notes:** deployed

### E-004
**Claim:** Card refunds have a time limit
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/payments.py REFUND_WINDOW_DAYS = 180
**Notes:** deployed. The provider refuses refunds on older charges

### E-005
**Claim:** The app can store photos against a record
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/photos.py attach
**Notes:** deployed. Works for any kind of record. Photos are deleted after 2 years

### E-006
**Claim:** The app checks roles
**Verdict:** FOUND
**Searched:** app/ at main, all four modules, git log on main
**Ref:** main@{{SHA}}
**Evidence:** app/roles.py CAN
**Notes:** deployed. member, volunteer and manager
