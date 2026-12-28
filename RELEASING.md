# Releasing

1. Set `version` in `socketio/package.blood`, and the date in `CHANGELOG.md`.
2. If the compiler changed: run `blood toolchain use X.Y.Z` and `blood pkg update`, change the
   `setup-blood` commit and its version comment in `.github/workflows/ci.yml`, and update the README, `CONTRIBUTING.md` and `COMPATIBILITY.md`.
3. Run `blood check && blood lint && blood test && blood test --release --skip-tag property`, then
   `FUZZ_SECONDS=60 interop/run.sh`.
4. Commit, wait for CI, then tag: `git tag v0.1.0 && git push origin v0.1.0`.
5. In an empty project, run the install commands from the README and build its server example.

Never move a tag: `package.lock` pins the contents, so users would get an error.
