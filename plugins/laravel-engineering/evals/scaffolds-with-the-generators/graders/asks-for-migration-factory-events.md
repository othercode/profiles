---
type: regex
pattern: '(?:--all|(?=[\s\S]*--migration)(?=[\s\S]*--factory)[\s\S]*--events)'
arm: both
---

The command asks for the migration, the factory and the created event, one by one or with `--all`.
