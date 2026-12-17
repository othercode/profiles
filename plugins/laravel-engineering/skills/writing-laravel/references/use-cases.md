# Use cases

A use case is one write intention: a `final readonly` class in `Application`, generated with `ldd:make:use-case` (`--publishes` when the aggregate records events). Reads go through the finder (see reading.md).

```php
final readonly class PayInvoice
{
    private FindInvoice $invoices;

    public function __construct(
        private InvoiceRepository $repository,
        private EventBus $eventBus,
    ) {
        $this->invoices = new FindInvoice($repository);
    }

    /** @throws InvoiceNotFound */
    public function forOwner(string $ownerId, string $id, int $amountCents): Invoice
    {
        $invoice = $this->invoices->byId($id, $ownerId)->pay($amountCents);

        return DB::transaction(function () use ($invoice): Invoice {
            $this->repository->save($invoice);
            $invoice->publishDomainEvents($this->eventBus);

            return $invoice;
        });
    }
}
```

- Type the constructor against `Domain\Contracts\<Aggregate>Repository`, never the Eloquent class. Inject what has implementations to choose between (the repository, the event bus, a port); build the rest.
- Change the aggregate through its methods. `forceFill()` here fails `tests/Arch`.
- Name the method for the intention (`forOwner`, `stopping`). The generator writes `__invoke`; a framework contract (Fortify) may impose its own name.
- Save and publish in one `DB::transaction`. A use case that only saves needs no transaction unless it writes more than one aggregate.
- Delete idempotently where a retry is possible: catch `<Aggregate>NotFound` and return.
- Validation of HTTP input belongs to the form request. A use case validates only what a domain rule needs, and throws a domain exception.
