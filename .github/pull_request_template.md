## Change

A new technology, a variant, an upgrade (old and new version, changelog link) or another change,
in a line or two. See
[CONTRIBUTING.md](https://github.com/faustienf/high-load-feature-benchmark/blob/main/CONTRIBUTING.md).

## Checklist

- [ ] One technology; the diff touches only `src/technologies/<id>/**`, `package.json` and
      `pnpm-lock.yaml`, or this is not a technology pull request.
- [ ] `pnpm verify:tech <id>` passes; its full output is below and every step 1 warning is answered.
- [ ] Every equality tool is linked at the pinned version, here and in `meta.equalityTools`.
- [ ] `counts.json` is new or unchanged, or every changed count is explained in `derived-values.md`
      and below and was written with `--rewrite-counts`.
- [ ] `no-input-memo` or `fixed-inputs` on an id without a golden row was agreed first.
- [ ] Any change to `timerMovedValues` or `library-timer`, for any id, golden row or not, was
      approved by the owner, who updated `timerMovedApprovals` in `src/harness/goldenCounts.ts`.
- [ ] An upgrade moves one library, at least 7 days old, with its docs links on the new tag.
- [ ] `pnpm verify` and `pnpm e2e` pass locally.

## Equality tools

- `api`: docs link at the pinned version

## `pnpm verify:tech <id>` output

```text

```
