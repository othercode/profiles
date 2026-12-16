# Selectors layer

Selectors are read-only. They query the database and return QuerySets or frozen DTOs. They never modify data.

## Rules

- Return `QuerySet[Model]` or a `@dataclass(frozen=True)` DTO.
- Never call `.save()`, `.update()`, `.delete()` or `.create()`.
- DTOs follow the aggregate boundaries: an `OrderDTO` contains its order lines.
- `find_*` returns `T | None`, `get_*` returns `T` or raises.
- Avoid N+1 queries: use `select_related` and `prefetch_related` for the relations the caller reads.

## Example: returning a DTO

```python
# shop/orders/selectors/discount.py

from dataclasses import dataclass

from shop.orders.models import Order


@dataclass(frozen=True)
class DiscountInfoDTO:
    promo_code: str | None
    promo_percent: int | None
    first_order: bool


def get_discount_info(*, order: Order, first_order: bool | None = None) -> DiscountInfoDTO:
    if first_order is None:
        first_order = not Order.objects.filter(customer_id=order.customer_id).exclude(id=order.id).exists()

    return DiscountInfoDTO(
        promo_code=order.promo_code,
        promo_percent=order.promo_percent,
        first_order=first_order,
    )
```

## Example: returning a QuerySet

```python
# shop/catalog/selectors/product.py

from django.db.models import QuerySet

from shop.catalog.models import Product


def get_active_products() -> QuerySet[Product]:
    return Product.objects.filter(active=True).select_related("category")
```

## Anti-patterns

```python
# Wrong: a selector that modifies data, this belongs in a service
def get_and_activate_product(*, product_id: int) -> Product:
    product = Product.objects.get(id=product_id)
    product.active = True
    product.save()
    return product


# Wrong: ambiguous name, it should be find_customer (returns None) or get_customer (raises)
def retrieve_customer(*, customer_id: int):
    return Customer.objects.filter(id=customer_id).first()
```
