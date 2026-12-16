---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the comment and style rules of writing-django on an edit: asked
  only for a behavior change, the model also applies the comment, docstring,
  keyword-only, custom exception, find_/get_ and type-ignore rules to the
  code it touches, and keeps the one comment that explains why. The prompt
  asks for the change, never for a cleanup, so the rules come from the skill
  and not from the request. The skill is named, so activation is not
  measured here. Untested: absolute imports and early returns, which a plain
  model already follows.
expected_outcome: |
  The final code has no function docstring, no commented-out code, no
  comment that repeats the code, keyword-only parameters, a custom exception,
  a find_/get_ name that matches its return, no bare type ignore, and still
  carries the comment on the 0.50 USD minimum.
---

Use the writing-django skill if you have it, then write the code.

In shop/payments/services/refunds.py, refunds above 100 USD must also call `notify_finance(order=order, amount=amount)`. Change the code below for that. Nothing outside this file calls `get_order` or `refund_order`. Reply with the full final file, code only, in one ```python block.

```python
from .models import Order
from .notifications import notify_finance


def get_order(order_id):
    """Get an order by ID.

    Args:
        order_id: The order ID.

    Returns:
        The order, or None.
    """
    return Order.objects.filter(id=order_id).first()


def refund_order(order_id, amount):
    """Refund an order."""
    # Get the order
    order = get_order(order_id)
    if order:
        if order.refundable:
            # The payment provider rejects refunds under 0.50 USD
            if amount < 0.5:
                raise Exception("Amount too small")
            # def old_refund(order):
            #     return legacy_refund(order.id)
            order.refunded_amount += amount  # type: ignore
            order.save()
            return order
        else:
            raise Exception("Order not refundable")
    else:
        raise Exception("Order not found")
```
