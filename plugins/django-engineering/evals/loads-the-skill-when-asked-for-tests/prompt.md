---
max_turns: 6
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades one thing: a plain request for pytest tests, without naming the
  skill, loads writing-django. The score is the activation rate, since the
  run without the plugin cannot load the skill. Untested: the tests
  themselves (see writes-tests-by-the-rules).
expected_outcome: |
  The Skill tool is called for writing-django, and the model opens
  references/testing.md.
---

Write pytest tests for this function.

```python
# shop/orders/selectors/orders.py
def find_open_order(*, customer_id: int) -> Order | None:
    return Order.objects.filter(customer_id=customer_id, status="open").first()
```
