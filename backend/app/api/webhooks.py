"""Live Payment Webhook Ingestion API — persists real incoming payment failures through the full AgentGuard pipeline."""
import random
import uuid
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    Customer, Transaction, Agent, AgentRecommendation,
    Conflict, Policy, Decision, HumanReview, AuditLog, User,
)
from app.agents import ALL_AGENTS
from app.conflicts.detector import detect_conflicts
from app.conflicts.resolver import resolve_conflict
from app.supervisor.supervisor import analyze as supervisor_analyze
from app.policies.engine import PolicyEngine
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/webhooks", tags=["Webhooks"])


class WebhookPaymentEvent(BaseModel):
    customer_email: str = Field(..., min_length=3, max_length=150)
    customer_name: str = Field("Live Customer", min_length=2, max_length=120)
    amount: float = Field(..., gt=0)
    currency: str = Field("INR", max_length=10)
    payment_method: str = Field("UPI / Card", max_length=60)
    failure_reason: str = Field("insufficient_funds", max_length=120)
    retry_count: int = Field(0, ge=0, le=10)
    recovery_probability: float = Field(0.75, ge=0.0, le=1.0)
    intervention_cost: float = Field(250.0, ge=0.0)
    previous_successful_payments: int = Field(3, ge=0, le=200)
    last_contact_hours_ago: float = Field(48.0, ge=0.0)
    customer_opt_out: bool = False
    risk_level: str = "MEDIUM"
    use_llm: bool = False


