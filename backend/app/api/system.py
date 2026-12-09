"""System health, environment capabilities, and database telemetry API."""
from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import Customer, Transaction, Decision, Conflict, HumanReview, Agent, Policy, User, SimulationRun
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/system", tags=["System"])


@router.get("/status")
async def system_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return real-time workspace, DB, and AI integration diagnostics."""
    customers = (await db.execute(select(func.count(Customer.id)))).scalar() or 0
    transactions = (await db.execute(select(func.count(Transaction.id)))).scalar() or 0
    decisions = (await db.execute(select(func.count(Decision.id)))).scalar() or 0
    conflicts = (await db.execute(select(func.count(Conflict.id)))).scalar() or 0
    reviews_pending = (
        await db.execute(select(func.count(HumanReview.id)).where(HumanReview.status == "PENDING"))
    ).scalar() or 0
    total_agents = (await db.execute(select(func.count(Agent.id)))).scalar() or 0
    active_agents = (
        await db.execute(select(func.count(Agent.id)).where(Agent.is_active == True))  # noqa: E712
    ).scalar() or 0
    total_policies = (await db.execute(select(func.count(Policy.id)))).scalar() or 0
    active_policies = (
        await db.execute(select(func.count(Policy.id)).where(Policy.is_active == True))  # noqa: E712
    ).scalar() or 0
    team_members = (await db.execute(select(func.count(User.id)))).scalar() or 0
    sim_runs = (await db.execute(select(func.count(SimulationRun.id)))).scalar() or 0

    return {
        "version": "1.2.0",
        "database_engine": "SQLite (WAL Mode)",
        "gemini_configured": bool(settings.gemini_api_key and settings.gemini_api_key != "mock-only"),
        "counts": {
            "customers": customers,
            "transactions": transactions,
            "decisions": decisions,
            "conflicts": conflicts,
            "reviews_pending": reviews_pending,
            "active_agents": active_agents,
            "total_agents": total_agents,
            "active_policies": active_policies,
            "total_policies": total_policies,
            "team_members": team_members,
            "simulation_runs": sim_runs,
        },
    }
