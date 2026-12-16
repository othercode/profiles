---
name: writing-django
description: Writes Python code and pytest tests in Django projects with comment, style and layer rules, using views, selectors, services, use cases and domain events instead of signals. Use for any change to Python code in a Django project, including a one-line bug fix and tests, and when creating a new app or module.
---

# Writing Django

These rules apply to every Python file you write or edit in a Django project.

## Comments and docstrings

If the information can be read from the code (name, parameters, types, return), the comment is useless: do not write it. Write a comment only when it says something the code cannot.

| Write it | Never write it |
|---|---|
| WHY: a business rule, a workaround, a limit | WHAT the code does (`# Loop through users`) |
| A warning about a side effect or non-obvious behavior | Commented-out code (git keeps the history) |
| `TODO(#123)` or `WARNING:` with context | A function docstring (the signature documents it) |
| A class or interface contract docstring | Visual separators (`# ====`, `# ---`, section banners) |
| Django `help_text` and other text end users see | Args and Returns blocks that repeat the type hints |

```python
# Wrong
def get_customer_by_email(email: str) -> Customer | None:
    """Get a customer by their email address."""
    # Query the database for the customer
    return Customer.objects.filter(email=email).first()


# Right
def find_customer_by_email(*, email: str) -> Customer | None:
    return Customer.objects.filter(email=email).first()


# Right: the comment carries what the code cannot
# The payment provider rejects polling faster than once a minute
if poll_interval_seconds < 60:
    raise PollIntervalTooShort()


class PaymentGateway(Protocol):
    """Charges a customer. Implementations own the retries and the idempotency key."""
```

When you edit a file, bring the code you touch to every rule on this page. Change a signature only when you can update every caller in the same change; otherwise keep it and say so in one line.

## Style

| Rule | Write |
|---|---|
| Keyword-only parameters | `def func(*, a, b)` for 2 or more parameters, called as `func(a=..., b=...)`. Not for a single parameter, math operations, tests or fixtures |
| Custom exceptions | A class such as `class RefundFailed(Exception)`, never `raise Exception("...")` |
| Absolute imports | `from shop.orders.models import Order`, never relative |
| Early returns | Guard clauses first, the happy path last, no nested if and else |
| `find_` and `get_` | `find_*` returns `T \| None`; `get_*` returns `T` and raises if not found |
| Linter disables | `# type: ignore[rule] because <reason>`, never a bare `# type: ignore` |

Type hints on every function signature.

## Layers

Each piece of code goes in its layer. Before you write code in a layer, read its reference.

| Layer | Does | Never does | Reference |
|---|---|---|---|
| `views/` | HTTP only: validate, delegate, serialize, respond | ORM queries, `.save()`, business logic | [views.md](references/views.md) |
| `selectors/` | Read-only queries, return a QuerySet or a frozen DTO | Modify data | [selectors.md](references/selectors.md) |
| `services/` | Business logic that writes: DB writes, external APIs, side effects | Read-only queries, HTTP concerns, classes | [services.md](references/services.md) |
| `use_cases/` | Compose 2 or more services or selectors, transactional flows | Direct ORM, wrapping a single service call | [use-cases.md](references/use-cases.md) |
| `handlers/` and events | React to a domain event | Django signals for business side effects | [domain-events.md](references/domain-events.md) |

For a new app, a new module or deciding where code goes, read [structure.md](references/structure.md).

## Tests

Before you write or change a test (`*_test.py`, a pytest fixture, `conftest.py`), read [testing.md](references/testing.md). The core rules:

- Every new file gets a colocated `*_test.py`.
- Name tests `test_<subject>_should[_not]_<expectation>[_when_<scenario>]`. Plain functions, never `class Test...`.
- Type every fixture parameter, against the Protocol when there is one.
- No ORM in tests: create and check state through services and selectors, never `.objects`.
- Test the public API as a black box. Every test must catch a real regression, never only assert that a mock was called.

## Review

When you review Django code, check for:

- N+1 queries: a query inside a loop, or a missing `select_related` or `prefetch_related`.
- Missing type hints.
- ORM calls outside selectors and services.
- Paths with no test.
