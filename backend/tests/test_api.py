import random
import uuid
from contextlib import asynccontextmanager
from decimal import Decimal
import pytest
from sqlalchemy import select

from app.models import Customer, Transaction, Policy, Decision, HumanReview, AuditLog, SimulationRun, Agent, User
from app.bootstrap import ensure_seeded
from app.simulation.data_generator import generate_customers, generate_transactions


@pytest.mark.asyncio
async def test_health_endpoint(client):
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy"}

    info = await client.get("/api/info")
    assert info.status_code == 200
    assert info.json()["name"] == "AgentGuard"


@pytest.mark.asyncio
async def test_auth_register_login_and_me(client):
    reg = await client.post(
        "/api/auth/register",
        json={
            "username": "op1@agentguard.ai",
            "full_name": "Operator One",
            "organization": "FinServe India",
            "job_title": "Risk Lead",
            "password": "pass1234",
        },
    )
    assert reg.status_code == 201
    assert reg.json()["message"] == "Account created successfully"
    token = reg.json()["access_token"]
    assert reg.json()["user"]["username"] == "op1@agentguard.ai"
    assert reg.json()["user"]["organization"] == "FinServe India"

    headers = {"Authorization": f"Bearer {token}"}
    me = await client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["full_name"] == "Operator One"

    upd = await client.patch(
        "/api/auth/profile",
        json={"full_name": "Operator Prime", "organization": "FinServe Global", "job_title": "VP Risk"},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["organization"] == "FinServe Global"

    pw = await client.post(
        "/api/auth/change-password",
        json={"current_password": "pass1234", "new_password": "newpass5678"},
        headers=headers,
    )
    assert pw.status_code == 200

    relogin = await client.post(
        "/api/auth/login",
        json={"username": "op1@agentguard.ai", "password": "newpass5678"},
    )
    assert relogin.status_code == 200

    team = await client.get("/api/auth/team", headers=headers)
    assert team.status_code == 200
    assert len(team.json()) >= 1

    bad = await client.post(
        "/api/auth/login",
        json={"username": "op1@agentguard.ai", "password": "wrongpassword"},
    )
    assert bad.status_code == 401


@pytest.mark.asyncio
async def test_webhook_ingest_and_system_status(client, db_session, auth_headers):
    @asynccontextmanager
    async def _factory():
        yield db_session

    await ensure_seeded(session_factory=_factory, run_initial_sim=False)

    res = await client.post(
        "/api/webhooks/payment-failed",
        json={
            "customer_email": "rohan@acme.in",
            "customer_name": "Rohan Kapoor",
            "amount": 75000,
            "currency": "INR",
            "payment_method": "UPI Autopay",
            "failure_reason": "bank_timeout",
            "retry_count": 0,
            "recovery_probability": 0.8,
            "intervention_cost": 300,
            "previous_successful_payments": 4,
            "last_contact_hours_ago": 72,
            "customer_opt_out": False,
            "risk_level": "HIGH",
            "use_llm": False,
        },
        headers=auth_headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["transaction_id"].startswith("TXN-LIVE-")
    assert data["policy"]["decision"] == "REVIEW"
    assert "HIGH_VALUE_TRANSACTION" in data["policy"]["triggered_policies"]

    sys_res = await client.get("/api/system/status", headers=auth_headers)
    assert sys_res.status_code == 200
    counts = sys_res.json()["counts"]
    assert counts["transactions"] == 1
    assert counts["decisions"] == 1
    assert counts["reviews_pending"] == 1


@pytest.mark.asyncio
async def test_ensure_seeded_is_idempotent(db_session):
    @asynccontextmanager
    async def _factory():
        yield db_session

    first = await ensure_seeded(session_factory=_factory, run_initial_sim=False)
    assert first is True
    agents_1 = (await db_session.execute(select(Agent))).scalars().all()
    policies_1 = (await db_session.execute(select(Policy))).scalars().all()
    users_1 = (await db_session.execute(select(User))).scalars().all()
    assert len(agents_1) == 4
    assert len(policies_1) == 8
    assert len(users_1) == 1
    assert users_1[0].username == "admin@agentguard.ai"

    second = await ensure_seeded(session_factory=_factory, run_initial_sim=False)
    assert second is False
    agents_2 = (await db_session.execute(select(Agent))).scalars().all()
    assert len(agents_2) == 4


@pytest.mark.asyncio
async def test_transactions_endpoint_and_filters(client, db_session):
    c = Customer(
        id=str(uuid.uuid4()),
        customer_id="CUS-2001",
        name="Aarav Sharma",
        email="aarav@example.com",
        customer_value=Decimal("50000"),
    )
    t1 = Transaction(
        id=str(uuid.uuid4()),
        transaction_id="TXN-20001",
        customer_id="CUS-2001",
        amount=Decimal("12000"),
        status="FAILED",
        risk_level="HIGH",
    )
    t2 = Transaction(
        id=str(uuid.uuid4()),
        transaction_id="TXN-20002",
        customer_id="CUS-2001",
        amount=Decimal("3000"),
        status="RECOVERED",
        risk_level="LOW",
    )
    db_session.add_all([c, t1, t2])
    await db_session.commit()

    res_all = await client.get("/api/transactions")
    assert res_all.status_code == 200
    assert len(res_all.json()) == 2

    res_filtered = await client.get("/api/transactions?status=RECOVERED")
    assert res_filtered.status_code == 200
    data = res_filtered.json()
    assert len(data) == 1
    assert data[0]["transaction_id"] == "TXN-20002"


@pytest.mark.asyncio
async def test_policy_toggle_and_parameter_update(client, db_session, auth_headers):
    pid = str(uuid.uuid4())
    policy = Policy(
        id=pid,
        name="HIGH_VALUE_TRANSACTION",
        description="Threshold check",
        rule_type="SOFT",
        parameter_key="threshold",
        parameter_value="50000",
        action_on_trigger="REVIEW",
        is_active=True,
    )
    db_session.add(policy)
    await db_session.commit()

    # Unauthenticated update should be rejected
    unauth = await client.patch(f"/api/policies/{pid}", json={"parameter_value": "75000"})
    assert unauth.status_code == 401

    # Valid authenticated update
    res = await client.patch(f"/api/policies/{pid}", json={"parameter_value": "75000"}, headers=auth_headers)
    assert res.status_code == 200
    assert res.json()["parameter_value"] == "75000"

    # Invalid update (non-numeric)
    bad = await client.patch(f"/api/policies/{pid}", json={"parameter_value": "abc"}, headers=auth_headers)
    assert bad.status_code == 422

    # Toggle active status
    toggled = await client.patch(f"/api/policies/{pid}/toggle", headers=auth_headers)
    assert toggled.status_code == 200
    assert toggled.json()["is_active"] is False


@pytest.mark.asyncio
async def test_agent_toggle_and_sandbox_evaluate(client, db_session, auth_headers):
    agent = Agent(
        id=str(uuid.uuid4()),
        agent_id="SubscriptionRecoveryAgent",
        display_name="Subscription Recovery",
        description="Test agent",
        priority=1,
        is_active=True,
    )
    db_session.add(agent)
    await db_session.commit()

    toggled = await client.patch("/api/agents/SubscriptionRecoveryAgent/toggle", headers=auth_headers)
    assert toggled.status_code == 200
    assert toggled.json()["is_active"] is False

    # Re-enable and run sandbox evaluation with opt-out -> PolicyEngine STOP
    await client.patch("/api/agents/SubscriptionRecoveryAgent/toggle", headers=auth_headers)
    eval_res = await client.post(
        "/api/simulation/evaluate",
        json={
            "amount": 15000,
            "retry_count": 0,
            "recovery_probability": 0.85,
            "intervention_cost": 100,
            "previous_successful_payments": 4,
            "last_contact_hours_ago": 72,
            "customer_opt_out": True,
            "risk_level": "LOW",
            "use_llm": False,
        },
        headers=auth_headers,
    )
    assert eval_res.status_code == 200
    payload = eval_res.json()
    assert payload["policy"]["decision"] == "STOP"
    assert "CUSTOMER_OPT_OUT" in payload["policy"]["triggered_policies"]


@pytest.mark.asyncio
async def test_human_review_syncs_decision_transaction_sim_and_audit(client, db_session, auth_headers):
    sim_id = str(uuid.uuid4())
    sim = SimulationRun(
        id=sim_id,
        status="COMPLETED",
        revenue_at_risk=Decimal("65000"),
        gross_recovered=Decimal("0"),
        recovery_cost=Decimal("200"),
        net_recovered=Decimal("-200"),
    )
    c = Customer(
        id=str(uuid.uuid4()),
        customer_id="CUS-3001",
        name="Priya Patel",
        email="priya@example.com",
        customer_value=Decimal("100000"),
    )
    t = Transaction(
        id=str(uuid.uuid4()),
        transaction_id="TXN-30001",
        customer_id="CUS-3001",
        amount=Decimal("65000"),
        status="PENDING",
        risk_level="HIGH",
    )
    did = str(uuid.uuid4())
    d = Decision(
        id=did,
        customer_id="CUS-3001",
        transaction_id="TXN-30001",
        ai_recommended_action="RETRY_PAYMENT",
        ai_confidence=0.8,
        ai_risk_level="HIGH",
        ai_reasoning="High value retry",
        triggered_policies=["HIGH_VALUE_TRANSACTION"],
        policy_decision="REVIEW",
        final_action="RETRY_PAYMENT",
        human_review_required=True,
        execution_status="AWAITING_REVIEW",
        recovered_amount=Decimal("0"),
        reason="Human review required",
        simulation_run_id=sim_id,
    )
    rid = str(uuid.uuid4())
    r = HumanReview(
        id=rid,
        decision_id=did,
        customer_id="CUS-3001",
        transaction_id="TXN-30001",
        review_reason="High value transaction",
        status="PENDING",
    )
    db_session.add_all([sim, c, t, d, r])
    await db_session.commit()

    res = await client.post(
        f"/api/reviews/{rid}/action",
        json={"action": "APPROVE", "notes": "Verified with customer"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["status"] == "APPROVED"
    assert payload["reviewed_by"] == "tester@agentguard.ai"
    assert payload["recovered_amount"] == 65000.0

    await db_session.refresh(d)
    await db_session.refresh(t)
    await db_session.refresh(sim)
    assert d.execution_status == "EXECUTED"
    assert float(d.recovered_amount) == 65000.0
    assert t.status == "RECOVERED"
    assert float(sim.gross_recovered) == 65000.0

    logs = (await db_session.execute(select(AuditLog).where(AuditLog.event_type == "HUMAN_REVIEW"))).scalars().all()
    assert len(logs) == 1
    assert logs[0].transaction_id == "TXN-30001"

    activity = await client.get("/api/analytics/recent-activity")
    assert activity.status_code == 200
    assert activity.json()[0]["ai_confidence"] == 0.8
    assert activity.json()[0]["triggered_policies"] == ["HIGH_VALUE_TRANSACTION"]


@pytest.mark.asyncio
async def test_analytics_recovery_history_uses_real_runs(client, db_session):
    db_session.add_all([
        SimulationRun(
            id=str(uuid.uuid4()),
            status="COMPLETED",
            revenue_at_risk=Decimal("100000"),
            gross_recovered=Decimal("40000"),
        ),
        SimulationRun(
            id=str(uuid.uuid4()),
            status="COMPLETED",
            revenue_at_risk=Decimal("150000"),
            gross_recovered=Decimal("60000"),
        ),
    ])
    await db_session.commit()

    res = await client.get("/api/analytics/recovery-history")
    assert res.status_code == 200
    series = res.json()
    assert len(series) == 2
    assert series[0] == {"name": "Run 1", "AtRisk": 100000.0, "Recovered": 40000.0}
    assert series[1] == {"name": "Run 2", "AtRisk": 250000.0, "Recovered": 100000.0}


def test_data_generator_offsets_avoid_id_collisions():
    rng = random.Random(42)
    c1 = generate_customers(5, rng, customer_offset=0)
    c2 = generate_customers(5, rng, customer_offset=5)
    assert {c["customer_id"] for c in c1}.isdisjoint({c["customer_id"] for c in c2})

    t1 = generate_transactions(c1, 5, rng, txn_offset=0)
    t2 = generate_transactions(c2, 5, rng, txn_offset=5)
    assert {t["transaction_id"] for t in t1}.isdisjoint({t["transaction_id"] for t in t2})
