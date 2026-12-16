# Services layer

Services hold the business logic that changes the world: DB writes, external API calls, side effects.

## Rules

- One file per entity group or aggregate: `orders.py` owns `Order` and `OrderLine`.
- Functions, not classes. Next to an existing class-based service, add a new module-level function in `services/`; do not add a method to the class.

## Example

```python
# shop/orders/services/orders.py

from shop.orders.models import Order


def add_loyalty_points(*, order: Order, points: int) -> None:
    if order.loyalty_points is None:
        order.loyalty_points = points
    else:
        order.loyalty_points += points
    order.save(update_fields=["loyalty_points"])
```

## What belongs here

| Yes | No |
|---|---|
| `order.save(update_fields=[...])` | Read-only queries (use selectors) |
| `payment_gateway.charge(...)` | HTTP request and response handling (use views) |
| `send_notification(...)` | Input validation (use serializers) |
| `Order.objects.create(...)` | Composing several services (use use_cases) |

## Anti-patterns

```python
# Wrong: it only reads data, so it is a selector
def get_open_orders(*, customer_id: int) -> list[Order]:
    return list(Order.objects.filter(customer_id=customer_id, status="open"))


# Wrong: class-based service
class OrderService:
    def cancel(self, order_id: int): ...


# Wrong: HTTP concerns in a service
def cancel_order_and_respond(*, order: Order, request: Request) -> Response:
    order.save()
    return Response({"ok": True})
```
