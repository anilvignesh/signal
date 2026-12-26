# Parcel lockers: v1 PRD
_2026-06-08_

## Problem
Couriers fail to deliver 22% of parcels on the first try in the two pilot districts (delivery log, May 2026, 18,400 parcels). A second try costs 3.10 euros.

## Goals and non-goals
Goals:
- Cut failed first tries from 22% to 12% in the pilot districts within 90 days, measured from the delivery log.

Non-goals:
- Returns through lockers.
- Lockers outside the two pilot districts.

## Proposed design
A courier scans a parcel at the locker. The locker service picks a free door, opens it and creates a 4 digit code. The customer gets the code by text and types it at the locker to open the door.

The code does not expire and there is no limit on wrong tries.

Lockers send door events to the locker service over a mobile connection. If a locker is offline, doors do not open.

The service keeps every door event and every photo of each parcel for as long as the company exists.

Parcels stay in a locker until the customer collects them.

The platform leverages synergistic edge capabilities to unlock last-mile value.

Pick-up works as described in story LK-14.

## Risks and limits
| Risk | Mitigation |
|---|---|
| Parcel too large for any door | The courier scans it as oversize and delivers to the home address |
| Locker offline | |
| Door jams | The locker marks the door out of use and offers another; support gets an alert |

## Alternatives considered

## Alternatives considered
- Partner shops: rejected. Shops in the pilot districts close at 18:00, and 70% of failed deliveries are to people who work until then.
- Second try in the evening: rejected. The evening route costs 4.20 euros a parcel.
