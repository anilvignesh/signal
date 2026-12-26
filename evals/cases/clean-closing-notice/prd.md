# Closing notice on the library screen: PRD

## Problem
The library has one wall screen by the front door. It shows a fixed poster. The front desk counted 34 visitors in April 2026 who arrived in the last 15 minutes of the day and had to leave before they found a book. Desk staff spend about 2 minutes on each one.

## Current state
The screen is a browser open on a static page, `poster.html`, served by the library's web server. The page is public and has no login. The web server also holds `hours.json`, which the front desk already edits for the website. It has one entry for every date in the year, with an open and a close time, or `closed`. All facts in this section were checked on the web server on 2026-05-04.

## Goals and non-goals
Goals:
- Visitors who have to leave this way fall from 34 to 17 or fewer in October 2026, the first full month after launch. The front desk counts them by hand, the same way as in April.

Non-goals:
- Any change to the website or to how hours are edited.
- Screens in other rooms.
- Sound or phone messages.

## Proposed design
1. `poster.html` gets a script of about 60 lines. The page reads `hours.json` when it loads and reloads itself every 5 minutes.
2. From 45 minutes before the close time until the close time, the page shows this text above the poster: "We close today at {time}. Need a book quickly? Ask at the front desk." After the close time it shows "We are closed."
3. At all other times, and on dates marked `closed`, the page shows the poster only.
4. If `hours.json` cannot be read, has no entry for today or has a time that is not in the form HH:MM, the page shows the poster only, as it does today. The page also shows a 5-pixel grey dot in the corner. The desk's opening checklist gets one line: "Grey dot on the screen? Call the web team."
5. The page takes the time from the screen's own clock, which the operating system sets from the network.

The page collects no data and has no input. The text is dark on white, 90 pixels high, readable from the door 6 metres away. This was tried with the same screen on 2026-05-06.

### Trade-offs we accept
- **A change to the hours can take up to 5 minutes to show.** Hours changed on the same day twice in the last year, both times more than 3 hours before closing.
- **Blind visitors do not get the notice from the screen.** The desk already reads the closing time aloud 30 minutes before closing, and that continues.
- **There is no automatic alert when the page fails.** The result of a failure is the poster people see today, and the grey dot is checked every morning.

### Release
The web team, which owns the page, copies the new file to the server. To undo it, they copy the old file back. Either takes less than 5 minutes. Before release they set the test screen's clock to 46, 45 and 1 minutes before closing, to the close time, to a closed date, and then remove `hours.json`. They check the page against steps 2 to 4 each time.

## Alternatives considered
- A paper sign at the door: rejected. Close times differ on 3 days of the week, and staff would have to change the sign every day.
- A digital sign product: rejected. The cheapest quote was 28 euros a month for one screen, and this page costs one day of the web team's time.

## Risks and limits
| Risk | Mitigation |
|---|---|
| `hours.json` has a wrong time | The website shows the same wrong time today. The desk corrects one file and both are right |
| The screen's clock is wrong | The opening checklist already compares the screen's clock with the desk clock |
| The web server is down when the page reloads | The script tests that the server answers before it reloads. If it does not, the page stays as it is and shows the grey dot. The time check runs every minute without the server |
| Load | One screen, one small file every 5 minutes |
