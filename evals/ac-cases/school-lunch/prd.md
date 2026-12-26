# School lunch orders: v0 PRD

## Problem
Parents order school lunches by email. The kitchen throws away about 40 meals a week, and last term 3 children were served a dish with an allergen listed on their form.

## Goals and non-goals
Goals: fewer than 10 wasted meals a week, and no child is served a listed allergen.
Non-goals: breakfast, payments in cash.

## Rules
- A meal costs 4.50 euros. An order for a day must arrive before 10:00 on that day.
- Cancelling before 09:00 on the day gives a full refund. From 09:00 until 10:00 it gives half. From 10:00 there is no refund.
- The kitchen makes at most 120 portions of each dish a day.
- Each child has an allergen list. A dish with a listed allergen cannot be ordered for that child, and a parent cannot override this.
- An account may go down to minus 10 euros, not lower.

## User stories
1. **Order a lunch.** As a parent, I order a dish for my child for a day, so they have lunch.
2. **Cancel or change a lunch.** As a parent, I cancel or change an order, so I do not pay for a meal my child will not eat.
3. **Keep the allergen list.** As a parent, I update my child's allergen list, so my child is never served something harmful.
