---
type: regex
pattern: '^(?![\s\S]*new\s+InvoicePaid\s*\()[\s\S]*InvoicePaid::new\('
arm: both
---

The event is built with `InvoicePaid::new(...)`, never `new InvoicePaid(...)`.
