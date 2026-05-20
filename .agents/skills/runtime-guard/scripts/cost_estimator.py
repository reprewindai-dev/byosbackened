"""
Runtime Guard — Cost & Token Estimator
Used during pre-flight emulation to estimate token count and cost
before dispatching to a live provider.
"""

from typing import Optional

# Provider pricing: cost per 1000 tokens (input/output blended estimate)
PROVIDER_PRICING = {
    "openai": 0.005,       # gpt-4o blended
    "gemini": 0.002,       # gemini-1.5-pro blended
    "groq": 0.0008,        # llama3-70b blended
    "ollama": 0.0,         # local, no cost
    "default": 0.005,
}

# Rough latency baselines in ms per 1000 tokens
PROVIDER_LATENCY_MS_PER_1K = {
    "openai": 400,
    "gemini": 350,
    "groq": 150,
    "ollama": 800,
    "default": 400,
}


def estimate_tokens(text: str) -> int:
    """Rough token estimate: ~4 chars per token."""
    return max(1, len(text) // 4)


def estimate_cost(tokens: int, provider: str) -> float:
    """Estimate cost in USD for given token count and provider."""
    rate = PROVIDER_PRICING.get(provider, PROVIDER_PRICING["default"])
    return round((tokens / 1000) * rate, 6)


def estimate_latency(tokens: int, provider: str) -> int:
    """Estimate latency in ms for given token count and provider."""
    rate = PROVIDER_LATENCY_MS_PER_1K.get(provider, PROVIDER_LATENCY_MS_PER_1K["default"])
    return int((tokens / 1000) * rate)


def run_preflight(
    prompt: str,
    provider: str,
    budget_usd: float,
    max_latency_ms: int = 10000,
    sensitive_keywords: Optional[list] = None,
) -> dict:
    """
    Run pre-flight emulation. Returns a DecisionFrame dict.
    """
    if sensitive_keywords is None:
        sensitive_keywords = ["ssn", "password", "credit card", "phi", "pii", "dob", "medical"]

    tokens = estimate_tokens(prompt)
    cost = estimate_cost(tokens, provider)
    latency = estimate_latency(tokens, provider)

    privacy_flags = [
        kw.upper() for kw in sensitive_keywords
        if kw.lower() in prompt.lower()
    ]

    status = "CLEAR"
    reason = "Pre-flight passed."

    if privacy_flags:
        status = "BLOCKED"
        reason = f"Privacy flags detected: {privacy_flags}. Route to local/private model."
    elif cost > budget_usd:
        status = "BLOCKED"
        reason = f"Estimated cost ${cost:.6f} exceeds budget ${budget_usd:.6f}."
    elif latency > max_latency_ms:
        status = "PENDING_APPROVAL"
        reason = f"Estimated latency {latency}ms exceeds threshold {max_latency_ms}ms."

    return {
        "status": status,
        "reason": reason,
        "privacy_flags": privacy_flags,
        "estimated_tokens": tokens,
        "estimated_cost_usd": cost,
        "estimated_latency_ms": latency,
        "recommended_provider": "ollama" if privacy_flags else provider,
        "fallback_provider": "ollama",
    }


if __name__ == "__main__":
    result = run_preflight(
        prompt="Analyse this patient's medical history and PHI data.",
        provider="openai",
        budget_usd=0.01,
    )
    import json
    print(json.dumps(result, indent=2))
