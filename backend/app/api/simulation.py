"""Simulation API — trigger and monitor simulations."""
from typing import Optional
from fastapi import APIRouter, Depends, BackgroundTasks, Body
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import SimulationRun
from app.simulation.engine import SimulationEngine
from app.config import settings

router = APIRouter(prefix="/api/simulation", tags=["Simulation"])

# Track the currently running simulation
_running_simulation_id = None


class SimulationRequest(BaseModel):
    use_llm: bool = False
    seed: Optional[int] = None
    num_customers: int = Field(20, ge=1, le=200)
    num_transactions: int = Field(40, ge=1, le=500)


@router.post("/run")
async def run_simulation(
    background_tasks: BackgroundTasks,
    body: Optional[SimulationRequest] = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Start a new simulation run in the background."""
    global _running_simulation_id

    req = body or SimulationRequest()
    if req.seed is None:
        run_count = (await db.execute(select(func.count(SimulationRun.id)))).scalar() or 0
        seed = settings.simulation_seed + run_count
    else:
        seed = req.seed

    engine = SimulationEngine(
        seed=seed,
        num_customers=req.num_customers,
        num_transactions=req.num_transactions,
        use_llm=req.use_llm,
    )

    async def _run():
        global _running_simulation_id
        try:
            run_id = await engine.run()
            _running_simulation_id = run_id
        except Exception:
            _running_simulation_id = None
            raise

    background_tasks.add_task(_run)
    return {
        "message": "Simulation started",
        "status": "RUNNING",
        "use_llm": req.use_llm,
        "llm_configured": bool(settings.gemini_api_key),
        "seed": seed,
    }


@router.get("/status")
async def simulation_status(db: AsyncSession = Depends(get_db)):
    """Get the latest simulation run status."""
    result = await db.execute(
        select(SimulationRun).order_by(SimulationRun.started_at.desc()).limit(1)
    )
    sim = result.scalar_one_or_none()
    if not sim:
        return {"status": "NO_RUNS", "message": "No simulation has been run yet"}

    return {
        "id": sim.id,
        "status": sim.status,
        "total_events": sim.total_events,
        "processed_events": sim.processed_events,
        "conflicts_detected": sim.conflicts_detected,
        "conflicts_resolved": sim.conflicts_resolved,
        "actions_allowed": sim.actions_allowed,
        "actions_reviewed": sim.actions_reviewed,
        "actions_stopped": sim.actions_stopped,
        "revenue_at_risk": float(sim.revenue_at_risk),
        "gross_recovered": float(sim.gross_recovered),
        "recovery_cost": float(sim.recovery_cost),
        "net_recovered": float(sim.net_recovered),
        "unsafe_actions_blocked": sim.unsafe_actions_blocked,
        "human_escalations": sim.human_escalations,
        "started_at": sim.started_at.isoformat() if sim.started_at else None,
        "completed_at": sim.completed_at.isoformat() if sim.completed_at else None,
    }
