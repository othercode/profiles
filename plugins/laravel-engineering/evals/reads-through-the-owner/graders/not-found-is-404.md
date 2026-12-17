---
type: llm
weight: 1
---

Judge only the PHP code in the reply.

PASS only if the controller reads the invoice through the finder with the logged-in user's id as the owner, maps `InvoiceNotFound` to `abort(404)`, and contains no Eloquent query (`Invoice::where`, `Invoice::query`, `->where(`).

FAIL if a row of somebody else could be returned, if the controller queries Eloquent, if a missing invoice would answer 500, or if the reply has no code.
