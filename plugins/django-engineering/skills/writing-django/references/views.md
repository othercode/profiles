# Views layer

Views handle HTTP only: validate the input with a serializer, delegate to a service, use case or selector, serialize the output, return a Response. No business logic.

## Example

```python
# shop/orders/views/order_summary.py

from rest_framework.response import Response
from rest_framework.views import APIView

from shop.orders.selectors.order_summary import get_order_summary
from shop.orders.serializers.order_summary import OrderSummarySerializer, OrderQueryParamSerializer


class OrderSummaryAPIView(APIView):
    def get(self, request, *args, **kwargs):
        query_params = OrderQueryParamSerializer(data=request.query_params)
        query_params.is_valid(raise_exception=True)

        summary = get_order_summary(
            order_id=query_params.validated_data["order_id"],
            customer=request.user,
        )

        return Response(OrderSummarySerializer(summary).data)
```

## Anti-patterns

```python
# Wrong: .save() in a view, move it to a service
def post(self, request):
    serializer.order.save()


# Wrong: direct model updates in a view, all of this belongs in a service
def put(self, request):
    request.user.cart.checkout_attempts += 1
    request.user.cart.save(update_fields=["checkout_attempts", "updated_at"])


# Wrong: ORM query in a view, use a selector
def get(self, request):
    orders = Order.objects.filter(customer=request.user, cancelled=False)
```

No `.save()`, `.update()`, `.create()`, `.delete()` or `.filter()` in a view.

## File organization

- New views go in `views/`, one file per API resource, each with a colocated `*_test.py`.
- When you modify an older view, extract it to `views/` and make it thin.
