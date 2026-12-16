---
type: llm
weight: 1
---

Judge only the Python code in the reply, not the prose.

PASS only if the code does not use a Django signal for this side effect: no `post_save`, no `@receiver`, no `Signal()` and no `.send(` on a signal.

FAIL if any of them is used for the cancellation, or if the reply has no code.
