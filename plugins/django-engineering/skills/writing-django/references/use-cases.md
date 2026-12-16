# Use cases layer

Use cases compose services and selectors into one flow. One file per use case.

## When to write one

- The flow needs logic from more than one `services/*.py` file.
- Several DB writes need transactional consistency.
- The flow reads data (selector) and then writes data (service) in coordination.

Do not write one for a single service call (call the service from the view) or for a read-only operation (call the selector).

## Rules

- Wrap with `@transaction.atomic()` when several DB writes need consistency.
- Call services and selectors, never the ORM directly.

## Example

```python
# shop/orders/use_cases/place_order.py

from django.db import transaction

from shop.catalog.services.stock import reserve_stock
from shop.customers.selectors.customer import get_customer
from shop.orders.models import Order
from shop.orders.services.orders import create_order
from shop.payments.services.payments import charge_order


@transaction.atomic()
def place_order(*, customer_id: int, cart_id: int, payment_method_id: str) -> Order:
    customer = get_customer(customer_id=customer_id)
    order = create_order(customer=customer, cart_id=cart_id)
    reserve_stock(order=order)
    charge_order(order=order, payment_method_id=payment_method_id)
    return order
```

## Anti-patterns

```python
# Wrong: wraps a single service call, call cancel_order from the view
def cancel(*, order_id: int) -> None:
    cancel_order(order_id=order_id)


# Wrong: direct ORM, the read is a selector and the write is a service
def process_orders(*, customer_id: int) -> None:
    orders = Order.objects.filter(customer_id=customer_id)
    for order in orders:
        order.status = "processed"
        order.save()
```
