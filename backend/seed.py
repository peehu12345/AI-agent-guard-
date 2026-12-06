"""
Seed script — populates the database with 4 agents, default policies,
and runs an initial simulation.
"""
import asyncio
from app.database import create_tables
from app.bootstrap import ensure_seeded


async def seed():
    print("[AgentGuard Seed Script]")
    print("=" * 50)
    print("Creating database tables...")
    await create_tables()

    seeded = await ensure_seeded(run_initial_sim=True)
    if seeded:
        print("Seed complete! AgentGuard is ready.")
    else:
        print("Database already populated. Nothing to seed.")
    print("   Run the server with: uvicorn app.main:app --reload")


if __name__ == "__main__":
    asyncio.run(seed())
