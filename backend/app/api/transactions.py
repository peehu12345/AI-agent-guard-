"""Transactions API — list simulated transactions with optional filters."""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import Transaction

router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


@router.get("")
async def list_transactions(
    status: Optional[str] = Query(None),
    risk_level: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
):
    """List failed/processed transactions ordered by newest first."""
    query = select(Transaction).order_by(Transaction.created_at.desc())

    if status:
        query = query.where(Transaction.status == status.upper())
    if risk_level:
        query = query.where(Transaction.risk_level == risk_level.upper())

    query = query.limit(limit).offset(offset)
    result = await db.execute(query)
    txns = result.scalars().all()

    return [
        {
            "id": t.id,
            "transaction_id": t.transaction_id,
            "customer_id": t.customer_id,
            "amount": float(t.amount),
            "currency": t.currency,
            "status": t.status,
            "retry_count": t.retry_count,
            "recovery_probability": t.recovery_probability,
            "intervention_cost": float(t.intervention_cost),
            "risk_level": t.risk_level,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        }
        for t in txns
    ]
