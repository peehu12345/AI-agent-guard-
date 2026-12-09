"""Simulation API — trigger, evaluate single transactions, reset demo, and monitor simulations."""
from typing import Optional
from fastapi import APIRouter, Depends, BackgroundTasks, Body
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import SimulationRun, Policy, Agent, User
from app.simulation.engine import SimulationEngine
from app.agents import ALL_AGENTS
from app.conflicts.detector import detect_conflicts
from app.conflicts.resolver import resolve_conflict
from app.supervisor.supervisor import analyze as supervisor_analyze
from app.policies.engine import PolicyEngine
from app.bootstrap import reset_demo_data
from app.api.auth import get_current_user
from app.config import settings

router = APIRouter(prefix="/api/simulation", tags=["Simulation"])

# Track the currently running simulation
_running_simulation_id = None


class SimulationRequest(BaseModel):
    use_llm: bool = False
    seed: Optional[int] = None
    num_customers: int = Field(20, ge=1, le=200)
    num_transactions: int = Field(40, ge=1, le=500)


class EvaluateTransactionRequest(BaseModel):
    amount: float = Field(25000.0, gt=0)
    retry_count: int = Field(0, ge=0, le=10)
    recovery_probability: float = Field(0.75, ge=0.0, le=1.0)
    intervention_cost: float = Field(500.0, ge=0.0)
    previous_successful_payments: int = Field(3, ge=0, le=100)
    last_contact_hours_ago: float = Field(48.0, ge=0.0)
    customer_opt_out: bool = False
    risk_level: str = "MEDIUM"
    use_llm: bool = False


@router.post("/run")
async def run_simulation(
    background_tasks: BackgroundTasks,
    body: Optional[SimulationRequest] = Body(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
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
        "started_by": current_user.username,
    }


@router.post("/evaluate")
async def evaluate_custom_transaction(
    body: EvaluateTransactionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Dry-run a single custom transaction through Agents -> Conflicts -> Supervisor -> Policy Engine."""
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
        "transaction_id": "TXN-SANDBOX",
        "customer_id": "CUS-SANDBOX",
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

    proposals = [agent.generate_recommendation(context) for agent in active_agents if agent.can_handle(context)]
    conflicts = detect_conflicts(proposals)
    resolution = resolve_conflict(conflicts[0]) if conflicts else None

    if conflicts:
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
    final_action = "STOP" if policy_result.decision == "STOP" else ai_result.recommended_action

    return {
        "evaluated_by": current_user.username,
        "proposals": proposals,
        "conflict_detected": bool(conflicts),
        "conflict": conflicts[0]["conflict_types_all"] if conflicts else [],
        "resolution": {
            "winning_agent_id": resolution["winning_agent_id"],
            "winning_action": resolution["winning_action"],
            "blocked_actions": resolution["blocked_actions"],
            "resolution_reason": resolution["resolution_reason"],
        } if resolution else None,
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
    }


@router.post("/reset")
async def reset_simulation_data(current_user: User = Depends(get_current_user)):
    """Reset transactional demo data back to a fresh seeded simulation."""
    run_id = await reset_demo_data()
    return {
        "message": "Demo data reset successfully",
        "simulation_run_id": run_id,
        "reset_by": current_user.username,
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
