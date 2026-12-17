# Contexts and generators

## Contents

- Layout
- The generators
- The context provider
- Routes
- Between contexts
- Seeders

## Layout

```text
app/
├── Billing/                              a bounded context
│   ├── BillingServiceProvider.php
│   ├── Shared/                           what its aggregates share: routes, context-wide handlers
│   │   └── Infrastructure/Http/Routes/{web,api}.php
│   └── Invoices/                         an aggregate
│       ├── Domain/                       root, Contracts, Events, Exceptions, Factories, Specifications, Enums
│       ├── Application/                  use cases, Find<Aggregate>, EventHandlers
│       └── Infrastructure/               Http (Controllers, Requests, Resources), Persistence (repository, Migrations, Seeders)
└── Shared/                               the foundation, not a context: Domain and Infrastructure only
```

An aggregate has no fixed shape: it gets only the layers it needs.

## The generators

| Command | Writes |
|---|---|
| `ldd:make:bounded-context Billing bil [--web] [--api]` | The provider, registered in `bootstrap/providers.php`, and the route files asked for. The only command that wires itself |
| `ldd:make:aggregate Billing Invoice [flags]` | The root, its repository contract and Eloquent implementation, its exceptions |
| `ldd:make:use-case Billing Invoice CreateInvoice [--publishes]` | A use case; `--publishes` saves and publishes inside one transaction |
| `ldd:make:event-handler Billing Invoice NotifyAccounting [--event=] [--queued]` | A handler for `<Aggregate>Created` or the event named |

`ldd:make:aggregate` flags: `--migration`, `--factory`, `--seeder`, `--events`, `--requests`, `--web`, `--api`, `--all`, and `--table=` to rename the table. Repeatable, not in `--all`: `--mail=`, `--job=`, `--notification=`, `--command=`. Run `--help` for the rest.

The commands only create files, and run again with a new flag they write only what is missing. Every command but the first ends with a report. Paste each entry into the file it names:

| Entry | Missing, it fails like this |
|---|---|
| `$bindings` | The repository throws on first resolve |
| `$migrations` | `migrate` reports nothing to run |
| `$events` | The handler is never called |
| `$routes` | The route answers 404 |
| `$commands` | The command does not exist |
| `DatabaseSeeder` | The seeder never runs |

None of them fails at boot. The report never read the file, so check for an existing entry before you paste.

Scaffolded code may need a fix by hand where the project has moved past the stubs: for example, a project with specifications replaces the generated `match(array $criteria): Collection` with the signature in reading.md.

## The context provider

```php
class BillingServiceProvider extends BoundedContextServiceProvider
{
    public string $tablePrefix = 'bil';

    /** @var array<class-string, class-string> */
    public array $bindings = [
        InvoiceRepository::class => EloquentInvoiceRepository::class,
    ];

    /** @var array<class-string, class-string|array<int, class-string>> */
    protected array $events = [
        InvoiceCreated::class => [NotifyAccounting::class, UpdateLedger::class],
    ];

    /** @var array<int, class-string> */
    protected array $commands = [];

    /** @var array<int, string> */
    protected array $migrations = [
        __DIR__.'/Invoices/Infrastructure/Persistence/Migrations',
    ];

    /** @var array<string, array<int, string>> */
    protected array $routes = [
        'web' => [__DIR__.'/Shared/Infrastructure/Http/Routes/web.php'],
    ];
}
```

- `$routes` is keyed by middleware group, each with a list of route files.
- The base class is `ComplexHeart\Infrastructure\Laravel\BoundedContextServiceProvider` and boots every array. A `boot()` method here means something belongs in an array instead; if one must exist, call `parent::boot()`.
- `$tablePrefix` is two or three lowercase letters, chosen when the context is created and never derived: someone reading `bil_invoices` must be able to name the context.
- `$events` is keyed by the event class. A second entry under the same key replaces the first without an error: list several handlers in an array.
- `register()` may hold singletons and tagged lists; wiring that fits an array goes in the array.

## Routes

Routes live in the context, never in `routes/web.php`. The provider applies the middleware group but no URI prefix, so `api.php` declares `Route::prefix('api')` itself. Routes are method-based: `[InvoiceController::class, 'show']`.

## Between contexts

A context never imports another one.

- **To react to something that happened in another context**, the event lives in `App\Shared\Domain\Events`, and each context that cares has a handler in `<Context>/Shared/Application/EventHandlers`, declared in its own provider. A user deleted in IdentityAndAccess is forgotten by every other context this way.
- **To ask another context a question synchronously**, declare a port (an interface) in `App\Shared\Domain`, implement it in the context that owns the answer, and bind it in that context's provider.
- A column that points at another context's row is a plain indexed uuid, with no foreign key.

## Seeders

Seeders live beside the aggregate in `Infrastructure/Persistence/Seeders` and run only when `DatabaseSeeder` lists them, in order: a seeder whose data another needs goes first. Sample data goes in `$fixtures`, which never runs in production, and a production seeder never calls `factory()`.
