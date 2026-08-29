# FairPrice Terminal

**A live AI valuation desk where fair-price decisions become shared on-chain facts.**

[Open the live terminal](https://fairprice-terminal.pages.dev) · [View the contract on Studionet](https://explorer-studio.genlayer.com)

![FairPrice Terminal](https://img.shields.io/badge/Network-GenLayer%20Studionet-57f287?style=flat-square) ![Contract](https://img.shields.io/badge/Contract-Intelligent%20Contract-2ef2a5?style=flat-square) ![Interface](https://img.shields.io/badge/Interface-Live%20Terminal-f5b942?style=flat-square)

FairPrice Terminal turns a product listing into a valuation instrument. A seller records an item, asks for an appraisal, and receives a fair-price band with a rationale and confidence signal. The result is not an estimate controlled by a single server: it becomes canonical only when GenLayer validators independently reproduce the appraisal.

## What happens on the desk

1. **List an instrument** — submit a title, category, condition, seller ask, and factual description.
2. **Request an appraisal** — the GenLayer intelligent contract evaluates the listing against its condition and relevant on-chain comparables.
3. **Reach consensus** — the leader proposes a valuation; validators independently derive and verify it.
4. **Print the band** — the terminal displays the accepted low, mid, and high values, confidence, and rationale.

```mermaid
flowchart LR
  A[Seller lists an item] --> B[FairPrice intelligent contract]
  B --> C[AI appraisal]
  C --> D[Independent validator reproduction]
  D -->|agreement| E[Canonical fair-price band]
  D -->|no agreement| F[Rejected appraisal]
  E --> G[Live terminal: tape, gauge, inspector]
```

## Why GenLayer matters

A fair value is not a fixed arithmetic calculation. Condition, description quality, and market context require judgment. FairPrice uses GenLayer precisely for this subjective step:

- An AI appraiser returns a structured low / mid / high band, confidence, and short rationale.
- Validators re-run the same judgment from the stored listing evidence instead of trusting one model response.
- The contract accepts only coherent bands: positive, ordered, sufficiently narrow, and consistent with the validator result.
- Once accepted, the valuation is shared state on Studionet that every participant can inspect.

The contract also keeps the objective rules deterministic: known categories and condition grades, sensible price limits, seller-only appraisal requests, capped descriptions, revision tracking, and paged reads.

## Product surface

The interface is designed as a market terminal, not a form wrapper.

- **Ticker rail** — recent listing and price movement signals.
- **Listings tape** — filterable instrument book grouped by category.
- **Valuation gauge** — low, mid, high, seller ask, and variance at a glance.
- **Inspector** — evidence, rationale, comparable listings, and appraisal state.
- **Consensus tape** — transaction lifecycle from pending through finalized.

Wallet connection supports installed EVM wallets, including MetaMask and Rabby. A wallet is required only for listing or requesting an appraisal; everyone can read the terminal without connecting.

## Intelligent contract

Source: [`contracts/contract.py`](./contracts/contract.py)

| Action | Result |
| --- | --- |
| `list_good(...)` | Creates a new unpriced valuation instrument. |
| `request_appraisal(listing_id)` | Runs the consensus appraisal flow for the seller's listing. |
| `get_summary()` | Returns desk totals, vocabulary, and limits. |
| `get_page(offset, limit)` | Returns a paged listing tape. |
| `get_listing(listing_id)` | Returns one complete instrument record. |
| `get_comparables(listing_id)` | Returns appraised peers used as valuation context. |

The contract does not accept deposits, custody funds, or transfer value. It only stores listings and appraisal state; users sign their own on-chain actions with their own wallets.

## Run locally

```bash
cd frontend
npm install
npm run dev
```

Create `frontend/.env.local` from the root [`.env.example`](./.env.example) and set:

```bash
NEXT_PUBLIC_GENLAYER_NETWORK=studionet
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...
NEXT_PUBLIC_EXPLORER_BASE_URL=https://explorer-studio.genlayer.com
```

## Verify

```bash
cd frontend
npm run typecheck

cd ..
pytest -q tests/direct
npm run test:rpc
```

The direct contract suite covers listing validation, seller authority, canonical band constraints, counter updates, comparables, pagination, and re-appraisal revisions. The executable RPC regression suite verifies that the production proxy preserves JSON-RPC transaction-status requests and accepted-finality responses, including its fail-closed 502 behavior.

## Deploy

```bash
npm run build:cloudflare
wrangler pages deploy dist --project-name fairprice-terminal
```

Production: [fairprice-terminal.pages.dev](https://fairprice-terminal.pages.dev)

---

Built for **GenLayer Studionet** — where subjective AI evaluations are independently reproduced before they become trusted application state.
