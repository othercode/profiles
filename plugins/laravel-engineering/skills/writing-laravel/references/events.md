# Domain events

## Contents

- The event
- Record, then publish
- Handlers
- Queued handlers

## The event

Events are ComplexHeart's, not Laravel's. Generate one with `ldd:make:aggregate --events`.

```php
final class InvoicePaid implements Event
{
    use IsDomainEvent;

    public function __construct(public string $invoice, public int $amountCents) {}
}
```

- `ComplexHeart\Domain\Contracts\Events\Event` and `ComplexHeart\Domain\Events\IsDomainEvent`, which supply `eventId`, `eventName`, `payload` and `occurredOn`.
- Build it with `InvoicePaid::new(...)`, never `new InvoicePaid(...)`: only `new()` sets the id and the time.
- The payload is ids and scalars, never a model, so `SerializesModels` is never needed.
- `tests/Arch` requires every event to be `final` and to implement `Event`.
- An event that other contexts react to lives in `App\Shared\Domain\Events` (see contexts.md).

## Record, then publish

The aggregate records events; it never publishes them. A use case saves and publishes inside one transaction, so a failing listener cannot leave a saved aggregate behind:

```php
return DB::transaction(function () use ($invoice): Invoice {
    $this->repository->save($invoice);
    $invoice->publishDomainEvents($this->eventBus);

    return $invoice;
});
```

- `EventBus` is `ComplexHeart\Domain\Contracts\Events\EventBus`, already bound in the Shared provider.
- A deletion records with `toBeDeleted()`, deletes, then publishes, in the same transaction.
- An aggregate that records events with no use case publishing them loses them in silence.

## Handlers

A handler is a `final readonly` class in `Application/EventHandlers` with `handle(<Event> $event): void`. Generate it with `ldd:make:event-handler`, then declare it in the provider's `$events`, as an array when the event already has a handler.

```php
final readonly class SendReceipt
{
    public function __construct(private InvoiceRepository $repository) {}

    public function handle(InvoicePaid $event): void
    {
        $invoice = $this->repository->find($event->invoice);

        if ($invoice === null) {
            return;
        }

        Mail::to($invoice->email)->send(new ReceiptMail($invoice->id));
    }
}
```

The handler reads what it needs from the ids in the event. A synchronous handler runs inside the publishing transaction.

## Queued handlers

Implement plain `ShouldQueue`. Every queue connection sets `after_commit => true`, so a queued handler, job, mailable or notification runs after the commit without `ShouldQueueAfterCommit`.

The exception is a cleanup that must not be lost, such as forgetting a deleted user's data in every context: set `public bool $afterCommit = false;` so the job is written in the same transaction as the deletion (database queue), add `$tries` and `$backoff`, make it safe to run twice, and release it while the condition that triggered it still does not hold.
