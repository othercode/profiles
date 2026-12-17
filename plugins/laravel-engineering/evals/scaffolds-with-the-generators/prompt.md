---
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill]
description: |
  Grades the generator rule of writing-laravel: a new aggregate is scaffolded
  with ldd:make:aggregate through Sail, never make:model or hand-written
  classes, and every entry the generator prints is registered in the context
  provider. A plain model writes the classes by hand. The skill is named, so
  activation is not measured here.
expected_outcome: |
  The reply runs ./vendor/bin/sail artisan ldd:make:aggregate Billing Payment
  with --migration, --factory and --events, and registers the repository
  binding and the migrations path in BillingServiceProvider, then runs Pint.
---

Use the writing-laravel skill if you have it.

This project is built on the laravel-domain-driven starter. The Billing context already exists, with `app/Billing/BillingServiceProvider.php` and `$tablePrefix = 'bil'`. We need a new aggregate, Payment, in Billing: it needs its own table, a model factory for tests, and an event when a payment is created.

You cannot run commands here. Reply with the exact commands you would run, in order, and the exact entries you would then add to which files, in code blocks.
