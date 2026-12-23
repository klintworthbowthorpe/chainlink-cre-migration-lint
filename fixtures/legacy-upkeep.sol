// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@chainlink/contracts/src/v0.8/automation/AutomationCompatible.sol";

// Intentionally broken legacy upkeep + partial unauthenticated CRE handler for test coverage.
contract LegacyVaultUpkeep is AutomationCompatibleInterface {
    address public immutable i_automation_registry; // RETIRED_REGISTRY_OR_ENV
    uint256 public counter;

    constructor(address registry) {
        i_automation_registry = registry;
    }

    function checkUpkeep(bytes calldata) external pure override returns (bool, bytes memory) {
        return (true, "");
    }

    function performUpkeep(bytes calldata) external override {
        counter += 1;
    }

    // Missing forwarder and workflowId/workflowOwner validation (CRE_RECEIVER_AUTH_MISSING)
    function onReport(bytes calldata, bytes calldata) external {
        counter += 1;
    }
}
