# Gym class booking: v1 PRD
_2026-06-15_

## Problem
The gym runs 40 classes a week with 16 places each. Members pay for priority access, but 31% of places in evening classes went to day guests (front desk log, May 2026). In the same month 52 members complained that they could not get a place.

## Current state
Places are booked by phone and written in a paper diary at the front desk. There is no booking software.

## Goals and non-goals
Goals:
- Members hold at least 85% of evening places within 60 days of launch, measured weekly from the booking table.
- Missed bookings fall from 18% to 8% of places in the same period, measured the same way.

Non-goals:
- Online payment. Guests pay at the desk, as today.
- Personal training sessions.

## Proposed design
1. Booking opens 7 days before a class for members and 2 days before for guests. Members therefore always come before guests.
2. The booking service takes a place with one database update that succeeds only while fewer than 16 places are taken. Two people cannot take the last place.
3. When a class is full, anyone can join its waitlist from 7 days before the class. When a place is freed, the service gives it to the person who joined the waitlist first and sends them an email.
4. A person who misses two booked classes in 30 days cannot make a booking for 14 days.
5. A member can turn on a weekly repeat. Every Monday at 06:00 a job books the same class for the following week for each repeat that is on. The job writes the places directly, before booking opens to anyone else.
6. A person can cancel up to 2 hours before the class. A later cancellation counts as missed.
7. A coach can add one person above the 16 places. This goes over the limit on purpose: the room is approved for 20 people, and coaches need to fit in a late arrival. The coach's name is saved with the booking.

### Who can do what
| Action | Role |
|---|---|
| Book, cancel, join a waitlist | Member, guest |
| Turn on a weekly repeat | Member |
| Add a person above the limit | Coach |

### Data
| Table | Holds | Kept for |
|---|---|---|
| bookings | person, class, status, time of change | 12 months |
| waitlist | person, class, time joined | 30 days after the class |

## Alternatives considered
- Separate places for members and guests: rejected. In May 2026, 22% of morning places were empty, and fixed shares would leave more unused.
- A ready-made booking product: rejected. The two quoted cost 190 and 240 euros a month, above the 100 euro limit the owner set.

## Risks and limits
| Risk | Mitigation |
|---|---|
| The service is down | The front desk prints the next day's bookings at 20:00 and books on paper until it is back |
| The Monday job fails or runs twice | It retries 3 times, then alerts the front desk. A unique key on person and class stops a second booking |
| Email not delivered | The booking page shows the same status |
| Volume | 640 places a week, about 2,000 changes. One small server is enough |
