"""Human Reviews API — list and process reviews."""
import uuid
from datetime import datetime
from decimal import Decimal
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import HumanReview, Decision, Transaction, AuditLog, SimulationRun, User
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/reviews", tags=["Reviews"])

VALID_REVIEW_ACTIONS = {"APPROVE", "REJECT", "MODIFY"}


class ReviewAction(BaseModel):
    action: str  # APPROVE, REJECT, MODIFY
    notes: Optional[str] = None
    modified_action: Optional[str] = None


@router.get("")
async def list_reviews(db: AsyncSession = Depends(get_db)):
    """List all human reviews."""
    result = await db.execute(select(HumanReview).order_by(HumanReview.created_at.desc()))
    reviews = result.scalars().all()

    return [
        {
            "id": r.id,
            "decision_id": r.decision_id,
            "customer_id": r.customer_id,
            "transaction_id": r.transaction_id,
            "review_reason": r.review_reason,
            "status": r.status,
            "reviewer_action": r.reviewer_action,
            "reviewer_notes": r.reviewer_notes,
            "modified_action": r.modified_action,
            "reviewed_by": r.reviewed_by,
            "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in reviews
    ]


@router.post("/{review_id}/action")
async def process_review(
    review_id: str,
    body: ReviewAction,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Process a human review (approve/reject/modify) and sync Decision, Transaction, SimulationRun, and AuditLog."""
    action = body.action.upper()
    if action not in VALID_REVIEW_ACTIONS:
        raise HTTPException(status_code=422, detail=f"Invalid action '{body.action}'. Must be one of {sorted(VALID_REVIEW_ACTIONS)}")

    if action == "MODIFY" and not body.modified_action:
        raise HTTPException(status_code=422, detail="modified_action is required when action is MODIFY")

    review = await db.get(HumanReview, review_id)
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    review.status = "MODIFIED" if action == "MODIFY" else f"{action}D"
    review.reviewer_action = action
    review.reviewer_notes = body.notes
    review.modified_action = body.modified_action
    review.reviewed_by = current_user.username
    review.reviewed_at = datetime.utcnow()

    # Update the parent decision and linked transaction
    decision = await db.get(Decision, review.decision_id)
    txn_result = await db.execute(
        select(Transaction).where(Transaction.transaction_id == review.transaction_id)
    )
    txn = txn_result.scalar_one_or_none()

    recovered = Decimal("0")
    final_action = decision.final_action if decision else (body.modified_action or "STOP")
    execution_result = "SKIPPED"
    previous_recovered = Decimal(str(decision.recovered_amount or 0)) if decision else Decimal("0")

    if decision:
        if action == "REJECT" or (action == "MODIFY" and body.modified_action == "STOP"):
            decision.execution_status = "BLOCKED"
            decision.execution_result = "SKIPPED"
            decision.final_action = "STOP"
            decision.recovered_amount = Decimal("0")
            final_action = "STOP"
            execution_result = "SKIPPED"
            if txn:
                txn.status = "STOPPED"
        else:
            if action == "MODIFY" and body.modified_action:
                decision.final_action = body.modified_action
            final_action = decision.final_action
            decision.execution_status = "EXECUTED"
            decision.execution_result = "SUCCESS"
            execution_result = "SUCCESS"
            if txn:
                recovered = Decimal(str(round(float(txn.amount), 2)))
                decision.recovered_amount = recovered
                txn.status = "RECOVERED"

        if decision.simulation_run_id:
            sim_run = await db.get(SimulationRun, decision.simulation_run_id)
            if sim_run:
                delta = recovered - previous_recovered
                sim_run.gross_recovered = Decimal(str(round(max(0.0, float(sim_run.gross_recovered or 0) + float(delta)), 2)))
                sim_run.net_recovered = Decimal(str(round(float(sim_run.gross_recovered) - float(sim_run.recovery_cost or 0), 2)))

    # Append compliance audit entry for human intervention
    note_suffix = f" | Notes: {body.notes}" if body.notes else ""
    db.add(AuditLog(
        id=str(uuid.uuid4()),
        event_type="HUMAN_REVIEW",
        transaction_id=review.transaction_id,
        customer_id=review.customer_id,
        agent_ids=[f"Reviewer:{current_user.username}"],
        conflict_detected=False,
        ai_recommendation=decision.ai_recommended_action if decision else None,
        ai_confidence=decision.ai_confidence if decision else None,
        policy_decision="ALLOW" if execution_result == "SUCCESS" else "STOP",
        triggered_policies=decision.triggered_policies if decision else [],
        final_action=final_action,
        execution_result=execution_result,
        recovered_amount=recovered,
        amount=txn.amount if txn else None,
        risk_level=decision.ai_risk_level if decision else "MEDIUM",
        reason=f"Reviewer ({current_user.username}) {action.lower()}d action -> {final_action}{note_suffix}",
        simulation_run_id=decision.simulation_run_id if decision else None,
    ))

    await db.commit()

    return {
        "message": f"Review {action}d successfully",
        "review_id": review_id,
        "status": review.status,
        "reviewed_by": review.reviewed_by,
        "final_action": final_action,
        "recovered_amount": float(recovered),
    }
