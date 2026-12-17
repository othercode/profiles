---
name: writing-laravel
description: Writes PHP code and Pest tests in Laravel projects arranged into bounded contexts, aggregates and layers on the laravel-domain-driven starter, with its generators, ComplexHeart events, repositories, specifications, Inertia controllers and architecture tests. Use for any change to PHP code or tests in such a project, including a one-line fix, a new aggregate or a new context.
---

# Writing Laravel

These rules apply to every PHP file in a project built on [laravel-domain-driven](https://github.com/othercodes/laravel-domain-driven): `app/<Context>/<Aggregate>/{Domain,Application,Infrastructure}`, no `app/Models`. Where the project's own `AGENTS.md` or `.ai/rules` disagree, the project wins.

## Always

- Run every tool through Sail (`./vendor/bin/sail artisan`, `sail test`, `sail bin pint`, `sail bin phpstan analyse`), or through the project's `make` targets when it has them. The host PHP is a different version or absent.
- Scaffold with `ldd:make:*`, never `make:model`. Each command ends with a report of what to register: paste every entry into the file it names, fully qualified, check that it is not there already, then run Pint. An entry left out fails in silence. See [contexts.md](references/contexts.md).
- Dependencies point inwards: Infrastructure, then Application, then Domain. Domain uses only `App\Shared\Domain`. A context never imports another context. `tests/Arch` enforces both and derives its rules from the `app/` listing; run it after you move code between layers.
- Every table starts with its context's code: `iaa_users`, never `users`. The migration and the model's `$table` must agree.
- Use Laravel's own `make:*` only with the full class name (`'App\Billing\Invoices\Infrastructure\Http\Policies\InvoicePolicy'`), or the file lands outside the context.

## Layers

| Piece | Rule | Reference |
|---|---|---|
| Context provider | Declares `$tablePrefix`, `$bindings`, `$events`, `$commands`, `$migrations`, `$routes`; no `boot()` | [contexts.md](references/contexts.md) |
| Aggregate root | An Eloquent model with a uuid, built through `new()`; changes go through its methods | [aggregates.md](references/aggregates.md) |
| Value objects, enums | `final readonly` classes and backed enums in `Domain` | [values.md](references/values.md) |
| Domain events | Recorded by the aggregate, published by a use case inside `DB::transaction`; ids and scalars only | [events.md](references/events.md) |
| Reads | Four repository methods, one `Find<Aggregate>`, a `Specification` that carries the owner | [reading.md](references/reading.md) |
| Writes | One `final readonly` use case per intention, typed against the repository contract | [use-cases.md](references/use-cases.md) |
| HTTP | `InertiaController`, closed resources, `abort(404)`, form requests | [http.md](references/http.md) |
| Tests | Pest 4 feature tests per context, the architecture suite, generator tests on a copy of `app/` | [testing.md](references/testing.md) |

Read the reference of the layer before you write code in it.

## Comments

If the code already says it (name, parameters, types, return), do not comment it. Write a comment only when it says something the code cannot.

| Write it | Never write it |
|---|---|
| WHY: a business rule, a workaround, a limit, the failure the code prevents | WHAT the code does (`// Save the invoice`) |
| A warning about a side effect or a non-obvious behavior | A method docblock that repeats the signature |
| `@throws`, which PHP cannot say in the signature | `@param` and `@return` that repeat native types |
| Types PHP cannot express and Larastan needs: `Collection<int, Invoice>`, `array<string, mixed>`, `@extends AggregateFactory<Invoice>` | Commented-out code (git keeps the history) |
| `@property` for the magic attributes of an Eloquent model | Visual separators (`// ====`) |
| The contract of an interface or class, when its name does not make it obvious | A class docblock that only repeats the class name, or an `@author` tag |
| In a test, why an unusual case exists | In a test, what `test('...')` already says |

```php
// Wrong
/**
 * Find an invoice by id.
 *
 * @param  string  $id
 * @return Invoice|null
 */
public function find(string $id): ?Invoice

// Right
public function find(string $id): ?Invoice

// Right: the comment carries what the code cannot
// The payment provider rejects refunds under 0.50, and says nothing useful when it does.
if ($amount < 0.5) {
    throw new RefundTooSmall();
}
```

When you edit a file, bring the code you touch to these rules. Leave untouched code alone.

## Review

When you review code in such a project, check for:

- An import that crosses a layer or a context.
- A generator report that was not registered: a binding, a migrations path, an event handler, a route file.
- `forceFill()` or a direct model change outside the aggregate.
- An event published outside a transaction, or recorded and never published.
- A read that skips the owner, or a fifth repository method.
- N+1 queries: a relation read in a loop or in a resource without `whenLoaded`.
- Paths with no test.
