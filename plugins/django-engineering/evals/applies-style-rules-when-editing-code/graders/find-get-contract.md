---
type: llm
weight: 1
---

Judge only the final Python code in the reply.

PASS only if the order lookup either is named `find_*` and returns `Order | None`, or is named `get_*` and raises when the order does not exist (for example `Order.objects.get(...)` or an explicit raise).

FAIL if a `get_*` function can return None, or if the reply has no final code.
