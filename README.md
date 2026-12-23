# Chainlink Automation → CRE Migration Lint

> Zero-dependency static scanner that catches retired **Chainlink Automation v1.x / v2.1** interfaces (`2026-06-30` / `2026-07-31` shutdown), dead registry/LINK-autofund references, and unauthenticated **CRE `IReceiver.onReport`** handlers before deployment or in CI.

## 3 Deterministic Rules (Node.js >= 22, Zero Dependencies)

1. **`LEGACY_AUTOMATION_INTERFACE` (`CRITICAL`)** — flags `AutomationCompatibleInterface`, `KeeperCompatibleInterface`, `checkUpkeep(`, `performUpkeep(`, and `@chainlink/contracts/src/v0.8/automation/`.
2. **`RETIRED_REGISTRY_OR_ENV` (`CRITICAL`)** — flags retired registry references, legacy LINK auto-fund cron scripts, and deprecated `automation-ondemand` CI workflows.
3. **`CRE_RECEIVER_AUTH_MISSING` (`HIGH`)** — flags `onReport(...)` handlers missing either `msg.sender == forwarder` or `workflowId` / `workflowOwner` validation.

## Quickstart

```bash
# Run fixtures, determinism & hygiene checks
npm test

# Lint any file or repository directory (exit 0 = PASS, exit 1 = FAIL)
node src/lint.mjs fixtures/cre-ready.sol
node src/lint.mjs fixtures/legacy-upkeep.sol
```

## Included Fixtures

| Fixture | Status | Coverage |
| --- | --- | --- |
| `fixtures/cre-ready.sol` | `PASS` (exit `0`) | `IReceiver`, `onReport`, `i_forwarder`, `workflowId` + `workflowOwner` auth |
| `fixtures/legacy-upkeep.sol` | `FAIL` (exit `1`) | Triggers all 3 rules (`LEGACY_AUTOMATION_INTERFACE`, `RETIRED_REGISTRY_OR_ENV`, `CRE_RECEIVER_AUTH_MISSING`) |

## Fixed-Scope CRE Migration Service

Restore silently stopped upkeeps safely with authenticated CRE receivers and automated CI guardrails:

- **Pricing:** **`$1,500–$4,000 USDC`** fixed-scope Chainlink Automation v1/v2.1 → CRE migration PR + `IReceiver` auth hardening + CI guardrails
- **Delivery:** **48 hours – 5 days** via reviewable PRs
- **Settlement:** **USDC multisig** (milestone-based; zero custodial key handling)
- **Contact:** [https://klintworthbowthorpe.xyz](https://klintworthbowthorpe.xyz) · `hello@klintworthbowthorpe.cv`

## Limitations

Static heuristic scan only — verify final ABI encoding, forwarder addresses, and workflow permissions against current Chainlink CRE docs and fork tests before mainnet migration.
