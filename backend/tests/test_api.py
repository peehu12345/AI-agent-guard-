import random
import uuid
from decimal import Decimal
import pytest
from sqlalchemy import select

from app.models import Customer, Transaction, Policy, Decision, HumanReview, AuditLog, SimulationRun, Agent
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
async def test_ensure_seeded_is_idempotent(db_session):
    from sqlalchemy.ext.asyncio import async_sessionmaker
    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def _factory():
        yield db_session

    first = await ensure_seeded(session_factory=_factory, run_initial_sim=False)
    assert first is True
    agents_1 = (await db_session.execute(select(Agent))).scalars().all()
    policies_1 = (await db_session.execute(select(Policy))).scalars().all()
    assert len(agents_1) == 4
    assert len(policies_1) == 8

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
async def test_policy_toggle_and_parameter_update(client, db_session):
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

    # Valid update
    res = await client.patch(f"/api/policies/{pid}", json={"parameter_value": "75000"})
    assert res.status_code == 200
    assert res.json()["parameter_value"] == "75000"

    # Invalid update (non-numeric)
    bad = await client.patch(f"/api/policies/{pid}", json={"parameter_value": "abc"})
    assert bad.status_code == 422

    # Toggle active status
    toggled = await client.patch(f"/api/policies/{pid}/toggle")
    assert toggled.status_code == 200
    assert toggled.json()["is_active"] is False


@pytest.mark.asyncio
async def test_human_review_syncs_decision_transaction_and_audit(client, db_session):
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
    db_session.add_all([c, t, d, r])
    await db_session.commit()

    res = await client.post(
        f"/api/reviews/{rid}/action",
        json={"action": "APPROVE", "notes": "Verified with customer"},
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["status"] == "APPROVED"
    assert payload["recovered_amount"] == 65000.0

    await db_session.refresh(d)
    await db_session.refresh(t)
    assert d.execution_status == "EXECUTED"
    assert float(d.recovered_amount) == 65000.0
    assert t.status == "RECOVERED"

    logs = (await db_session.execute(select(AuditLog).where(AuditLog.event_type == "HUMAN_REVIEW"))).scalars().all()
    assert len(logs) == 1
    assert logs[0].transaction_id == "TXN-30001"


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
