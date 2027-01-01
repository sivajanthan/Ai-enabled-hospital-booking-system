import json
from typing import List
from openai import AsyncOpenAI
from app.core.config import settings
from app.prompts.hospital_prompt import build_system_prompt
from app.schemas.chat import ChatRequest, ChatResponse, DoctorCatalogItem
from app.services.governance import redact_sensitive_pii


def _local_catalog_match(message: str, doctors: List[DoctorCatalogItem]) -> List[DoctorCatalogItem]:
    lower = message.lower()
    keyword_map = [
        (["heart", "cardio", "blood pressure", "palpitation"], "cardio"),
        (["headache", "migraine", "neuro", "dizzy", "sleep", "nerve"], "neuro"),
        (["knee", "joint", "bone", "back", "spine", "fracture", "ortho"], "ortho"),
        (["skin", "rash", "acne", "eczema", "itch", "derma"], "derma"),
        (["child", "baby", "kid", "pediatric", "vaccine"], "pediat"),
        (["fever", "cold", "checkup", "cough", "general"], "general"),
    ]
    for keywords, dept_hint in keyword_map:
        if any(k in lower for k in keywords):
            matches = [
                d
                for d in doctors
                if dept_hint in f"{d.departmentName} {d.specialty} {d.bio}".lower()
            ]
            if matches:
                return matches[:3]
    return doctors[:2]


async def generate_chat_response(payload: ChatRequest) -> ChatResponse:
    valid_ids = {d.id for d in payload.doctors_catalog}
    api_key = (settings.openai_api_key or "").strip()

    # If user hasn't configured OPENAI_API_KEY yet, return a clean governed response
    if not api_key or api_key == "your_openai_api_key_here":
        matched = _local_catalog_match(payload.message, payload.doctors_catalog)
        names = ", ".join(f"{d.fullName} ({d.departmentName})" for d in matched)
        return ChatResponse(
            reply=(
                f"Based on your query, I recommend our verified specialists: {names}. "
                "Click 'Book' on any specialist card below to select an open slot and receive a WhatsApp confirmation. "
                "(Add your OPENAI_API_KEY in apps/ai-service/.env to enable live OpenAI GPT-4o-mini reasoning.)"
            ),
            governance_flag="SAFE",
            recommended_doctor_ids=[d.id for d in matched],
            tokens_used=0,
            model="governed-catalog-matcher",
        )

    client = AsyncOpenAI(api_key=api_key)
    system_prompt = build_system_prompt(payload.doctors_catalog)

    messages = [{"role": "system", "content": system_prompt}]
    for item in payload.history[-6:]:
        if item.role in ("user", "assistant"):
            messages.append({"role": item.role, "content": redact_sensitive_pii(item.content)})
    messages.append({"role": "user", "content": redact_sensitive_pii(payload.message)})

    model_name = payload.model_name or settings.openai_model or "gpt-4o-mini"

    completion = await client.chat.completions.create(
        model=model_name,
        messages=messages,
        max_tokens=payload.max_tokens,
        temperature=0.25,
        response_format={"type": "json_object"},
    )

    raw_content = completion.choices[0].message.content or "{}"
    tokens_used = int(getattr(completion.usage, "total_tokens", 0) or 0)

    try:
        parsed = json.loads(raw_content)
        reply_text = str(parsed.get("reply") or "").strip()
        raw_ids = parsed.get("recommended_doctor_ids") or []
        # Strict grounding: ONLY allow doctor IDs that truly exist in the verified catalog
        recommended_ids = [doc_id for doc_id in raw_ids if doc_id in valid_ids][:3]
    except Exception:
        reply_text = raw_content.strip()
        recommended_ids = []

    if not reply_text:
        reply_text = (
            "I can help you find the right AuraCare department and specialist. "
            "Please share which symptoms or specialty you are looking for."
        )

    return ChatResponse(
        reply=reply_text,
        governance_flag="SAFE",
        recommended_doctor_ids=recommended_ids,
        tokens_used=tokens_used,
        model=model_name,
    )
