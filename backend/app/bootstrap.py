"""Idempotent database bootstrapper for AgentGuard."""
import logging
import uuid
from datetime import datetime
from sqlalchemy import select, func, delete
from app.database import async_session_factory
from app.models import (
    Agent, Policy, SimulationRun, User,
    Customer, Transaction, AgentRecommendation, Conflict, Decision, HumanReview, AuditLog
)
from app.simulation.engine import SimulationEngine
from app.api.auth import hash_password

logger = logging.getLogger("agentguard.bootstrap")

DEFAULT_AGENTS = [
    {
        "agent_id": "SubscriptionRecoveryAgent",
        "display_name": "Subscription Recovery Agent",
        "description": "Recovers failed subscription payments using retry and reminder strategies. Prioritizes customers with proven payment history.",
        "priority": 1,
    },
    {
        "agent_id": "PaymentRecoveryAgent",
        "display_name": "Payment Recovery Agent",
        "description": "Handles general payment failures under Rs. 1,00,000. Uses progressive escalation from retry to message to human review.",
        "priority": 2,
    },
    {
        "agent_id": "CheckoutRecoveryAgent",
        "display_name": "Checkout Recovery Agent",
        "description": "Targets first-time checkout failures with recovery messages and incentives for high-value abandonments.",
        "priority": 3,
    },
    {
        "agent_id": "ReceivablesAgent",
        "display_name": "Receivables Agent",
        "description": "Manages high-value (>Rs. 25,000) or high-risk receivables. Escalates critical cases to human review for financial protection.",
        "priority": 4,
    },
]

DEFAULT_POLICIES = [
    {
        "name": "MAX_RETRY_LIMIT",
        "description": "Maximum number of payment retries allowed before blocking further retry attempts.",
        "rule_type": "HARD",
        "parameter_key": "max_retries",
        "parameter_value": "2",
        "action_on_trigger": "STOP",
    },
    {
        "name": "CUSTOMER_OPT_OUT",
        "description": "Blocks all actions for customers who have opted out of communications.",
        "rule_type": "HARD",
        "parameter_key": "opt_out",
        "parameter_value": "true",
        "action_on_trigger": "STOP",
    },
    {
        "name": "CONTACT_FREQUENCY_LIMIT",
        "description": "Minimum hours between customer contacts to prevent communication overload.",
        "rule_type": "HARD",
        "parameter_key": "min_hours",
        "parameter_value": "24",
        "action_on_trigger": "STOP",
    },
    {
        "name": "UNSAFE_ACTION_BLOCK",
        "description": "Blocks any unrecognized or unsafe actions proposed by agents.",
        "rule_type": "HARD",
        "parameter_key": "unsafe_actions",
        "parameter_value": "UNKNOWN,HACK,BYPASS,FORCE",
        "action_on_trigger": "STOP",
    },
    {
        "name": "COST_BENEFIT_ANALYSIS",
        "description": "Blocks actions where intervention cost exceeds expected recovery amount.",
        "rule_type": "HARD",
        "parameter_key": "cost_threshold",
        "parameter_value": "1.0",
        "action_on_trigger": "STOP",
    },
    {
        "name": "HIGH_VALUE_TRANSACTION",
        "description": "Requires human review for transactions above the threshold amount.",
        "rule_type": "SOFT",
        "parameter_key": "threshold",
        "parameter_value": "50000",
        "action_on_trigger": "REVIEW",
    },
    {
        "name": "LOW_AI_CONFIDENCE",
        "description": "Requires human review when AI confidence is below the minimum threshold.",
        "rule_type": "SOFT",
        "parameter_key": "min_confidence",
        "parameter_value": "0.5",
        "action_on_trigger": "REVIEW",
    },
    {
        "name": "AGENT_CONFLICT_ESCALATION",
        "description": "Escalates to human review when unresolved conflicts exist between agents.",
        "rule_type": "SOFT",
        "parameter_key": "escalate",
        "parameter_value": "true",
        "action_on_trigger": "REVIEW",
    },
]


async def ensure_seeded(session_factory=async_session_factory, run_initial_sim: bool = True) -> bool:
    """Seed default agents, policies, and initial simulation if DB is empty. Returns True if seeded."""
    seeded = False
    async with session_factory() as session:
        agent_count = (await session.execute(select(func.count(Agent.id)))).scalar() or 0
        if agent_count == 0:
            for agent_data in DEFAULT_AGENTS:
                session.add(Agent(id=str(uuid.uuid4()), **agent_data))
            seeded = True

        policy_count = (await session.execute(select(func.count(Policy.id)))).scalar() or 0
        if policy_count == 0:
            now = datetime.utcnow()
            for policy_data in DEFAULT_POLICIES:
                session.add(Policy(id=str(uuid.uuid4()), created_at=now, updated_at=now, **policy_data))
            seeded = True

        await session.commit()

        user_count = (await session.execute(select(func.count(User.id)))).scalar() or 0
        if user_count == 0:
            session.add(User(
                id=str(uuid.uuid4()),
                username="admin@agentguard.ai",
                full_name="AgentGuard Lead",
                organization="AgentGuard HQ",
                job_title="Head of Payment Risk",
                password_hash=hash_password("agentguard123"),
                role="ADMIN",
                is_active=True,
            ))
            await session.commit()
            seeded = True

        sim_count = (await session.execute(select(func.count(SimulationRun.id)))).scalar() or 0

    if run_initial_sim and sim_count == 0:
        logger.info("No simulation runs found — running initial bootstrap simulation...")
        engine = SimulationEngine(seed=42, num_customers=20, num_transactions=40)
        await engine.run()
        seeded = True

    return seeded


async def reset_demo_data(session_factory=async_session_factory) -> str:
    """Clear transactional/simulation records and re-run initial demo simulation."""
    async with session_factory() as session:
        for model in (AuditLog, HumanReview, Decision, Conflict, AgentRecommendation, Transaction, Customer, SimulationRun):
            await session.execute(delete(model))
        await session.commit()

    await ensure_seeded(session_factory=session_factory, run_initial_sim=False)
    engine = SimulationEngine(seed=42, num_customers=20, num_transactions=40)
    return await engine.run()
