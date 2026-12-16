---
type: regex
pattern: '@dataclass\(frozen=True[^)]*\)\s*\n\s*class \w+\(\s*DomainEvent\s*\)'
arm: both
---

The event is a frozen dataclass that inherits from DomainEvent.
