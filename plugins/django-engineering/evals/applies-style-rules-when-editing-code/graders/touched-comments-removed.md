---
type: regex
pattern: '^(?![\s\S]*(?:# Get the order|# def old_refund|#\s+return legacy_refund))[\s\S]*```python'
arm: both
---

In the code it touched, the model removed the commented-out code and the comment that repeats the code.
