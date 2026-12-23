// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IReceiver {
    function onReport(bytes calldata metadata, bytes calldata report) external;
}

// Clean CRE-ready receiver enforcing forwarder + workflowId + workflowOwner checks.
contract CreReadyReceiver is IReceiver {
    address public immutable i_forwarder;
    bytes32 public immutable expectedWorkflowId;
    address public immutable expectedWorkflowOwner;
    uint256 public counter;

    error UnauthorizedForwarder();
    error UnauthorizedWorkflow();

    constructor(address forwarder_, bytes32 workflowId_, address workflowOwner_) {
        i_forwarder = forwarder_;
        expectedWorkflowId = workflowId_;
        expectedWorkflowOwner = workflowOwner_;
    }

    function onReport(bytes calldata metadata, bytes calldata) external override {
        if (msg.sender != i_forwarder) revert UnauthorizedForwarder();
        (bytes32 workflowId, address workflowOwner) = abi.decode(metadata, (bytes32, address));
        if (workflowId != expectedWorkflowId || workflowOwner != expectedWorkflowOwner) {
            revert UnauthorizedWorkflow();
        }
        counter += 1;
    }
}
