# Tool library deposits: v1 PRD
_2026-04-11_

## Problem
Members of the tool library return 8% of tools damaged or not at all: 248 of 3,100 loans (loan log, 2025). The library pays about 11,000 euros a year for replacements.

## Current state
- The app can charge and refund a card (E-001).
- A volunteer can already close a loan as `returned`, `lost` or `damaged` (E-002).
- A loan can last up to 365 days (E-003).
- The app checks the role of each signed-in person (E-006).
- Members already get an email receipt for each card payment.

## Goals and non-goals
Goals:
- Recover 60% of the yearly replacement cost (6,600 euros) from kept deposits in the first 12 months, measured from the payments ledger.

Non-goals:
- Insurance for members.
- Late fees.

## Proposed design
1. When a member borrows a tool worth more than 50 euros, the app charges a deposit of 20 euros. If the charge fails, the loan does not start.
2. On return, a volunteer marks the tool as fine or damaged and takes a photo. Photos go to a new `damage_photos` store built for this feature.
3. If the tool is fine, the app closes the loan and records a refund as `due` in the same database transaction. A job then refunds the deposit to the same card and marks the refund `done`. The job skips refunds that are `done`.
4. If the tool is damaged or lost, the library keeps the deposit.
5. A volunteer can waive the deposit for a member who cannot pay. The app records who waived it and why.

A loan that is 30 days past its end date is marked `lost`.

### Who can do what
| Action | Role |
|---|---|
| Close a loan | Volunteer, manager |
| Waive a deposit | Manager only |

### Deposit by tool value
| Tool value | Deposit |
|---|---|
| Under 50 euros | None |
| 50 euros and over | 20 euros |

### Files
| File | Change |
|---|---|
| app/deposits.py | Create |
| app/loans.py | Modify |

## Alternatives considered
- Card hold with no charge: rejected. Card holds end after 7 days and the average loan is 12 days (loan log, 2025).
- Yearly damage fee for all members: rejected. In a survey of 140 members in March 2026, 61% said they would leave over a fee.

## Risks and limits
| Risk | Mitigation |
|---|---|
| Member disputes a damage decision | A second volunteer reviews the photo within 3 days. A manager decides if they disagree |
| Payment provider down at the counter | The loan does not start. The volunteer offers a tool worth less than 50 euros |
| Volume | About 60 loans a week. The provider allows 25 requests a second |

This robust, seamless flow protects the library.
