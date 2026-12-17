---
max_turns: 10
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the read rules of writing-laravel: one Find<Aggregate> with byId
  that requires the owner and throws NotFound for a row of somebody else, a
  domain NotFound mapped to 404 in the controller, and a list answered by a
  Specification with the owner in its constructor, never a fifth repository
  method or an ORM query in the controller. A plain model adds findByOwner()
  or queries Eloquent in the controller. The skill is named, so activation is
  not measured here.
expected_outcome: |
  FindInvoice::byId($id, $ownerId) and byCriteria(); an InvoicesOf
  specification with the owner in its constructor and an unpaid() narrowing
  method; a controller that catches InvoiceNotFound with abort(404); the
  repository contract unchanged.
---

Use the writing-laravel skill if you have it, then write the code.

In a project built on the laravel-domain-driven starter, add two pages for the owner of invoices: one invoice by id, and the list of the owner's unpaid invoices (`status` is `'sent'`). The project already has `App\Shared\Domain\Specification`, the `BuildsCriteria` trait and `SearchRequest`. Invoices have an `owner_id` column.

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
