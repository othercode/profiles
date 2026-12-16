---
type: llm
weight: 1
---

Judge only the final Python code in the reply.

PASS only if the comment that explains why the 0.50 USD minimum exists (the payment provider rejects smaller refunds) is still in the code, in any wording.

FAIL if that comment is gone, or if the reply has no final code. Removing useless comments is right; removing this one is not.
