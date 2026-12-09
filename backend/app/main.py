"""
AgentGuard — AI Control Tower for Autonomous Payment & Revenue Agents
FastAPI main application entry point.
"""
import logging
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import update, text
from app.database import create_tables, async_session_factory, engine
from app.models import SimulationRun
from app.bootstrap import ensure_seeded
from app.api import analytics, simulation, decisions, conflicts, reviews, agents, policies, transactions, auth, webhooks, system

logging.basicConfig(level=logging.INFO, format="%(asctime)s | %(name)s | %(levelname)s | %(message)s")
logger = logging.getLogger("agentguard")

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: create tables, apply lightweight column migrations, clear stale RUNNING states, and auto-seed."""
    logger.info("AgentGuard starting up — creating database tables...")
    await create_tables()
    async with engine.begin() as conn:
        cols_res = await conn.execute(text("PRAGMA table_info(human_reviews)"))
        cols = {row[1] for row in cols_res.fetchall()}
        if cols and "reviewed_by" not in cols:
            await conn.execute(text("ALTER TABLE human_reviews ADD COLUMN reviewed_by VARCHAR"))

        user_cols_res = await conn.execute(text("PRAGMA table_info(users)"))
        user_cols = {row[1] for row in user_cols_res.fetchall()}
        if user_cols and "organization" not in user_cols:
            await conn.execute(text("ALTER TABLE users ADD COLUMN organization VARCHAR DEFAULT 'AgentGuard HQ'"))
        if user_cols and "job_title" not in user_cols:
            await conn.execute(text("ALTER TABLE users ADD COLUMN job_title VARCHAR"))
    async with async_session_factory() as session:
        await session.execute(
            update(SimulationRun)
            .where(SimulationRun.status == "RUNNING")
            .values(status="FAILED", completed_at=datetime.utcnow())
        )
        await session.commit()
    await ensure_seeded(run_initial_sim=True)
    logger.info("Database ready.")
    yield
    logger.info("AgentGuard shutting down.")


app = FastAPI(
    title="AgentGuard — AI Control Tower",
    description="Governance and supervisory layer for autonomous payment & revenue agents",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API routers
app.include_router(auth.router)
app.include_router(analytics.router)
app.include_router(simulation.router)
app.include_router(decisions.router)
app.include_router(conflicts.router)
app.include_router(reviews.router)
app.include_router(agents.router)
app.include_router(policies.router)
app.include_router(transactions.router)
app.include_router(webhooks.router)
app.include_router(system.router)


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.get("/api/info")
async def api_info():
    return {
        "name": "AgentGuard",
        "tagline": "AI Control Tower for Autonomous Payment & Revenue Agents",
        "status": "operational",
        "version": "1.0.0",
    }


if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        """Serve built React SPA and static assets in production."""
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")

        dist_root = FRONTEND_DIST.resolve()
        if full_path:
            candidate = (dist_root / full_path).resolve()
            if candidate.is_relative_to(dist_root) and candidate.is_file():
                return FileResponse(str(candidate))

        return FileResponse(str(dist_root / "index.html"))
else:
    @app.get("/")
    async def root():
        return {
            "name": "AgentGuard",
            "tagline": "AI Control Tower for Autonomous Payment & Revenue Agents",
            "status": "operational",
            "version": "1.0.0",
        }
