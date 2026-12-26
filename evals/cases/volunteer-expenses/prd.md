# Volunteer expense claims: PRD

## Problem
120 volunteer drivers pay for fuel and parking and claim the money back on paper. In 2025 the treasurer handled 2,900 claims at about 6 minutes each, and drivers waited 24 days on average to be paid (treasurer's records). An audit in January 2026 found 14 claims paid with no approval on file.

## Current state
Claims are paper forms with receipts stapled to them. The charity has a staff directory with each person's name, email and coordinator. The bank accepts a payment file once a week.

## Goals and non-goals
Goals:
- The average wait falls from 24 days to 10 within 6 months, measured from submission to payment in the claims table.
- Every euro paid was approved by a person who did not make the claim.

Non-goals:
- Mileage rates. Drivers claim the amounts on their receipts.
- Company cards.

## Proposed design
**Submitting.** A driver signs in with the directory account, enters a date, a description and an amount, and adds a photo of the receipt. The service sends the claim to the driver's coordinator. If the driver is a coordinator, it goes to that person's own coordinator, so nobody receives their own claim.

**Monthly limit.** A driver can be paid at most 300 euros a month. When a claim is submitted, the service adds its amount to the total already paid to that driver this month. If the sum is above 300 euros, the claim is refused with a message.

**Approving.** The coordinator sees the receipt next to the amount and approves the claim or returns it with a comment. Each decision is saved with the person's name and the time. A returned claim goes through approval again when the driver resubmits it.

**Absence.** A coordinator who will be away hands their queue to any other coordinator until a set date. Claims in the queue, and new ones that arrive, go to that person, who can approve them in the same way.

**Paying.** Every Friday at 12:00 the service writes all approved claims to the bank's payment file. The treasurer checks the total and uploads the file. A claim gets the status `paid` with the file's number, and a claim with that status is never written again.

**Fixing mistakes.** Typing errors are common on phones: 11% of paper claims had one. A driver can edit the date, description or amount of a claim until it is in a payment file. The service keeps the old values.

**Storage.** Receipt photos hold personal data, so the service deletes them 90 days after payment. The claim's other fields are kept for 7 years, as tax law requires. Only the driver, the approver, the treasurer and the auditor can open a photo.

**Questions about a payment.** The treasurer or the auditor can question any claim for 12 months after payment. The service then shows the auditor the receipt, the amount and the approval, and the auditor marks the claim as correct or asks for the money back.

**Late claims.** Claims for costs older than 60 days are refused, even with a valid receipt. We accept that some drivers lose money: in 2025 this would have refused 9 of 2,900 claims, and the yearly accounts need a fixed cut-off. The treasurer can still pay such a claim by hand.

### Rights
| Action | Role |
|---|---|
| Submit, edit own claim | Driver, coordinator |
| Approve, return, hand over the queue | Coordinator |
| Upload the payment file | Treasurer |
| Question a payment | Treasurer, auditor |

## Alternatives considered
- Keep paper and add a second person in the office: rejected. It costs about 9,000 euros a year and drivers still post their forms.
- An expense product: rejected. The two quoted charge 4 and 6 euros per user per month, or 5,760 euros a year at the least for 120 drivers.

## Risks and limits
| Risk | Mitigation |
|---|---|
| The Friday job runs twice | A claim is linked to one payment file number in the same transaction that writes the file |
| A coordinator does not respond | A reminder after 3 days. After 7 days the claim moves to that person's coordinator |
| The same receipt is claimed twice | The service compares date, amount and driver, and marks likely repeats for the approver |
| Lost phone | Sign-in ends after 30 days, and the office can end it at once |
| Volume | About 60 claims a week and 10 GB of photos at any time |
