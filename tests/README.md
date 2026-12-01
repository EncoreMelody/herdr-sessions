# Tests of the Sessions mod

Not part of the pull request: they are here so that a reviewer can run them. No dependencies, no herdr, synthetic data only.

```sh
node --test tests/open-session.test.mjs              # 19 tests
REF=bb6912b node --test tests/open-session.test.mjs  # the same tests on the commit before the change
python tests/mutate.py                               # breaks one condition of main.js at a time
```

Not covered: drawing, the readers in `index.js`, the claude.ai links.

Written by Claude Opus 5.5 (Claude Code).
