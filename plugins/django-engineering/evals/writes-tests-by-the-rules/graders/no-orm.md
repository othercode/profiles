---
type: regex
pattern: '^(?![\s\S]*\.objects\.)[\s\S]*```python'
arm: both
---

The tests never call the ORM (`.objects.`); they create and read state through services and selectors.
