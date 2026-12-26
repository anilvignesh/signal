# Appointment reminders: v1 PRD
_2026-03-02_

## Problem
Salon customers miss 14% of booked appointments (booking table, January 2026, 9,200 bookings). Each miss costs the salon about 25 euros in lost time.

## Goals and non-goals
Goals:
- Cut missed appointments from 14% to 9% within 60 days of launch, measured weekly from the booking table.

Non-goals:
- Marketing messages.
- Rescheduling by reply.

## Proposed design
A job runs every 5 minutes. It selects bookings that start in the next 24 hours and sends one text message for each through the message provider. If the provider call fails or times out, the job sends the message again on the next run.

Customers reply STOP to opt out. The opt-out is stored on the customer record and checked before each send.

The provider will always deliver within 10 seconds, so the reminder time shown to staff is the send time.

The seamless, world-class reminder experience will delight every customer.

### Data
| Field | Type | Meaning |
|---|---|---|
| booking_id | id | The booking the reminder is for |
| sent_at | time | When the provider accepted the message |

## Risks and limits
| Risk | Mitigation |
|---|---|
| Customer changed phone number | Staff see failed sends in the daily list and call the customer |
| Provider outage longer than 2 hours | |
| Volume: at most 600 messages a day, against a provider limit of 10 a second | Within the limit |

## Rollout
TBD
