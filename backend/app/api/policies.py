"""Policies API — list, toggle, and update policy parameters."""
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import Policy, User
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/policies", tags=["Policies"])


class PolicyUpdate(BaseModel):
    parameter_value: str


def _validate_policy_value(policy_name: str, raw_value: str) -> str:
    value = raw_value.strip()
    if not value:
        raise HTTPException(status_code=422, detail="parameter_value cannot be empty")

    if policy_name in {"CUSTOMER_OPT_OUT", "AGENT_CONFLICT_ESCALATION"}:
        normalized = value.lower()
        if normalized not in {"true", "false"}:
            raise HTTPException(status_code=422, detail=f"{policy_name} requires 'true' or 'false'")
        return normalized

    if policy_name == "UNSAFE_ACTION_BLOCK":
        tokens = [t.strip().upper() for t in value.split(",") if t.strip()]
        if not tokens:
            raise HTTPException(status_code=422, detail="Provide at least one comma-separated action")
        return ",".join(tokens)

    try:
        num = float(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"{policy_name} requires a numeric value") from exc

    if policy_name == "LOW_AI_CONFIDENCE" and not (0.0 <= num <= 1.0):
        raise HTTPException(status_code=422, detail="LOW_AI_CONFIDENCE must be between 0.0 and 1.0")
    if policy_name == "MAX_RETRY_LIMIT" and (num < 0 or not num.is_integer()):
        raise HTTPException(status_code=422, detail="MAX_RETRY_LIMIT must be a non-negative integer")
    if num < 0:
        raise HTTPException(status_code=422, detail=f"{policy_name} must be non-negative")

    return str(int(num)) if policy_name == "MAX_RETRY_LIMIT" else value


@router.get("")
async def list_policies(db: AsyncSession = Depends(get_db)):
    """List all policies."""
    result = await db.execute(select(Policy).order_by(Policy.rule_type, Policy.name))
    policies = result.scalars().all()

    return [
        {
            "id": p.id,
            "name": p.name,
            "description": p.description,
            "rule_type": p.rule_type,
            "parameter_key": p.parameter_key,
            "parameter_value": p.parameter_value,
            "action_on_trigger": p.action_on_trigger,
            "is_active": p.is_active,
        }
        for p in policies
    ]


@router.patch("/{policy_id}")
async def update_policy(
    policy_id: str,
    body: PolicyUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update a policy's parameter_value."""
    policy = await db.get(Policy, policy_id)
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found")

    policy.parameter_value = _validate_policy_value(policy.name, body.parameter_value)
    policy.updated_at = datetime.utcnow()
    await db.commit()

    return {
        "id": policy.id,
        "name": policy.name,
        "parameter_key": policy.parameter_key,
        "parameter_value": policy.parameter_value,
        "is_active": policy.is_active,
    }


@router.patch("/{policy_id}/toggle")
async def toggle_policy(
    policy_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Toggle a policy's active status."""
    policy = await db.get(Policy, policy_id)
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found")

    policy.is_active = not policy.is_active
    policy.updated_at = datetime.utcnow()
    await db.commit()

    return {"id": policy.id, "name": policy.name, "is_active": policy.is_active}
