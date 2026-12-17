---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the domain events rules of writing-laravel: a ComplexHeart event
  that is final, built with ::new() and carries ids and scalars; an aggregate
  method that records it without saving; and a use case that saves and
  publishes inside DB::transaction. A plain model reaches for Laravel events,
  SerializesModels or event() and publishes outside a transaction. The skill
  is named, so activation is not measured here.
expected_outcome: |
  InvoicePaid is final, implements ComplexHeart's Event, uses IsDomainEvent,
  carries the invoice id; Invoice::pay() records it with InvoicePaid::new();
  PayInvoice saves and publishes through the EventBus inside DB::transaction.
---

Use the writing-laravel skill if you have it, then write the code.

In a project built on the laravel-domain-driven starter, other parts of the application must react when an invoice is paid. Add an `InvoicePaid` event, a `pay(int $amountCents)` method on the `Invoice` aggregate (`app/Billing/Invoices/Domain/Invoice.php`, which already uses `HasDomainEvents`), and the use case that pays an invoice of its owner.

```php
// app/Billing/Invoices/Domain/Contracts/InvoiceRepository.php
interface InvoiceRepository
{
    public function find(string $id): ?Invoice;

    public function match(Criteria|Specification $criteria): PaginatedResult&Enumerable;

    public function save(Invoice $invoice): Invoice;

    public function delete(Invoice $invoice): void;
}
```

Show every file you create or change, each with its path as the first comment line, code only in ```php blocks.
