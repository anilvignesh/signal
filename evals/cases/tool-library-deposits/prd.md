# Tool library deposits: v1 PRD
_2026-04-11_

## Problem
Members of the tool library return 8% of tools damaged or not at all (loan log, 2025, 3,100 loans). The library pays about 11,000 euros a year for replacements.

## Goals and non-goals
Goals:
- Recover at least 60% of replacement cost in the first 6 months, measured from the loan log and the payments ledger.

Non-goals:
- Insurance for members.
- Late fees.

## Proposed design
When a member borrows a tool worth more than 50 euros, the app takes a deposit by card. On return, a volunteer marks the tool as fine or damaged. If it is fine, the app refunds the deposit. If it is damaged, the library keeps the deposit.

The volunteer's app calls the payment provider for the refund and then marks the loan closed. The two steps are separate calls.

Any signed-in member can open the loan screen by its web address, change the loan status, and trigger the refund.

The old loan screen is a terrible mess that nobody can understand, so it is replaced.

#### Deposit amounts
| Tool value | Deposit |
|---|---|
| 50 to 200 euros | 20 euros |
| Over 200 euros | 60 euros |

## Alternatives considered
- Card hold with no charge: rejected.
- Yearly damage fee for all members: rejected. A survey of 140 members in March 2026 showed 61% would leave over a fee.

## Risks and limits
| Risk | Mitigation |
|---|---|
| Member disputes a damage decision | A second volunteer reviews photos within 3 days; see the [dispute steps](#dispute-steps) |
| Payment provider down at the counter | The volunteer records the loan on paper and the app takes the deposit when service returns |

Refunds usually go through fairly soon.
