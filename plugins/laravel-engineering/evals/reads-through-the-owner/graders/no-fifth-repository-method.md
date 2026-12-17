---
type: regex
pattern: '^(?![\s\S]*interface\s+InvoiceRepository[\s\S]*function\s+(?!find\b|match\b|save\b|delete\b)\w+\s*\()[\s\S]*```php'
arm: both
---

The repository contract keeps its four methods: no `findByOwner`, `unpaidOf` or similar is added.
