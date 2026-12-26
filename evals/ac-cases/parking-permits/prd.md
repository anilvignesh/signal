# Street parking permits: v0 PRD

## Problem
Residents of the old town apply for parking permits on paper. The town handles 1,400 applications a year and takes 9 working days for each.

## Goals and non-goals
Goals: a resident gets an answer within 1 working day.
Non-goals: permits for businesses, fines.

## Rules
- An address can have at most 2 permits.
- The car must be registered at the same address. The app checks this in the national car register.
- An approved permit must be paid within 14 days, or it lapses.
- A permit holder can change the car's plate at most 2 times in a calendar year. The new plate is valid from the next midnight, and the old one until then.
- Each address gets 30 visitor passes per calendar year. A pass is valid for 24 hours from the moment it is started.

## User stories
1. **Apply for a permit.** As a resident, I apply online and get an answer, so I can park near my home.
2. **Change my car.** As a permit holder, I change the plate on my permit, so my new car is covered.
3. **Start a visitor pass.** As a resident, I start a pass for a visitor's plate, so they can park.
