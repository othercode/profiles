# Value objects and enums

## Value objects

A value object is a `final readonly` class in the aggregate's `Domain`, or in `<Context>/Shared/Domain` when several aggregates of the context use it. It has no identity and never changes: an operation returns a new one.

```php
final readonly class Money
{
    private function __construct(public int $cents, public string $currency) {}

    public static function of(int $cents, string $currency): self
    {
        if ($cents < 0) {
            throw new InvalidMoney(strtr('{cents} is negative.', ['{cents}' => $cents]));
        }

        return new self($cents, $currency);
    }

    public static function zero(string $currency): self
    {
        return new self(0, $currency);
    }

    public function plus(self $other): self
    {
        return new self($this->cents + $other->cents, $this->currency);
    }
}
```

- Validate in a named constructor and throw a domain exception of the aggregate.
- Prefer computing a value object from stored columns over a custom cast, until a cast is clearly simpler.
- Store exact values and round only when presenting them.

## Enums

A fixed set of values is a string-backed enum in `Domain/Enums`, cast in the model's `casts()`:

```php
enum InvoiceStatus: string
{
    case Draft = 'draft';
    case Sent = 'sent';
    case Paid = 'paid';
}

protected function casts(): array
{
    return ['status' => InvoiceStatus::class];
}
```

A list of enum values in one column uses `AsEnumCollection::of(InvoiceTag::class)`. Behavior that belongs to the value (a label, a unit) is a method on the enum.
