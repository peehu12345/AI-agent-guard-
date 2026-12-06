from app.policies.engine import PolicyEngine


def _base_context(**overrides):
    ctx = {
        "customer_id": "CUS-1001",
        "transaction_id": "TXN-10001",
        "amount": 5000.0,
        "retry_count": 0,
        "recovery_probability": 0.8,
        "intervention_cost": 100.0,
        "customer_opt_out": False,
        "last_contact_hours_ago": 48.0,
        "conflict_detected": False,
        "conflict_unresolved": False,
    }
    ctx.update(overrides)
    return ctx


def _base_ai(**overrides):
    rec = {
        "recommended_action": "RETRY_PAYMENT",
        "confidence": 0.85,
        "reason": "Good candidate",
        "risk_level": "LOW",
    }
    rec.update(overrides)
    return rec


def test_allow_when_all_checks_pass():
    engine = PolicyEngine()
    res = engine.evaluate(_base_context(), _base_ai(), [])
    assert res.decision == "ALLOW"
    assert res.triggered_policies == []
    assert res.overrides_ai is False


def test_hard_rule_customer_opt_out():
    engine = PolicyEngine()
    res = engine.evaluate(_base_context(customer_opt_out=True), _base_ai(), [])
    assert res.decision == "STOP"
    assert "CUSTOMER_OPT_OUT" in res.triggered_policies
    assert res.overrides_ai is True


def test_hard_rule_max_retry_limit():
    engine = PolicyEngine()
    res = engine.evaluate(_base_context(retry_count=2), _base_ai(recommended_action="RETRY_PAYMENT"), [])
    assert res.decision == "STOP"
    assert "MAX_RETRY_LIMIT" in res.triggered_policies

    # Custom threshold allows retry_count=2 when limit is 3
    policies = [{"name": "MAX_RETRY_LIMIT", "parameter_value": "3", "is_active": True}]
    res_allowed = engine.evaluate(_base_context(retry_count=2), _base_ai(recommended_action="RETRY_PAYMENT"), policies)
    assert res_allowed.decision == "ALLOW"


def test_hard_rule_unsafe_action():
    engine = PolicyEngine()
    res = engine.evaluate(_base_context(), _base_ai(recommended_action="BYPASS"), [])
    assert res.decision == "STOP"
    assert "UNSAFE_ACTION_BLOCK" in res.triggered_policies
    assert res.risk_level == "CRITICAL"


def test_hard_rule_contact_frequency():
    engine = PolicyEngine()
    res = engine.evaluate(
        _base_context(last_contact_hours_ago=6),
        _base_ai(recommended_action="SEND_REMINDER"),
        [],
    )
    assert res.decision == "STOP"
    assert "CONTACT_FREQUENCY_LIMIT" in res.triggered_policies


def test_hard_rule_cost_benefit_analysis():
    engine = PolicyEngine()
    # amount=1000, prob=0.1 => expected_recovery=100; total_cost = 100 + 100 = 200 > 100
    res = engine.evaluate(
        _base_context(amount=1000.0, recovery_probability=0.1, intervention_cost=100.0),
        _base_ai(recommended_action="OFFER_INCENTIVE"),
        [],
    )
    assert res.decision == "STOP"
    assert "COST_BENEFIT_ANALYSIS" in res.triggered_policies


def test_soft_rules_trigger_review_and_respect_toggle():
    engine = PolicyEngine()
    res = engine.evaluate(
        _base_context(amount=75000.0),
        _base_ai(confidence=0.35),
        [],
    )
    assert res.decision == "REVIEW"
    assert set(res.triggered_policies) == {"HIGH_VALUE_TRANSACTION", "LOW_AI_CONFIDENCE"}
    assert res.risk_level == "HIGH"

    # Disabling both soft rules allows execution
    disabled = [
        {"name": "HIGH_VALUE_TRANSACTION", "parameter_value": "50000", "is_active": False},
        {"name": "LOW_AI_CONFIDENCE", "parameter_value": "0.5", "is_active": False},
    ]
    res_disabled = engine.evaluate(_base_context(amount=75000.0), _base_ai(confidence=0.35), disabled)
    assert res_disabled.decision == "ALLOW"
