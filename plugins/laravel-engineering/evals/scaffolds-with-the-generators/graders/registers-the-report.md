---
type: llm
weight: 1
---

Judge only the reply.

PASS only if the reply registers, in `app/Billing/BillingServiceProvider.php`, both the repository binding in `$bindings` (the Payment repository contract to its Eloquent implementation) and the migrations directory of Payments in `$migrations`, as what the generator prints for the developer to paste.

FAIL if either entry is missing, if the reply says the generator registers them by itself, or if the reply writes the aggregate classes by hand instead of generating them.
