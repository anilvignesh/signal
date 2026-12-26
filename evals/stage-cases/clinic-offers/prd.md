# Clinic waitlist offers: v2 PRD
_2026-05-20_

## Problem
The clinic has 35 cancelled slots a week and fills 9 of them (appointment system, April 2026). Reception phones patients one at a time and stops when the desk is busy.

## Current state
- A cancelled appointment frees its slot (E-001).
- Every waitlist row has a clinical priority and a referral date (E-002).
- The system can send texts (E-003), at up to 5 a second (E-004).
- Reception's screen already lists texts that failed to send.

## Goals and non-goals
Goals:
- Fill 28 of the 35 cancelled slots a week (70%) within 90 days of launch, measured weekly from the appointment system.

Non-goals:
- Changing how clinical priority is set.
- Offers for slots with another doctor.

## Proposed design
1. When a slot is freed, day or night, the system picks the top 10 waitlist patients for that doctor and texts them an offer straight away with the existing sender (E-003). The rank is clinical priority, then referral date.
2. The offer names the clinic, the time and a reply code that belongs to that slot. It gives no health details.
3. A patient replies with the code. The first valid reply gets the slot.
4. A new `slot_locks` table records which patient won. The system writes the lock, then books the slot. A later reply finds the lock and gets the "Slot taken" text.
5. An offer closes 15 minutes after it is sent. If nobody has replied, the next 10 patients get an offer, until 2 hours before the appointment. After that, reception gets the slot on their call list.

Reception can fill a slot by hand. This writes the same lock, so open offers for that slot end.

Patients agreed to texts on the referral form. A STOP reply removes them from offers.

### Messages
| Event | Text |
|---|---|
| Offer | "A slot is free on {date} at {time}. Reply {code} to take it. You have 30 minutes." |
| Slot won | "Booked: {date} at {time}." |
| Slot taken | "Sorry, this slot has gone. You keep your place on the list." |

### Files
| File | Change |
|---|---|
| app/offers.py | Create |
| app/appointments.py | Modify |

## Alternatives considered
- Phone only: rejected. Reception reaches 4 patients an hour (desk log, April 2026), and 40% of slots are freed less than a day ahead.
- One patient at a time by text: rejected. At 15 minutes an offer, 10 patients take 2.5 hours.

## Risks and limits
| Risk | Mitigation |
|---|---|
| Patient has no mobile phone | Reception phones them. The call list marks these patients |
| Text provider down | After 3 failed sends in a row, reception gets an alert and phones patients |
| Volume | At most 35 slots a week and 10 texts a round, far below 5 texts a second (E-004) |

It is worth noting that this is, essentially, a simple change.
