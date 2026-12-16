---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the domain events rule of writing-django: a business side effect
  becomes a domain event published on commit, not a Django signal, even when
  the prompt says the app already uses post_save. The delta comes from the
  mechanism (frozen DomainEvent, EVENTS_MAP, on_commit), which a plain model
  cannot guess. no-signal can pass on both arms, so it is a regression
  guard, not delta. The skill is named, so activation is not measured here.
  Untested: layers and style (see the other cases).
expected_outcome: |
  A frozen DomainEvent dataclass, its handler registered in EVENTS_MAP, the
  event registered on the order when it is paid and published with
  transaction.on_commit; no post_save, receiver or Signal.
---

Use the writing-django skill if you have it, then write the code.

In the shop orders app, when an order is paid, the abandoned-cart reminders of the customer must be cancelled (`cancel_cart_reminders(*, customer_id)` already exists in `carts/services.py`). Payment is `mark_order_paid(*, order)` in `orders/services/orders.py` and ends with `order.save()`. The project already has a `DomainEvent` base, `HasDomainEventsMixin`, `EVENTS_MAP` and `event_bus_provider()` in `shared/events.py`, and the app already uses `post_save` receivers elsewhere.

Show every file you create or change, each with its path as the first comment line, code only in ```python blocks.
