import hmac
from fastapi import FastAPI, Header, HTTPException
from app.core.config import settings
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.governance import check_governance_guardrails
from app.services.openai_client import generate_chat_response

app = FastAPI(
    title="AuraCare AI Chatbot Service (OpenAI GPT-4o-mini)",
    version="1.0.0",
    docs_url="/docs",
)


def _verify_internal_key(x_internal_api_key: str | None) -> None:
    if not x_internal_api_key or not hmac.compare_digest(
        x_internal_api_key, settings.ai_internal_api_key
    ):
        raise HTTPException(status_code=401, detail="Invalid internal service API key.")


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "auracare-ai-service",
        "model": settings.openai_model,
        "openai_configured": bool(
            settings.openai_api_key and settings.openai_api_key != "your_openai_api_key_here"
        ),
    }


@app.post("/internal/chat", response_model=ChatResponse)
async def internal_chat(
    payload: ChatRequest,
    x_internal_api_key: str | None = Header(default=None),
):
    _verify_internal_key(x_internal_api_key)

    blocked, flag, safe_reply = check_governance_guardrails(payload.message)
    if blocked:
        return ChatResponse(
            reply=safe_reply or "Request blocked by AI governance.",
            governance_flag=flag,
            recommended_doctor_ids=[],
            tokens_used=0,
            model="governance-circuit-breaker",
        )

    return await generate_chat_response(payload)
