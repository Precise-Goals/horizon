import os
from pathlib import Path
from pydantic import BaseModel, Field
from dotenv import load_dotenv

# Search for .env in current directory or root repository directory
current_dir = Path(__file__).resolve().parent.parent
root_env_path = current_dir.parent / ".env"
local_env_path = current_dir / ".env"

if local_env_path.exists():
    load_dotenv(local_env_path)
elif root_env_path.exists():
    load_dotenv(root_env_path)
else:
    load_dotenv()


class Settings(BaseModel):
    # App Metadata
    APP_NAME: str = Field(default="Horizon Autonomous MCP Server")
    APP_VERSION: str = Field(default="1.0.0")

    # Server network
    PORT: int = Field(default_factory=lambda: int(os.getenv("PORT", "10000")))
    HOST: str = Field(default_factory=lambda: os.getenv("HOST", "0.0.0.0"))
    ENVIRONMENT: str = Field(default_factory=lambda: os.getenv("ENVIRONMENT", "production"))
    CORS_ORIGINS: str = Field(default_factory=lambda: os.getenv(
        "CORS_ORIGINS", "https://horizon-aiops.vercel.app,http://localhost:5173,http://localhost:4173"
    ))

    # Shared secret that alert sources must send in the X-Horizon-Webhook-Secret header
    INCIDENT_WEBHOOK_SECRET: str = Field(default_factory=lambda: os.getenv("INCIDENT_WEBHOOK_SECRET", ""))
    # The only address incident alerts are ever sent to
    ALERT_WEBHOOK_URL: str = Field(default_factory=lambda: os.getenv("ALERT_WEBHOOK_URL", ""))

    # Storage. AUDIT_SIGNING_KEY signs audit records. Without it they are linked but not signed
    HORIZON_DB: str = Field(default_factory=lambda: os.getenv("HORIZON_DB") or str(current_dir / "data" / "horizon.db"))
    AUDIT_SIGNING_KEY: str = Field(default_factory=lambda: os.getenv("AUDIT_SIGNING_KEY", ""))

    # Sign-in. See app/auth.py
    FIREBASE_WEB_API_KEY: str = Field(default_factory=lambda: os.getenv("FIREBASE_WEB_API_KEY") or os.getenv("FIREBASE_API_KEY") or os.getenv("VITE_FIREBASE_API_KEY", ""))
    APPROVER_EMAILS: str = Field(default_factory=lambda: os.getenv("APPROVER_EMAILS", ""))
    DEFAULT_ROLE: str = Field(default_factory=lambda: os.getenv("DEFAULT_ROLE", "engineer"))
    AUTH_SECRET: str = Field(default_factory=lambda: os.getenv("AUTH_SECRET", ""))
    OPERATORS: str = Field(default_factory=lambda: os.getenv("OPERATORS", ""))

    # Embedding service with an OpenAI-style /v1/embeddings route. Search uses keywords only while empty
    EMBEDDINGS_URL: str = Field(default_factory=lambda: os.getenv("EMBEDDINGS_URL", "").rstrip("/"))
    EMBEDDINGS_API_KEY: str = Field(default_factory=lambda: os.getenv("EMBEDDINGS_API_KEY", ""))
    EMBEDDINGS_MODEL: str = Field(default_factory=lambda: os.getenv("EMBEDDINGS_MODEL", "bge-m3"))

    # Redis over HTTPS (Upstash). Needed on Vercel, where functions share no disk. SQLite is used while empty
    REDIS_URL: str = Field(default_factory=lambda: (os.getenv("KV_REST_API_URL") or os.getenv("UPSTASH_REDIS_REST_URL", "")).rstrip("/"))
    REDIS_TOKEN: str = Field(default_factory=lambda: os.getenv("KV_REST_API_TOKEN") or os.getenv("UPSTASH_REDIS_REST_TOKEN", ""))

    # Sarvam AI
    SARVAM_API_KEY: str = Field(
        default_factory=lambda: os.getenv(
            "SARVAM_API_KEY",
            os.getenv("VITE_SARVAM_API_KEY", "")
        )
    )
    SARVAM_BASE_URL: str = Field(
        default_factory=lambda: os.getenv(
            "SARVAM_BASE_URL",
            os.getenv("VITE_SARVAM_BASE_URL", "https://api.sarvam.ai")
        ).rstrip("/")
    )
    SARVAM_MODEL: str = Field(
        default_factory=lambda: os.getenv(
            "SARVAM_MODEL",
            os.getenv("VITE_SARVAM_MODEL", "sarvam-105b-conversations")
        )
    )

    def setup(self) -> dict[str, bool]:
        """What still has to be set on the host. Never the values."""
        return {
            "signIn": bool(self.FIREBASE_WEB_API_KEY),
            "approvers": bool(self.APPROVER_EMAILS),
            "signedAudit": bool(self.AUDIT_SIGNING_KEY),
            "savedRuns": bool(self.REDIS_URL and self.REDIS_TOKEN),
        }

    def get_allowed_origins_list(self) -> list[str]:
        """Returns parsed list of allowed CORS origins."""
        if self.CORS_ORIGINS == "*":
            return ["*"]
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    def is_production(self) -> bool:
        """Determines whether server environment is configured for production."""
        return self.ENVIRONMENT.lower() in ("production", "prod")

    def get_server_port(self) -> int:
        return self.PORT


settings = Settings()
