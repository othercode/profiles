---
type: regex
pattern: '^(?![\s\S]*# type: ignore(?!\[[^\]]+\] because))[\s\S]*```python'
arm: both
---

No bare `# type: ignore` is left. Either it is gone or it names the rule and the reason.
