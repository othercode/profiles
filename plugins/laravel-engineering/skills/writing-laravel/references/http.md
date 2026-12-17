# HTTP

## Contents

- Controllers
- Resources
- Form requests
- Flash messages
- Authorization

## Controllers

Controllers live in `<Aggregate>/Infrastructure/Http/Controllers`, API ones in `Controllers/API`. They are `final`, method-based (`index`, `show`, `store`, `destroy`), and generated with `ldd:make:aggregate --web` or `--api`.

```php
final class InvoiceController extends InertiaController
{
    public function index(SearchInvoicesRequest $request, FindInvoice $invoices): Response
    {
        $page = $invoices->byCriteria($request->forOwner($request->user()->id));

        return $this->render($request, 'Invoices/Index', [
            'invoices' => InvoiceResource::collection($page->items())->resolve($request),
            'meta' => [
                'total' => $page->total(),
                'per_page' => $page->perPage(),
                'current_page' => $page->currentPage(),
                'last_page' => max(1, $page->lastPage()),
            ],
        ]);
    }

    public function destroy(Request $request, string $id, DeleteInvoice $delete): RedirectResponse
    {
        try {
            $delete->forOwner($request->user()->id, $id);
        } catch (InvoiceNotFound) {
            abort(404);
        }

        return to_route('invoices.index');
    }
}
```

- A web controller extends `App\Shared\Infrastructure\Http\Controllers\InertiaController` and calls `$this->render($request, 'Page', $props)`, never `Inertia::render()`, so the page goes through the base class's rendering callbacks.
- Use cases and finders are injected per action. The owner comes from `$request->user()->id`.
- A domain `NotFound` becomes `abort(404)`. Left unhandled it answers 500.
- No ORM calls and no business logic: validate, call the application, shape the response.
- Inertia pages live where `vite.config.js` says (`resources/templates/.../js/Pages` in the starter), not `resources/js/Pages`.

## Resources

`Infrastructure/Http/Resources/<Aggregate>Resource`, generated with `--web` or `--api`.

- A resource starts closed, with `id` only. An attribute is published because somebody listed it, not because a migration added it.
- An API controller returns the resource, and Laravel wraps it in `data`.
- An Inertia prop passes `(new InvoiceResource($invoice))->resolve($request)`. Without `resolve()`, Inertia calls `toArray()` directly and `when()` leaves `MissingValue` objects behind.
- Read a relation only with `whenLoaded()`, so a resource never causes N+1 queries.

## Form requests

`Infrastructure/Http/Requests`, `final`, extending `FormRequest` (or `SearchRequest` for a search). Authentication comes from the route middleware, so `authorize()` is needed only for a rule beyond it.

```php
final class PayInvoiceRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            // The provider refuses more than one million in a single payment.
            'amount_cents' => ['required', 'integer', 'min:1', 'max:100000000'],
            'method' => ['required', Rule::enum(PaymentMethod::class)],
        ];
    }

    public function paymentMethod(): PaymentMethod
    {
        return PaymentMethod::from($this->validated('method'));
    }
}
```

- Typed accessors turn validated input into domain types, so the controller never parses strings.
- A comment explains a bound only when the bound is not obvious.

## Flash messages

Redirect with the macros of the Shared provider: `withSuccessBanner()`, `withInfoBanner()`, `withWarningBanner()`, `withErrorBanner()`, and the four `with*Alert()`.

## Authorization

Abilities are a `Permission` enum in `App\Shared\Domain`, named `<context>:<action>`, with a Gate defined for each one in the owning provider. Use the Gate, or the token's abilities for API clients; a row's ownership is checked by the finder, not by a Gate.
