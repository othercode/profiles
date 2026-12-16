---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the testing rules of writing-django (references/testing.md):
  colocated *_test.py, should naming, plain functions, typed fixtures, no ORM
  in tests and black-box tests that catch a real regression. no-orm and
  no-class-tests can pass on both arms, because the prompt names the service
  and the selector; they guard against a regression and give no delta. The
  skill is named, so activation is not measured here (see
  loads-the-skill-when-asked-for-tests). Untested: markers and conftest layout.
expected_outcome: |
  A shop/subscriptions/services/subscriptions_test.py with plain test
  functions named test_..._should_..., typed fixtures, data created through
  create_subscription and no .objects, asserting on the returned subscription
  or the state read back through get_subscription.
---

Use the writing-django skill if you have it, then write the code.

Write pytest tests for `pause_subscription` below. The app also has the service `create_subscription(*, customer: Customer, status: str, pause_days: int | None) -> Subscription` in `shop/subscriptions/services/subscriptions.py`, the selector `get_subscription(*, subscription_id: int) -> Subscription` in `shop/subscriptions/selectors/subscriptions.py`, and a `customer` fixture (a `Customer`) in `conftest.py`.

```python
# shop/subscriptions/services/subscriptions.py
class SubscriptionNotActive(Exception):
    pass


def pause_subscription(*, subscription: Subscription) -> Subscription:
    if subscription.status != "active":
        raise SubscriptionNotActive()
    subscription.status = "paused"
    subscription.paused_until = timezone.now() + timedelta(days=subscription.pause_days or 30)
    subscription.save(update_fields=["status", "paused_until"])
    return subscription
```

Show the test file with its path as the first comment line, code only, in ```python blocks.
