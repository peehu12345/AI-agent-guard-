import uuid
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import User
from app.api.auth import hash_password, create_access_token


@pytest_asyncio.fixture
async def db_session():
    """Isolated in-memory SQLite session for tests."""
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with session_factory() as session:
        yield session

    await engine.dispose()


@pytest_asyncio.fixture
async def client(db_session: AsyncSession):
    """HTTPX AsyncClient wired to FastAPI app with overridden DB dependency."""
    async def _override_get_db():
        try:
            yield db_session
            await db_session.commit()
        except Exception:
            await db_session.rollback()
            raise

    app.dependency_overrides[get_db] = _override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def auth_headers(db_session: AsyncSession):
    """Create a test operator user and return Bearer authorization headers."""
    user = User(
        id=str(uuid.uuid4()),
        username="tester@agentguard.ai",
        full_name="Test Operator",
        password_hash=hash_password("secret123"),
        role="ADMIN",
        is_active=True,
    )
    db_session.add(user)
    await db_session.commit()
    token = create_access_token(user)
    return {"Authorization": f"Bearer {token}"}
