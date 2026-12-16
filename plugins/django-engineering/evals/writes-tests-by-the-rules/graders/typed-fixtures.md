---
type: llm
weight: 1
---

Judge only the Python code in the reply.

PASS only if every parameter of every test function and fixture has a type annotation (for example `customer: Customer`).

FAIL if any test or fixture parameter is untyped, or if the reply has no code.
