---
name: structuring-projects
description: Sets the layers of a Django project, with repositories for data access, services for business logic and thin views, commands and tasks. Use when adding an endpoint, a management command or a background task, or when deciding where new code goes.
---

# Structuring projects

## Layers

- Repositories own all data access. Views, serializers, commands and tasks never query the ORM.
- Services hold the business logic. Views, management commands and tasks only call them.
- Inject dependencies through a container. Never instantiate them inline.

## A new endpoint

Create, in order: model, repository, service, serializer, view, URL and test.

## Review

Check for N+1 queries, missing type hints, ORM calls outside repositories and untested paths.
