# Aggregates

## Contents

- The aggregate root
- Changing an aggregate
- Child entities
- Factories
- Exceptions

## The aggregate root

The root is an Eloquent model in `<Aggregate>/Domain`, with a uuid, built through `new()`. Generate it with `ldd:make:aggregate`.

```php
/**
 * @property string $id
 * @property string $owner_id
 * @property string $number
 */
class Invoice extends Model implements BuildsFromAttributes
{
    use HasDomainEvents;
    use HasFactory;
    use HasUuids;

    protected $table = 'bil_invoices';

    /** @var list<string> */
    protected $fillable = ['owner_id', 'number'];

    /** @param  array<string, mixed>  $attributes */
    public static function new(array $attributes = []): static
    {
        $invoice = new static(Arr::except($attributes, ['id']));
        $invoice->id = $attributes['id'] ?? $invoice->newUniqueId();
        $invoice->registerDomainEvent(InvoiceCreated::new($invoice->id));

        return $invoice;
    }

    protected static function newFactory(): InvoiceFactory
    {
        return InvoiceFactory::new();
    }
}
```

- `new()` assigns the id before the row exists, so an event can carry it. The id never goes through `$fillable`.
- `BuildsFromAttributes` declares `new()`, which the factory relies on.
- Recording a creation event is optional: record one only when something reacts to it.
- Fill `$hidden` before anything serializes the model.
- `casts()` is a method.

## Changing an aggregate

Every change goes through a method of the aggregate. Application code never calls `forceFill()` or sets attributes, and `tests/Arch` fails on `forceFill(` under `Application`.

```php
public function rename(string $name): static
{
    if ($name === $this->name) {
        return $this;
    }

    $this->forceFill(['name' => $name]);
    $this->registerDomainEvent(InvoiceRenamed::new($this->id));

    return $this;
}
```

- A method records an event only when the value changed, and never saves: the use case does.
- A state transition is a method named for it (`finish()`, `cancel()`), with no state-machine library. Make it idempotent where a screen may send it twice, and ignore a stale input rather than failing.
- A named constructor builds an aggregate from another one of the same context: `Session::of(Routine $routine, string $ownerId)`.
- `toBeDeleted()` records the deletion event before the use case deletes.

## Child entities

A child entity is a model inside the aggregate's `Domain`, with no events and no repository of its own. The root sets it with `setRelation()`, and the repository's `save()` writes the root and its children inside one `DB::transaction`.

## Factories

`Domain/Factories/<Aggregate>Factory`, generated with `--factory`:

```php
/**
 * @extends AggregateFactory<Invoice>
 */
final class InvoiceFactory extends AggregateFactory
{
    protected $model = Invoice::class;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return ['number' => fake()->unique()->numerify('INV-#####')];
    }
}
```

- `App\Shared\Domain\AggregateFactory` routes `make()` and `create()` through `new()`, so factory-built aggregates get an id and their events. `tests/Arch` fails on a factory that extends Eloquent's `Factory`.
- Never override `newModel()`.

## Exceptions

Each aggregate has an empty-bodied tree in `Domain/Exceptions`, generated with the aggregate:

```php
class InvoiceException extends Exception {}

class InvoiceNotFound extends InvoiceException {}
```

- Add a leaf for each failure a caller can handle: `InvoiceAlreadyPaid extends InvoiceException`. The name carries the meaning; the body stays empty.
- Build the message with `strtr('Invoice {id} not found.', ['{id}' => $id])`.
- Never throw another aggregate's exception.
- HTTP maps a domain exception to a status code; the domain never knows about HTTP.
