# Clinic waitlist: v2 PRD
_2026-05-20_

## Problem
The clinic has 35 cancelled slots a week and fills 9 of them (appointment system, April 2026). Reception phones patients one at a time and stops when the desk is busy.

## Proposed design
When an appointment is cancelled, the system finds the first 10 patients on the waitlist for that doctor and texts all 10 the free slot. A patient replies YES to take it. The system books the patient who replies.

The text names the patient, the doctor, the department and the reason for the visit, so the patient knows which appointment it is.

Every patient reads texts within 15 minutes, so an offer closes after 15 minutes.

We used to rank the waitlist by phone order, then in v1 we changed to referral date, and now in v2 the rank is by clinical priority, then referral date.

It is worth noting that, essentially, reception can simply still fill a slot by hand at any time.

### Messages
| Event | Text |
|---|---|
| Slot free | Offer with the time and how to reply |
| Slot taken

## Alternatives considered
- Phone only: rejected. Reception reaches 4 patients an hour, and slots are often under 2 hours away.
- One patient at a time by text: rejected. At 15 minutes an offer, 10 patients take 2.5 hours.

## Risks and limits
| Risk | Mitigation |
|---|---|
| Patient has no mobile phone | Reception phones them; the list marks these patients |
| Text provider down | Reception sees an alert after 3 failed sends and phones patients |
