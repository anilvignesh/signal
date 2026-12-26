# Pool lockers: v0 PRD

## Problem
The swimming pool has 80 lockers with coin locks. Coins jam about 5 locks a week, and staff cannot tell which lockers are in use.

## Goals and non-goals
Goals: no jammed locks, and staff see the state of every locker at any time.
Non-goals: lockers for staff, long-term rental.

## Rules
- The pool is open from 07:00 to 21:00. A rental never runs past 21:00.
- A rental lasts 1 to 4 hours. It costs 2 euros for each started hour, taken from the member's card when the locker opens.
- A member has one locker at a time.
- A member can extend a rental once, by 30 minutes, for free. This is not possible while another member is waiting for a locker.
- After the end time there are 10 minutes of grace. After that, staff can open the locker and move the contents to the desk.

## User stories
1. **Rent a locker.** As a member, I choose a length in the app and a free locker opens, so I can store my things.
2. **Extend a rental.** As a member, I extend my rental from my phone, so I can swim a little longer.
3. **Clear a late locker.** As a staff member, I see which lockers are late and open them, so others can use them.
