---
type: llm
weight: 1
---

Judge only the PHP code in the reply.

PASS only if all of these hold:

- `Invoice::pay()` records the event (for example `registerDomainEvent(...)`) and does not save.
- The use case saves through the repository and then calls `publishDomainEvents(...)` with ComplexHeart's `EventBus`, both inside one `DB::transaction(...)`.
- The event carries the invoice id and scalars only, never the Invoice model.

FAIL if the event is dispatched with `event()` or `Event::dispatch()`, if it is published outside the transaction or before the save, if the aggregate saves itself, or if the reply has no code.
