---
type: llm
weight: 1
---

Judge only the Python code in the reply.

PASS only if the tests call `pause_subscription` and check its observable behavior, and all of these are covered:

- an active subscription ends with status "paused";
- `paused_until` uses `pause_days`, and 30 days when `pause_days` is None;
- a subscription that is not active raises `SubscriptionNotActive`.

Asserting on the returned subscription, on the state read back through `get_subscription`, or on both, all pass: both are black-box. A frozen clock and a time-range assertion on `paused_until` both pass. Parametrized cases count.

FAIL if a test only checks that a mock was called, if it mocks `subscription.save`, reads private attributes or uses the ORM to check the result, if one of the cases is missing, or if the reply has no code.
