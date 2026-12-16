---
type: regex
pattern: '^(?![\s\S]*def [^\n]*:[ \t]*\n[ \t]*(?:"""|''''''))[\s\S]*```python'
arm: both
---

No function has a docstring. Class docstrings are not matched.
