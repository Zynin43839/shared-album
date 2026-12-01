# UAT Kit — Ready to Run, Not Yet Run

| Field | Value |
| --- | --- |
| Document ID | UAT-KIT |
| Date prepared | 25 November 2026 |
| Prepared by | Business Analyst / System Analyst (author) |
| Status | **Not tested — 0 of 6 scenarios executed** |
| Parent document | [UAT](../en/05-quality/UAT.md) (entry/exit criteria, participants, sign-off) |
| Used when | Before the event, or in a rehearsal with real people and real handsets |

## 1. What this file is, and what it is not

This is a **run book**: it lets someone else execute the UAT in 90 minutes and write the results back into
[UAT](../en/05-quality/UAT.md) section 7. It is not a test result, and no cell in it is pre-filled.

Without three real testers and five real handsets, UAT-01 to UAT-06 stay at "not tested". Writing "passed"
without a signature and a screenshot is fabricating evidence.

## 2. Before you start (entry criteria)

| # | Item | What must be true | Owner |
| --- | --- | --- | --- |
| 1 | The deployed Worker | `python scripts/prod_test.py --skip-upload` returns 31/31 | BA/SA |
| 2 | Unit, security, UI suites | All three commands exit 0, with the time recorded | BA/SA |
| 3 | Seed data | At least 60 photos from at least 3 names (more than one page) | Operator (SH-03) |
| 4 | Clean-up plan | `python scripts/delete_test_items.py --dry-run` passes and lists what will be deleted | Operator (SH-03) |
| 5 | Link and event code | The link opens the cover page, not a 403 | Host (SH-01) |
| 6 | Three testers | Day, time and own handset confirmed | BA/SA |
| 7 | Consent | Testers accept that screenshots and their first name are recorded | BA/SA |

Test host: `https://shared-album.keepsakestudio.workers.dev`, event code `demo-2027`.
Never localhost: the behaviour under test is production behaviour.

## 3. The five-handset matrix

At least one handset per operating system, and at least one that uses LINE, because that path carries the
highest risk. The result column stays empty until the session.

| # | Device class | OS | Browser under test | Why this device is required | Actual model / OS | Result |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | iPhone | Latest iOS the tester has | Safari | HEIC camera output, share sheet, saving to the photo library | | |
| D2 | iPhone | Same iOS | LINE in-app browser | In-app browsers differ from Safari and are the most common real path | | |
| D3 | Android | Android 13 or newer | Chrome | Opens the converted JPEG, uploads from the Android camera | | |
| D4 | Low-memory Android | Android 11 or newer | Chrome | Low RAM with a 12 MP photo, and tab switching mid-upload | | |
| D5 | Desktop | Windows or macOS | Chrome at 1280 px | Host and operator side: open the album, review the list, download a photo | | |

Every device belongs to a tester, not to the developer, and browser data is cleared before the session starts.

## 4. The 90-minute script

| Time | Step | What happens | What is captured |
| --- | --- | --- | --- |
| 0–10 | Brief | Explain that the system is under test, not the person. Read the consent form | Signed consent |
| 10–40 | Tasks | The tester performs UAT-01 to UAT-06 using section 5. The facilitator times and does not help | Time per task, screenshots where it stalls |
| 40–50 | Debrief | Ask the five questions in section 7 | The tester's own words |
| 50–70 | Record | Fill section 6 and UAT section 7.1 / 7.2 | Completed tables |
| 70–80 | Clean up | Run `delete_test_items.py` and confirm the object count returns to its previous value | Command output and screenshot |
| 80–90 | Decide | Review failures and decide accept or reject | Signatures in UAT section 9 |

**Facilitation rule**: the facilitator says only the script line. If the tester asks "where do I tap", the
answer is "do what you think is right", and the moment is recorded. That gap is the finding, not a failure.

## 5. Task statements (mapped to UAT-01 to UAT-06)

