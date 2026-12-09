"""Agents API — list registered agents and toggle active status."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.database import get_db
from app.models import Agent, User
from app.api.auth import get_current_user

router = APIRouter(prefix="/api/agents", tags=["Agents"])


@router.get("")
async def list_agents(db: AsyncSession = Depends(get_db)):
    """List all registered agents."""
    result = await db.execute(select(Agent).order_by(Agent.priority))
    agents = result.scalars().all()

    return [
        {
            "id": a.id,
            "agent_id": a.agent_id,
            "display_name": a.display_name,
            "description": a.description,
            "priority": a.priority,
            "is_active": a.is_active,
        }
        for a in agents
    ]


@router.patch("/{agent_id}/toggle")
async def toggle_agent(
    agent_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Toggle an autonomous agent's active status."""
    result = await db.execute(select(Agent).where((Agent.id == agent_id) | (Agent.agent_id == agent_id)))
    agent = result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    agent.is_active = not agent.is_active
    await db.commit()

    return {"id": agent.id, "agent_id": agent.agent_id, "is_active": agent.is_active}
