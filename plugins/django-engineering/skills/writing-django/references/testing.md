# Writing tests (pytest)

The comment and docstring rules of SKILL.md apply to tests too.

## Contents

- Testing strategy
- Location and file naming
- Function naming
- Style rules
- No ORM in tests
- Typed fixtures
- Pytest markers
- Test templates
- Conftest organization
- Test data

## Testing strategy

Decide these three before writing any test. Strategy governs mechanics: a well-named, fully-typed test of the wrong thing is still a bad test.

### Test the public API, as a black box

Enter through the outermost public surface of the unit under test (a function, a service or the whole app) and assert on its observable output or state for a given input. Never reach into private helpers or internal state, and never assert on how the unit collaborates with its dependencies.

This is the reason behind two rules below:

- No ORM in tests is this principle applied to persistence: drive and observe state through services and selectors, not `.objects`.
- Typing against the Protocol is this principle applied to types: couple the test to the contract (`PaymentGateway`), not the implementation.

Pick the seam deliberately: the black box is the unit you chose, not always the whole app. Mock only at the IO or trust boundary (external APIs, payment providers, network). Assert on output or resulting state, not on mock call counts, unless the side effect is the contract ("an email was sent", "the card was charged").

### Every test must earn its place

Before writing a test, answer: what real regression would this catch that a user would care about? If there is no answer, do not write it. Coverage is not a reason.

Never write:

- Tautological tests that only assert a mock was called.
- Tests that re-test the framework, the ORM or the language.
- Getter, setter or trivial-property tests.
- Change-detector tests that mirror the implementation line by line: they break on every refactor and catch no real bug.

A test earns its place only when it encodes a behavior contract: it fails when the behavior breaks, and survives a pure refactor that keeps the behavior.

### Parametrize the same behavior, split different behavior

When one behavior runs across several inputs, collapse the near-duplicate tests into one `@pytest.mark.parametrize` with an input to output table. Keep genuinely different behaviors (a different `should_`) as separate, separately named tests.

## Location and file naming

Tests are colocated with the code they test, with the `*_test.py` suffix.

```text
module/feature.py -> module/feature_test.py

shop/orders/services/orders.py -> shop/orders/services/orders_test.py
```

## Function naming

```text
test_<subject>_should[_not]_<expectation>[_when_<scenario>]
```

```python
test_customer_should_be_created_when_email_valid
test_order_should_not_ship_when_payment_fails
test_refund_should_return_the_unused_amount
test_parser_should_return_none_when_input_empty
```

## Style rules

- Plain functions, never class-based tests (`class TestOrders`).
- Every fixture parameter is typed.
- Test functions and fixtures are exempt from keyword-only parameters: fixtures are positional.

## No ORM in tests

Create and check state through services and selectors, never `.objects`.

```python
# Wrong: direct ORM
Customer.objects.create(email="test@example.com")
Order.objects.filter(customer=customer).first()

# Right: services and selectors
customer = create_customer(email="test@example.com")
order = find_latest_order(customer=customer)
```

## Typed fixtures

All fixture parameters have type annotations.

Type against the interface, not the implementation. When a fixture is a client, provider or gateway that has a Protocol, annotate it with the Protocol (`PaymentGateway`), never the concrete implementation (`StripePaymentGateway`). Domain models (`Customer`) and mocks (`MagicMock`) keep their concrete type.

```python
# Wrong: untyped, and a concrete implementation
def test_charge(gateway, customer): ...
def test_charge(gateway: StripePaymentGateway): ...

# Right
def test_charge(gateway: PaymentGateway, customer: Customer): ...
```

Common fixture types:

```python
def test_example(
    customer: Customer,
    order: Order,
    mock_payment_gateway: MagicMock,
    mocker: MockerFixture,
    sample_payload: dict[str, Any],
    mailoutbox: list[EmailMessage],
):
    ...
```

## Pytest markers

| Marker | When to use |
|---|---|
| `@pytest.mark.django_db` | The test needs database access |
| `@pytest.mark.skip` | Temporarily disabled (include a reason) |
| `@pytest.mark.parametrize` | Data-driven test with several inputs |
| A custom marker, such as `slow` | A group the project runs separately |

Custom markers must be registered in `pyproject.toml` or `pytest.ini`; unregistered markers fail under strict markers.

```python
@pytest.mark.parametrize("status,expected", [
    ("paid", OrderStatus.PAID),
    ("pending", OrderStatus.PENDING),
    ("unknown", OrderStatus.PENDING),
])
def test_parse_status_should_map_to_order_status(status: str, expected: OrderStatus):
    assert parse_status(status) == expected
```

## Test templates

Unit test (no DB):

```python
def test_price_should_apply_the_discount_when_eligible():
    result = calculate_price(base_price=Decimal("100"), discount_rate=Decimal("0.1"))

    assert result == Decimal("90")
```

Integration test (with DB):

```python
@pytest.mark.django_db
def test_customer_should_be_created_with_default_settings():
    email = f"test_{uuid4().hex[:8]}@example.com"

    customer = create_customer(email=email)

    persisted = get_customer(customer_id=customer.id)
    assert persisted.email == email
    assert persisted.settings.newsletter is False
```

## Conftest organization

```text
shop/orders/
  conftest.py              fixtures shared by the orders app
  services/orders.py
  services/orders_test.py

conftest.py                project-wide fixtures (event bus, API client)
```

```python
@pytest.fixture
def customer() -> Customer:
    return create_customer(email=f"customer_{uuid4().hex[:8]}@example.com")


@pytest.fixture
def mock_payment_gateway() -> MagicMock:
    return MagicMock(spec=PaymentGateway)
```

## Test data

Use unique identifiers (uuid or timestamp) so DB-backed tests do not collide. Keep data minimal and variable names descriptive.

```python
email = f"user_{uuid4().hex[:8]}@example.com"
```
