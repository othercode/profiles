---
type: regex
pattern: '^(?![\s\S]*raise Exception\()[\s\S]*class \w+\([\w.]*(?:Exception|Error)\)'
arm: both
---

No generic `raise Exception(...)` is left, and at least one custom exception class is defined.
