from app.conflicts.detector import detect_conflicts
from app.conflicts.resolver import resolve_conflict


def test_no_conflict_for_single_recommendation():
    recs = [
        {
            "agent_id": "PaymentRecoveryAgent",
            "customer_id": "CUS-1000",
            "transaction_id": "TXN-10000",
            "proposed_action": "RETRY_PAYMENT",
        }
    ]
    assert detect_conflicts(recs) == []


def test_detect_and_resolve_competing_financial_and_duplicate():
    recs = [
        {
            "agent_id": "CheckoutRecoveryAgent",
            "customer_id": "CUS-1001",
            "transaction_id": "TXN-10001",
            "proposed_action": "OFFER_INCENTIVE",
        },
        {
            "agent_id": "SubscriptionRecoveryAgent",
            "customer_id": "CUS-1001",
            "transaction_id": "TXN-10001",
            "proposed_action": "RETRY_PAYMENT",
        },
    ]
    conflicts = detect_conflicts(recs)
    assert len(conflicts) == 1
    assert "COMPETING_FINANCIAL" in conflicts[0]["conflict_types_all"]

    resolved = resolve_conflict(conflicts[0])
    assert resolved["winning_agent_id"] == "SubscriptionRecoveryAgent"
    assert resolved["winning_action"] == "RETRY_PAYMENT"
    assert len(resolved["blocked_actions"]) == 1
    assert resolved["blocked_actions"][0]["agent_id"] == "CheckoutRecoveryAgent"


def test_detect_duplicate_communication_and_priority_clash():
    recs = [
        {
            "agent_id": "ReceivablesAgent",
            "customer_id": "CUS-1002",
            "transaction_id": "TXN-10002",
            "proposed_action": "ESCALATE_HUMAN",
        },
        {
            "agent_id": "PaymentRecoveryAgent",
            "customer_id": "CUS-1002",
            "transaction_id": "TXN-10002",
            "proposed_action": "SEND_MESSAGE",
        },
        {
            "agent_id": "CheckoutRecoveryAgent",
            "customer_id": "CUS-1002",
            "transaction_id": "TXN-10002",
            "proposed_action": "SEND_REMINDER",
        },
    ]
    conflicts = detect_conflicts(recs)
    assert len(conflicts) == 1
    types = set(conflicts[0]["conflict_types_all"])
    assert "DUPLICATE_COMMUNICATION" in types
    assert "PRIORITY_CLASH" in types

    resolved = resolve_conflict(conflicts[0])
    # PaymentRecoveryAgent has priority 2 (< 3 and < 4)
    assert resolved["winning_agent_id"] == "PaymentRecoveryAgent"
    assert resolved["winning_action"] == "SEND_MESSAGE"
    assert len(resolved["blocked_actions"]) == 2
