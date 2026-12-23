# Domain rules

## Presets
| Type | Minutes | Minimum words |
|---|---|---|
| Academic Task 1 (describe a visual) | 20 | 150 |
| General Training Task 1 (letter) | 20 | 150 |
| Task 2 (essay) | 40 | 250 |
| Free writing | user sets | none |

## IELTS rubric
Criteria, equal weight, whole bands 0-9: Task Achievement (Task 1) or Task Response (Task 2); Coherence and Cohesion; Lexical Resource; Grammatical Range and Accuracy.
Use short original checklist hints. Do not copy the official band descriptors; link to ielts.org instead.

## Scores (app estimate, label it so in the UI)
- Task band = mean of 4 criteria, rounded DOWN to the nearest 0.5.
  - 7,6,6,7 → 6.5; 7,6,6,6 → 6.0
- Mock writing band = (Task1 + 2 × Task2) / 3, rounded DOWN to the nearest 0.5.
  - 6.0 and 7.0 → 6.5
- Rounding lives in one configurable function. Custom rubrics define their own scale and rounding.

## Counting
- Words: split on whitespace; count tokens containing at least one letter or digit.
  - "I don't like well-known tests — really." → 6
- Characters mode (Chinese): count Han characters only. "我喜欢学习。" → 5
- Being under the minimum shows a warning and never blocks submission.

## Timer
- Compute remaining time from a stored `deadlineAt`, never by decrementing a counter.
- Pause (practice only) stores `pausedAt`; resume shifts `deadlineAt`.
- Exam mode at zero: save and lock. Practice mode at zero: show overtime.

## Attempts
- Autosave within 2 s of typing and on tab hide.
- Submitted text is immutable. Rewriting creates a new attempt with `parentAttemptId`.
- Re-scoring adds a new Score; it never overwrites.
