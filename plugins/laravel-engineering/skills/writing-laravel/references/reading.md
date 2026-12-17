# Reading aggregates

## Contents

- The repository contract
- One finder per aggregate
- Specifications
- Pages
- What a project needs

## The repository contract

The contract in `Domain/Contracts` has four methods, and only these four:

```php
interface InvoiceRepository
{
    public function find(string $id): ?Invoice;

    public function match(Criteria|Specification $criteria): PaginatedResult&Enumerable;

    public function save(Invoice $invoice): Invoice;

    public function delete(Invoice $invoice): void;
}
```

- A new question is a new `Specification`, never a fifth method.
- `find` takes the id and nothing else: whose it is belongs to the finder.
- `delete` takes the aggregate, which proves it was found first.
- A contract names data structures (`Collection`, `PaginatedResult`), never a paginator, a request or a response.
- The Eloquent implementation lives in `Infrastructure/Persistence` and builds every `match()` through the `AppliesCriteria` trait, with the aggregate's default order:

```php
public function match(Criteria|Specification $criteria): PaginatedResult&Enumerable
{
    return $this->applyCriteria(Invoice::query(), $criteria, Order::desc('issued_on'));
}
```

## One finder per aggregate

Reads collapse into one `Find<Aggregate>` in `Application`. Writes stay one class each.

```php
final readonly class FindInvoice
{
    public function __construct(private InvoiceRepository $repository) {}

    /** @throws InvoiceNotFound */
    public function byId(string $id, string $ownerId): Invoice
    {
        $invoice = $this->repository->find($id);

        if ($invoice === null || $invoice->owner_id !== $ownerId) {
            throw new InvoiceNotFound(strtr('Invoice {id} not found.', ['{id}' => $id]));
        }

        return $invoice;
    }

    public function byCriteria(Criteria|Specification $criteria): PaginatedResult&Enumerable
    {
        return $this->repository->match($criteria);
    }
}
```

- The owner on `byId` is required: never optional, never read from `auth()`, which is absent in queues and console commands.
- Somebody else's row throws the same exception as a missing one, so a stranger cannot learn that it exists.
- An aggregate with no owner (a public catalogue) takes no owner, and its docblock says why.
- A use case builds the finder it needs from its repository: `$this->invoices = new FindInvoice($repository);`. Only the repository is injected.

## Specifications

A specification is a closed query in `Domain/Specifications`, final, implementing `App\Shared\Domain\Specification`, with the owner in the constructor:

```php
final class InvoicesOf implements Specification
{
    use BuildsCriteria;

    private ?string $status = null;

    public function __construct(private readonly string $ownerId) {}

    public function unpaid(): self
    {
        $copy = clone $this;
        $copy->status = 'sent';

        return $copy;
    }

    public function toCriteria(): Criteria
    {
        $filters = [Filter::create('owner_id', Operator::EQUAL, $this->ownerId)];

        if ($this->status !== null) {
            $filters[] = Filter::create('status', Operator::EQUAL, $this->status);
        }

        return $this->criteriaFor(...$filters);
    }
}
```

- A caller may choose how much of the answer it wants (`paginate()`, `orderBy()` from `BuildsCriteria`) and never what the question is.
- Narrowing methods return a clone.
- All filters go in one group. The criteria parser applies every filter group after the first as `orWhere`, which would OR the owner condition away and return other people's rows. Never add a filter group from outside.
- An unowned aggregate may build a `Criteria` directly.

## Pages

A page size is bounded at the HTTP boundary only. Every search over HTTP extends the project's `SearchRequest`, whose `final rules()` owns `page` and `per_page` with a ceiling (100), and exposes the specification:

```php
final class SearchInvoicesRequest extends SearchRequest
{
    public function forOwner(string $ownerId): InvoicesOf
    {
        return (new InvoicesOf($ownerId))->paginate(...$this->pageWanted());
    }
}
```

Below HTTP, `paginate(1, 0)` means no limit, for bulk work such as an export or a cleanup.

## What a project needs

These pieces live in `app/Shared`. If the project does not have them yet, add them before the first read that needs them:

| Piece | Where | Does |
|---|---|---|
| `Specification` | `Shared/Domain` | Interface with `toCriteria(): Criteria` |
| `BuildsCriteria` | `Shared/Domain` | `paginate()`, `orderBy()` returning clones, and `criteriaFor(Filter ...)` that builds one filter group |
| `AppliesCriteria` | `Shared/Infrastructure/Persistence` | Applies the criteria with a default order and an `id` tiebreak, and returns a `PaginatedCollection` |
| `SearchRequest` | `Shared/Infrastructure/Http/Requests` | Validates and caps `page` and `per_page` |

`Criteria`, `Filter`, `Operator`, `Order`, `Page` and `PaginatedResult` come from `complex-heart/criteria`; `PaginatedCollection` from `complex-heart/on-laravel`.