@router.post("/payment-failed")
async def ingest_payment_failure(
    body: WebhookPaymentEvent,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Ingest a live failed-payment webhook event and persist all governance records."""
    norm_email = body.customer_email.strip().lower()
    existing_cust = (
        await db.execute(select(Customer).where(Customer.email == norm_email))
    ).scalar_one_or_none()

    if existing_cust:
        customer = existing_cust
        customer.opt_out = body.customer_opt_out
        customer.previous_successful_payments = body.previous_successful_payments
    else:
        cid = f"CUS-LIVE-{uuid.uuid4().hex[:6].upper()}"
        last_contact = (
            datetime.utcnow() - timedelta(hours=body.last_contact_hours_ago)
            if body.last_contact_hours_ago < 8760
            else None
        )
        customer = Customer(
            id=str(uuid.uuid4()),
            customer_id=cid,
            name=body.customer_name.strip(),
            email=norm_email,
            customer_value=Decimal(str(round(body.amount * 5, 2))),
            opt_out=body.customer_opt_out,
            previous_successful_payments=body.previous_successful_payments,
            last_contact_at=last_contact,
        )
        db.add(customer)

    tid = f"TXN-LIVE-{uuid.uuid4().hex[:6].upper()}"
    txn = Transaction(
        id=str(uuid.uuid4()),
        transaction_id=tid,
        customer_id=customer.customer_id,
        amount=Decimal(str(round(body.amount, 2))),
        currency=body.currency.upper(),
        status="FAILED",
        retry_count=body.retry_count,
        recovery_probability=body.recovery_probability,
        intervention_cost=Decimal(str(round(body.intervention_cost, 2))),
        risk_level=body.risk_level.upper(),
    )
    db.add(txn)
    await db.flush()

    policies_orm = (await db.execute(select(Policy))).scalars().all()
    db_policies = [
        {"name": p.name, "parameter_value": p.parameter_value, "is_active": p.is_active}
        for p in policies_orm
    ]

    agents_orm = (await db.execute(select(Agent))).scalars().all()
    if agents_orm:
        active_ids = {a.agent_id for a in agents_orm if a.is_active}
        active_agents = [a for a in ALL_AGENTS if a.agent_id in active_ids]
    else:
        active_agents = list(ALL_AGENTS)

    context = {
        "transaction_id": tid,
        "customer_id": customer.customer_id,
        "amount": float(body.amount),
        "status": "FAILED",
        "retry_count": body.retry_count,
        "recovery_probability": body.recovery_probability,
        "intervention_cost": float(body.intervention_cost),
        "risk_level": body.risk_level.upper(),
        "customer_opt_out": body.customer_opt_out,
        "previous_successful_payments": body.previous_successful_payments,
        "last_contact_hours_ago": body.last_contact_hours_ago,
        "conflict_detected": False,
        "conflict_unresolved": False,
    }

    proposals = []
    for agent in active_agents:
        if agent.can_handle(context):
            rec = agent.generate_recommendation(context)
            proposals.append(rec)
            db.add(AgentRecommendation(
                id=str(uuid.uuid4()),
                agent_id=rec["agent_id"],
                transaction_id=tid,
                customer_id=customer.customer_id,
                proposed_action=rec["proposed_action"],
                confidence=rec["confidence"],
                reasoning=rec["reasoning"],
                estimated_recovery=Decimal(str(rec["estimated_recovery"])),
                estimated_cost=Decimal(str(rec["estimated_cost"])),
            ))

    conflicts = detect_conflicts(proposals)
    resolution = resolve_conflict(conflicts[0]) if conflicts else None
    conflict_id: Optional[str] = None
    if conflicts and resolution:
        conflict_id = str(uuid.uuid4())
        db.add(Conflict(
            id=conflict_id,
            customer_id=customer.customer_id,
            transaction_id=tid,
            conflicting_agent_ids=conflicts[0]["conflicting_agent_ids"],
            conflicting_actions=conflicts[0]["conflicting_actions"],
            conflict_type=conflicts[0]["conflict_type"],
            resolution=resolution["resolution"],
            winning_agent_id=resolution["winning_agent_id"],
            winning_action=resolution["winning_action"],
            blocked_actions=resolution["blocked_actions"],
            resolution_reason=resolution["resolution_reason"],
        ))
        context["conflict_detected"] = True
        context["conflict_unresolved"] = False

    ai_result, used_llm = await supervisor_analyze(context, use_llm=body.use_llm)
    ai_rec = {
        "recommended_action": ai_result.recommended_action,
        "confidence": ai_result.confidence,
        "reason": ai_result.reason,
        "risk_level": ai_result.risk_level,
    }

    policy_result = PolicyEngine().evaluate(context, ai_rec, db_policies)
    recovered = 0.0
    if policy_result.decision == "STOP":
        final_action = "STOP"
        execution_status = "BLOCKED"
        execution_result = "SKIPPED"
        txn.status = "STOPPED"
    elif policy_result.decision == "REVIEW":
        final_action = ai_result.recommended_action
        execution_status = "AWAITING_REVIEW"
        execution_result = None
        txn.status = "PENDING"
    else:
        final_action = ai_result.recommended_action
        execution_status = "EXECUTED"
        if random.random() < body.recovery_probability and final_action != "STOP":
            recovered = round(body.amount * 0.9, 2)
            execution_result = "SUCCESS"
            txn.status = "RECOVERED"
        else:
            execution_result = "FAILURE"

    decision_id = str(uuid.uuid4())
    db.add(Decision(
        id=decision_id,
        customer_id=customer.customer_id,
        transaction_id=tid,
        conflict_id=conflict_id,
        ai_recommended_action=ai_result.recommended_action,
        ai_confidence=ai_result.confidence,
        ai_risk_level=ai_result.risk_level,
        ai_reasoning=ai_result.reason,
        triggered_policies=policy_result.triggered_policies,
        policy_decision=policy_result.decision,
        final_action=final_action,
        human_review_required=(policy_result.decision == "REVIEW"),
        execution_status=execution_status,
        execution_result=execution_result,
        recovered_amount=Decimal(str(recovered)),
        reason=policy_result.reason,
    ))

    if policy_result.decision == "REVIEW":
        db.add(HumanReview(
            id=str(uuid.uuid4()),
            decision_id=decision_id,
            customer_id=customer.customer_id,
            transaction_id=tid,
            review_reason=policy_result.reason,
            status="PENDING",
        ))

    agent_ids_for_log = (
        [resolution["winning_agent_id"]]
        if resolution
        else ([proposals[0]["agent_id"]] if proposals else ["SupervisorDirect"])
    )
    db.add(AuditLog(
        id=str(uuid.uuid4()),
        event_type="WEBHOOK_INGEST",
        transaction_id=tid,
        customer_id=customer.customer_id,
        agent_ids=agent_ids_for_log,
        conflict_detected=bool(conflicts),
        ai_recommendation=ai_result.recommended_action,
        ai_confidence=ai_result.confidence,
        policy_decision=policy_result.decision,
        triggered_policies=policy_result.triggered_policies,
        final_action=final_action,
        execution_result=execution_result,
        recovered_amount=Decimal(str(recovered)),
        amount=Decimal(str(round(body.amount, 2))),
        risk_level=body.risk_level.upper(),
        reason=f"[{body.payment_method} | {body.failure_reason}] {policy_result.reason}",
        extra_metadata={
            "payment_method": body.payment_method,
            "failure_reason": body.failure_reason,
            "ingested_by": current_user.username,
        },
    ))

    await db.commit()

    return {
        "transaction_id": tid,
        "customer_id": customer.customer_id,
        "transaction_status": txn.status,
        "proposals": proposals,
        "conflict_detected": bool(conflicts),
        "conflict": conflicts[0]["conflict_types_all"] if conflicts else [],
        "resolution": resolution,
        "supervisor": {
            "used_llm": used_llm,
            "recommended_action": ai_result.recommended_action,
            "confidence": ai_result.confidence,
            "risk_level": ai_result.risk_level,
            "reason": ai_result.reason,
        },
        "policy": {
            "decision": policy_result.decision,
            "final_action": final_action,
            "triggered_policies": policy_result.triggered_policies,
            "risk_level": policy_result.risk_level,
            "overrides_ai": policy_result.overrides_ai,
            "reason": policy_result.reason,
        },
        "recovered_amount": recovered,
    }