| Item | Say to the tester | Passes when | Capture |
| --- | --- | --- | --- |
| UAT-01 | "Open this link and enter the album with your name" | Cover page appears, the name is theirs, no account needed | Time to album, screenshot |
| UAT-02 | "Take a photo, or pick one from your library" | Capture or pick works and a preview appears before sending | Time, original file type |
| UAT-03 | "Send that photo to the album" | Status moves from sending to sent, and the photo appears in the album | Time, status screenshot |
| UAT-04 | "Find the photo you just sent" | The photo is on the first page or close to it, and load-more works | Time, number of photos seen |
| UAT-05 | "Download that photo with a frame" | The file opens and the frame matches the choice | Time, file size |
| UAT-06 | "Create a thank-you card and download it" | The card carries the chosen name and blessing, and opens | Time, card screenshot |

Run each item on at least three devices from section 3, covering all three operating systems.

## 6. Per-tester result sheet (blank until the session)

| Date | Tester | Role | Device (D1–D5) | Network | UAT-01 | UAT-02 | UAT-03 | UAT-04 | UAT-05 | UAT-06 | Total time | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | SH-01 | | | | | | | | | | |
| | | SH-02 | | | | | | | | | | |
| | | SH-03 | | | | | | | | | | |

Each result cell takes one of three values: `Pass` · `Fail` · `Blocked (short reason)`.

## 7. Five debrief questions

1. When the link first opened, what were you unsure about?
2. Was any step of taking or picking a photo harder than it needed to be?
3. If the network dropped mid-send, how would you know the photo was still there?
4. If this ran at a real event with 650 guests, what would worry you most?
5. Is there something the system does not do that you expected it to do?

Answers are recorded verbatim, not judged right or wrong, and not tidied up afterwards.

## 8. Writing results back

1. Fill [UAT](../en/05-quality/UAT.md) section 7.1 (per scenario) and 7.2 (per person).
2. Any failure opens a row in section 8 with a severity (Blocking / Major / Minor) and a screenshot.
3. Walk the exit criteria in section 5.2 one by one. If one is unmet, its status stays as it was.
4. Sign section 9 with the three accepting roles, not with the author of the documents.
5. Update [TEST-PLAN](../en/05-quality/TEST-PLAN.md) only where a result changes the status of a related TC.

**Forbidden**: rounding timings to look better, merging simulated-device results with real-person results, or
declaring a pass before the signatures exist.

## 9. What this kit still cannot close

| Item | Why it stays open | How it closes |
| --- | --- | --- |
| 650 guests on venue wifi | Needs the room, many clients, and a real access point | A multi-device load test on site, watching for `429 too_fast` |
| Google Drive archive | No real folder id yet, and the token is in Testing status | Set `DRIVE_FOLDER_ID` and run one archive cycle |
| All five real handsets | Requires testers' devices, not emulation | A completed section 3 |
| One real event | No live event in this context | Use this kit as the pre-event checklist and in the rehearsal |

## 10. Appendix: evidence format

| Evidence | File naming | Location |
| --- | --- | --- |
| Per-task screenshots | `uat-<role>-<item>-<device>.png`, e.g. `uat-sh02-03-d1.png` | `docs/screenshots/uat/` |
| Filled result sheet | `uat-results-<date>.md` | `docs/screenshots/uat/` |
| Timing and defect log | UAT section 8 | [UAT](../en/05-quality/UAT.md) |
| Clean-up proof | Screenshot of `delete_test_items.py` output | `docs/screenshots/uat/` |

## 11. References

- [UAT](../en/05-quality/UAT.md) — entry/exit criteria, participants, scenarios, sign-off block
- [TEST-PLAN](../en/05-quality/TEST-PLAN.md) — where TC-01 to TC-24 come from
- [NFR-SPEC](../en/05-quality/NFR-SPEC.md) — targets the UAT must not contradict
- [RISK-REGISTER](../en/05-quality/RISK-REGISTER.md) — risks the UAT helps to close
