---
type: regex
pattern: '^(?![\s\S]*def test_(?!\w*_should)\w*\()[\s\S]*def test_\w*_should'
arm: both
---

Every test is named `test_<subject>_should[_not]_<expectation>[_when_<scenario>]`.
