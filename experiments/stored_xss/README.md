# Stored XSS: safe observation set

This folder contains a standalone rendering demo. It is not copied into the Elgg image or served by the lab proxy. The JavaScript only changes the text of `#status` in its own page. The page's CSP blocks network connections and form submissions.

## Phase 7.2 observations

The three values below were submitted through `student_one`'s own profile edit form as `briefdescription`. For each value, the lab recorded MySQL annotation and compatibility metadata, the Elgg profile HTML, a reload of that profile, and an isolated browser rendering of the HTML fragment returned by Elgg. The original profile value was restored after these checks.

| Case | Submitted value | Database | Elgg HTML | Browser rendering of returned fragment |
| --- | --- | --- | --- | --- |
| Plain text | `Phase 7.2: ordinary text.` | Exact value in both records | Raw value present | Visible text |
| HTML characters | `Phase 7.2: 2 < 3 & "double" 'single'` | Exact value in both records | Raw value present | Visible text; no new element |
| Harmless markup | `<strong id="lab-markup">LAB_MARKUP</strong>` | Exact value in both records | Raw value present | A `strong` element appears |

The browser fragment check is not a claim that JavaScript executed in an authenticated Elgg page. The JavaScript case was run separately from Elgg in an isolated `data:` page; this file provides the same minimal DOM-only behavior for review. No session, cookie, token, or external endpoint is read or contacted by its script.

To review the standalone demo, open `demo.html` in a separate browser profile. The expected status after load is `executed`; source markup initially contains `not executed`. The lab's actual headless-browser check observed that change in the isolated `data:` equivalent. The checked-in file is an artifact for repeatable manual review, not part of the live Elgg site.
