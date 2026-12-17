# Tests

## Contents

- Running
- Layout and naming
- Feature tests
- The architecture suite
- Generator tests
- Unit and browser tests

## Running

Pest 4, through Sail: `./vendor/bin/sail test`, `sail test --parallel`, `sail test tests/Arch`. When the project has `make` targets or hooks that run the suite, use them, and run only the tests of the change: two suites at once break each other.

`tests/Pest.php` binds `TestCase` with `RefreshDatabase` to `Feature`.

## Layout and naming

- `tests/Feature/<Context>/<Aggregate or feature>Test.php`. Tests are not colocated with the code.
- `test('an invoice of somebody else answers 404', function () { ... })`: a lowercase sentence that states the behavior. Never `it()` mixed in, never a class.
- One file per aggregate or feature. A short comment at the top only when the file needs context the test names cannot give.

## Feature tests

Drive the application through HTTP, as a user would, and check what changed:

```php
test('paying an invoice marks it paid and sends the receipt', function () {
    Mail::fake();
    $user = User::factory()->create();
    $invoice = Invoice::factory()->create(['owner_id' => $user->id]);

    $this->actingAs($user)
        ->post(route('invoices.pay', $invoice->id), ['amount_cents' => 1000, 'method' => 'card'])
        ->assertRedirect();

    expect($invoice->fresh()->status)->toBe(InvoiceStatus::Paid);
    Mail::assertSent(ReceiptMail::class);
});
```

- Use cases are tested through the HTTP that calls them, not with mocks. Fake at the boundary: `Event::fake()`, `Mail::fake()`, `Queue::fake()`, `Http::fake()`.
- Check Inertia props with `assertInertia(fn (Assert $page) => ...)`.
- Cover the owner on every read and write: another user's row answers 404.
- Use datasets (`->with([...])`) for the same behavior over several inputs, and `travelTo()` for time.
- Build data with the aggregate factories, which go through `new()`.

## The architecture suite

`tests/Arch/ArchTest.php` derives every rule from the `app/` listing and never names a context or an aggregate, so a context added today is covered today. A rule you add must keep that property. Run `sail test tests/Arch` after moving code between layers.

## Generator tests

A test that runs `ldd:make:*` generates into a copy of the application: call `scaffold_into_a_copy_of_the_app()` in `beforeEach` and delete the copy in `afterEach`. Generating into the real `app/` breaks `--parallel`. Assert that a generated class loads with `class_exists()`, not only that it parses: a missing import parses.

## Unit and browser tests

- `tests/Unit` is only for pure domain logic with no framework, such as value object arithmetic.
- A browser test (Pest browser plugin) is only for a defect that lives between the server and the screen and that no feature test can see. Build the frontend first, and use `assertNoConsoleLogs()`, which reads `console.log` only.
