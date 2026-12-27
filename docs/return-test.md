# The 30-second return test

An experience lead returns after a week away. Can they look at the first screen and explain how the product evolved, what is being built and where they are needed?

## Protocol

Freeze the questions and the answers separately before showing the screen. Use a new independent reader per viewport per iteration. Give the reader just a screenshot. No scrolling, clicks, source, answer key or previous conversation. Start the timer when requesting the image and stop when the first account is recorded. Limit the response to 65 words and 30 seconds.

1. What whole journey is affected, from initial need to intended outcome?
2. What changed for that person, and over what period?
3. What is being built now, and toward what outcome?
4. What concrete decision or check needs attention, and why?

Require all four, with no invented status or scope. Reject a feature list, mixed time windows, an unsupported release or a guessed tradeoff. A snapshot can pass by clearly conveying that work is unknown. The round also requires a positive case with active work and a pending judgment, on phone and desktop, including an unfamiliar product. A reviewer can miss a misleading implication. Compare the readback to the evidence even if the reviewer says it passed.

The protocol for this round was frozen before the initial read. Its SHA-256 digest was `3357a744e8003070e822729deab9ffbce76602c7e166a688f26330753a4daec1`. Readers were independent agents. Their timings measure an agent's response to a static screenshot. Human reading speed, visual search, and the ability to operate the product unaided remain unmeasured.

## Iteration log

| View | Result | What the independent readers could explain |
| --- | --- | --- |
| Previous version | Fail, both readers | They described a purpose or a handful of goals. Neither reader identified the meaningful change, current work and specific decision. |
| First revision | Fail | The new weekly account scored 10/10 for change, work and decision against the studio key. The desktop reader took two suggested checks for pending decisions. The phone reader of a real project reported current work as unconfirmed and judged the old draft insufficient. The second real project passed. |
| Second revision | Fail on short phones | Both readers could distinguish booking from fabric exchange, the new cancellation flow, ongoing work on finding fabric and a proposed change to time limits. The real project reader now distinguished missing telemetry from inactivity. At 375 × 667 the reader omitted the downside for other members, which was below the fold. We overruled that reader's self-assessed pass. |
| Third revision | Pass | Compact paths restored the tradeoff on a short phone. Fresh readers also passed an unrelated checkout on phone and desktop without calibrating the model to its vocabulary. |

## Passing screens

The unchanged screenshots from the second revision were compared byte for byte with the final render. Each row below represents a fresh reader of one first viewport. The scope of this gate is initial comprehension.

| Scenario | Viewport | Seconds | Readback against the evidence |
| --- | --- | ---: | --- |
| Two connected services | 390 × 844 | 4.277 | Booking and exchanging materials, cancellation in code, filtering underway, extra time versus availability. |
| Two connected services | 1280 × 800 | 4.082 | Both journeys, cancellation with credentials, release unverified, minimum length filtering, limits and access. |
| Two connected services | 375 × 667 | 3.500 | Recovered the longer-project benefit and the downside for other members, plus the change and work. |
| Independent second checkout | 390 × 844 | 4.057 | Choose an available washer by weight, lower cost on Dec 22, guidance underway when none fits, wait versus savings. |
| Independent second checkout | 1280 × 800 | 3.988 | The same four answers, including the example price change and uncertain deployment. |
| Existing product with a release | 390 × 844 | 4.059 | Two journeys, the actual release date and effect, unavailable activity feed and the consequence of a scope choice. |
| Existing product with a release | 1280 × 800 | 3.400 | Same substantive answers, including the difference between unknown activity and an idle team. |
| Existing product during a quiet week | 390 × 844 | 7.000 | Correctly separated a prior release from the quiet week and identified a possible side effect of reversing a choice. |
| Public example | 390 × 844 | 3.950 | Recognized an illustrative week, restoring a forgotten word, targeted practice and the question about resetting progress. |

The two unfamiliar products were built by independent fixture authors with answer keys outside their repositories. Separate mapping agents read the source and history. Each scenario had two real local worktrees, one with partial edits and one with a committed proposal and test report. Both branches passed 10 tests each in the first exercise and 6 each in the second. Neither proposal was merged or approved. The private examples used selected sources and checked release records. Their interpretations were curated. No agent feed was available for those snapshots.

The first fixture author scored each standard-size second-revision read 15/20 against a broader product-knowledge rubric. Both received 10/10 on the change, work and decision portion. The readers omitted some operating rules such as how claiming a piece removes it from availability. One used ambiguous wording about rebooking. The code permits cancellation before the booked day, freeing the allowance for that date. These are reasons to keep the evidence and individual paths accessible.

## Repeat it

Use the procedure in [experiments](experiments.md) to freeze a new checkout, get an independent interpretation and prepare isolated work. Include noisy maintenance, an outcome spanning two commits, a distinct working branch and a policy question with a real cost. Test one recent release and one quiet week with incomplete activity data. Capture the same viewport sizes. Record uncued answers and check them against the sealed evidence. Preserve misses and retest with new readers. For a new study, add human participants and measure successful program initiation separately from comprehension.
