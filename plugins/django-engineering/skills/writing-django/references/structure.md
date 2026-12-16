# App structure

## Target layout

```text
<app>/
  models/        entity.py, entity_test.py
  services/      entity.py, entity_test.py
  selectors/     entity.py, entity_test.py
  use_cases/     do_something.py, do_something_test.py
  views/         entity_api.py, entity_api_test.py
  serializers/   entity.py, entity_test.py
  handlers/      entity_handler.py, entity_handler_test.py
  tasks/         sync_entity.py, sync_entity_test.py
  admin/         entity_admin.py
  factories.py
  management/commands/
```

Each directory has an `__init__.py` that re-exports its public API.

## Layer responsibilities

| Layer | Does | Never does |
|---|---|---|
| `models/` | Data schema, raw SQL | Business logic |
| `selectors/` | Read-only ORM queries, return QuerySets or DTOs | Modify data |
| `services/` | Business logic, DB writes, external API calls | HTTP concerns |
| `use_cases/` | Compose services and selectors into flows | Direct ORM |
| `views/` | HTTP handling: serialize, delegate, respond | Business logic |
| `serializers/` | Input and output validation and transformation | Side effects |
| `handlers/` | Domain event handlers and workflows | Direct ORM |
| `tasks/` | Background jobs that wrap a service call | Business logic |
| `management/commands/` | Command-line entry points that call a service or use case | Business logic |
| `admin/` | Django admin configuration | Business logic |

## Where does my code go?

| I need to... | Put it in |
|---|---|
| Read data from the DB | `selectors/` |
| Write, update or delete data | `services/` |
| Call an external API | `services/` |
| Combine several services or selectors | `use_cases/` |
| Handle an HTTP request | `views/` |
| Validate request input or output | `serializers/` |
| React to a domain event | `handlers/` |
| Run something in the background | `tasks/`, wrapping a service call |

## A new endpoint

Create it in this order, each file with its test: model (if new), selector or service, use case (only if it composes two or more), serializer, view, URL.

## File conventions

- One file per entity group or use case.
- Every file gets a colocated `*_test.py` next to it.
- A project that does not follow this layout adopts it incrementally, in the code each change touches.

## Older code

- Do not add endpoints to a large shared views file: create them in `views/`.
- Do not add logic to `models.py`: extract it to `services/` or `selectors/`.
- Do not add signal receivers for business side effects: use domain events in `handlers/` (see domain-events.md).
- Split a monolithic file when you modify it.
