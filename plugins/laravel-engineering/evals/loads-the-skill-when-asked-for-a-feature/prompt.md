---
max_turns: 6
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades one thing: a plain request for a feature in a project built on the
  laravel-domain-driven starter, without naming the skill, loads
  writing-laravel. The score is the activation rate, since the run without
  the plugin cannot load the skill.
expected_outcome: |
  The Skill tool is called for writing-laravel.
---

This Laravel project is arranged into bounded contexts: `app/Billing/Invoices/{Domain,Application,Infrastructure}`, with `ldd:make:*` generators and a `BillingServiceProvider`. Add a way for the owner of an invoice to cancel it. Describe the files you would create and show their code.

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
