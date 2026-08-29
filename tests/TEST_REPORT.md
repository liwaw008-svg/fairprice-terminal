# Test Report: fairprice-terminal

Instrument under test: `contracts/contract.py` (FairPriceTerminal)
Runner pinned: `py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6`

## Static checks

| Check | Command | Result |
| --- | --- | --- |
| Lint (AST safety) | `genvm-lint lint contracts/contract.py` | pass |
| Validate (SDK semantics) | `genvm-lint validate contracts/contract.py` | pass |
| Schema (ABI) | `genvm-lint schema contracts/contract.py` | 5 view, 2 write, 0 ctor params |

## Direct mode suite

Run: `python -m pytest tests/direct/ -v`
Result: 15 passed.

Windows note: `tests/direct/conftest.py` installs a narrow `os.unlink` shim.
The gltest direct loader maps an encoded message temp file onto stdin and then
unlinks it immediately, which Windows refuses while the handle is open. The shim
defers only that failed deletion to interpreter exit. It does not alter any
contract logic or state.

### Deterministic input guards (`test_guards.py`)

| Test | Asserts |
| --- | --- |
| test_list_good_happy_path | listing stored as `unpriced` with clean fields |
| test_reject_unknown_category | category outside the vocabulary reverts |
| test_reject_unknown_condition | condition outside the grade set reverts |
| test_reject_price_out_of_bounds | ask above `MAX_UNIT_PRICE` reverts |
| test_reject_short_title | title under 2 chars reverts |
| test_reject_short_description | description under 8 chars reverts |
| test_appraisal_requires_seller | non seller cannot request appraisal |
| test_appraisal_missing_listing | appraisal on unknown id reverts |

### Deterministic backstops and views (`test_appraisal.py`)

| Test | Asserts |
| --- | --- |
| test_appraisal_stores_clamped_band | valid band stored, counters move |
| test_non_monotonic_band_rejected | low > high band rendered harmless as `rejected` |
| test_band_too_wide_rejected | band wider than 80 percent of midpoint rejected |
| test_confidence_clamped | confidence over 100 clamped to 100 |
| test_reappraisal_updates_revision | revision increments, no double counting |
| test_paged_view_newest_first | paged view returns newest listing first |
| test_comparables_only_appraised | only appraised listings surface as comparables |

The rejection tests are the substance guarantee at the storage layer: a band
that violates monotonicity or is uselessly wide never becomes canonical state,
it is downgraded to `rejected` with a reason.

## RPC regression suite

Run: `npm run test:rpc`  
Result: 2 passed.

The executable proxy suite sends the same JSON-RPC transaction-status request used by the application and asserts that the Cloudflare Function preserves the POST method, JSON body, content type, trace header, upstream status, response headers, and accepted finality payload. A second test forces an upstream network failure and verifies the stable JSON 502 response.

## Consensus path

The validator function `validator_fn` in `request_appraisal` re-runs the
appraisal independently and rejects the leader result unless:

1. The leader band is strictly positive and monotonic (`0 < low <= mid <= high`).
2. The two midpoints agree within a 1.6x tolerance.
3. The leader band overlaps the validator band.

Direct mode runs the leader only, while the RPC regression suite protects the
deployed transaction-status path used to observe consensus finality. A deeper
validator integration suite can additionally be run against GLSim:

```
python -m pytest tests/integration/ -v
```

against a configured GenLayer simulator.
