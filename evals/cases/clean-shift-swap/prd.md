# Shift swap: v1 PRD
_2026-07-14_

## Problem
Shop staff who cannot work a shift phone colleagues to find cover. Managers approve the swap in a paper book. In June 2026, 41 of 610 shifts in the three pilot shops had nobody at the start time (time clock export). Each one costs the shop about 60 euros in overtime.

## Goals and non-goals
Goals:
- Cut uncovered shifts in the pilot shops from 41 a month to 20 a month within 90 days of launch, measured monthly from the time clock export.

Non-goals:
- Building the monthly rota.
- Swaps between shops.
- Pay changes. The payroll system already pays the person who clocks in.

## Terms
- Rota: the monthly list of who works which shift, held in the rota service.
- Offer: a request from one staff member for someone else to take one shift.

## Proposed design
1. A staff member opens their own shift in the staff app and taps "Offer shift". The rota service stores an offer with the status `open`. A shift can have one open offer.
2. The app shows open offers to staff in the same shop who have the same job role and are not already working at that time.
3. The first person to tap "Take shift" gets it. The rota service changes the offer from `open` to `taken` in one database update that only succeeds while the status is `open`. Anyone later sees "Already taken".
4. The shop manager approves or refuses in the app. On approval, one database transaction sets the offer to `approved` and changes the name on the rota. On refusal, the offer returns to `open`.
5. An offer that is not approved 2 hours before the shift starts gets the status `expired`. The original person stays on the rota, and both people and the manager get an app notification.

Only the owner of a shift can offer it. Only a manager of that shop can approve or refuse. The rota service checks both on every request.

## Alternatives considered
- Group chat with the manager: rejected. The two shops that tried it in May 2026 still had 12 uncovered shifts each, because the rota was not updated after the chat.
- Swaps with no manager approval: rejected. Two shifts a day need a first-aid holder, and only the manager's list shows who holds a certificate.
- Buying a rota product: rejected. The cheapest of three quotes was 9,000 euros a year, against about 15,000 euros a year in expected savings, and it needs a payroll change.

## Risks and limits
| Risk | Mitigation |
|---|---|
| The manager does not answer in time | The app reminds the manager 6 hours and 3 hours before the shift. At 2 hours the offer expires and the original person stays on the rota |
| A staff member takes shifts past the legal weekly hours | The rota service adds up the hours and refuses "Take shift" above 48 hours in a week |
| The rota service is down | The app says so and shows the manager's phone number. No offer changes state until the service is back |
| A notification is not delivered | Offers and their status also show on the app's home screen |
| Volume | At most 30 offers a day across three shops. The rota service handles 50 requests a second in the current load test |

## Rollout
One shop for two weeks, then all three. The paper book stays available for the first 30 days. To roll back, turn off the `shift_swap` setting; approved swaps stay on the rota.
