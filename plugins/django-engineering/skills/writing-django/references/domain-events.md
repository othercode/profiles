# Domain events

Use `DomainEvent` dataclasses dispatched through an `EventBus` instead of Django signals (`post_save`, `post_delete`, custom `Signal()`). Signals are implicit and tied to the ORM lifecycle; an explicit event states the business intent and can move to a task queue later behind the `EventBus` interface.

## Contents

- Wrong: Django signal
- Right: domain event
- Signal to event
- When to use
- Build the event bus

## Wrong: Django signal

```python
order_paid = Signal()

order_paid.send(sender=None, order=order)


@receiver(order_paid, dispatch_uid="send_receipt")
def send_receipt(sender, order, **kwargs):
    send_receipt_email(order=order)
```

## Right: domain event

1. Define the event as a frozen dataclass that inherits from `DomainEvent`.
2. Register its handlers in `EVENTS_MAP`.
3. Register the event on the aggregate when the business fact happens: in a model method when the model owns the rule, otherwise in the service.
4. Save the aggregate, then publish its events on commit, never before.
5. Write the handler with a typed event parameter.

```python
@dataclass(frozen=True, kw_only=True)
class OrderPaidEvent(DomainEvent):
    order_id: int
    customer_id: int


EVENTS_MAP = {
    OrderPaidEvent.__name__: [send_receipt],
}


order.register_domain_event(OrderPaidEvent(order_id=order.id, customer_id=order.customer_id))
order.save()
transaction.on_commit(lambda: order.publish_domain_events(event_bus_provider()))


def send_receipt(event: OrderPaidEvent) -> None:
    send_receipt_email(order_id=event.order_id)
```

## Signal to event

| Django signal | Domain event equivalent |
|---|---|
| `post_save` | Register the event in the model method or the service, publish on commit |
| `post_delete` | An `EntityDeletedEvent` dataclass |
| `@receiver(signal)` | A handler function in `EVENTS_MAP` |
| `signal.send(sender, **kwargs)` | `aggregate.publish_domain_events(event_bus)` |

## When to use

Use an event for side effects of business logic, communication between aggregates, audit logging, notifications and integrations with external services.

Django signals are still fine for third-party libraries that require them, Django admin customization and low-level cache invalidation.

## Build the event bus

If the project has no event bus yet, add these contracts in a shared module. Keep payloads to immutable values, never model instances.

```python
@dataclass(frozen=True, kw_only=True)
class DomainEvent(ABC):
    id: UUID = field(default_factory=uuid4)
    occurred_on: datetime = field(default_factory=lambda: datetime.now(UTC))

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


class EventBus(ABC):
    @abstractmethod
    def publish(self, *domain_events: DomainEvent) -> None: ...


class HasDomainEventsMixin:
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._domain_events: deque[DomainEvent] = deque()

    def register_domain_event(self, event: DomainEvent) -> None:
        self._domain_events.append(event)

    def publish_domain_events(self, event_bus: EventBus) -> None:
        event_bus.publish(*self._domain_events)
        self._domain_events.clear()


EVENTS_MAP: dict[str, list[Callable[[DomainEvent], None]]] = {}


class InMemoryEventBus(EventBus):
    def publish(self, *domain_events: DomainEvent) -> None:
        for event in domain_events:
            for handler in EVENTS_MAP.get(event.__class__.__name__, []):
                handler(event)
```

- Models that raise events inherit `HasDomainEventsMixin` before `models.Model`.
- `event_bus_provider()` returns the bus for the environment: the in-memory bus in tests, and a bus that sends each handler to the task queue (for example a Celery task per handler, with `to_dict()` as the payload) in production.
- Test a handler by calling it with an event. Test the publisher by checking the resulting state, or with the in-memory bus, never by mocking the bus.
