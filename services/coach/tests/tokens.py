"""Signs Supabase-shaped access tokens with a throwaway key served from a static JWKS."""

import json
import time
from typing import Any
from uuid import UUID

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt.algorithms import ECAlgorithm

ISSUER = "http://127.0.0.1:54321/auth/v1"
KEY_ID = "test-key"


class StaticKeySet(jwt.PyJWKClient):
    def __init__(self, jwks: dict[str, Any]) -> None:
        super().__init__("https://jwks.invalid/.well-known/jwks.json")
        self._jwks = jwks

    def fetch_data(self) -> Any:
        return self._jwks


class TokenFactory:
    def __init__(self) -> None:
        self._private_key = ec.generate_private_key(ec.SECP256R1())
        public_jwk = json.loads(ECAlgorithm.to_jwk(self._private_key.public_key()))
        self.key_set = StaticKeySet(
            {"keys": [{**public_jwk, "kid": KEY_ID, "alg": "ES256", "use": "sig"}]}
        )

    def claims(self, user_id: UUID, **overrides: Any) -> dict[str, Any]:
        now = int(time.time())
        claims: dict[str, Any] = {
            "sub": str(user_id),
            "aud": "authenticated",
            "iss": ISSUER,
            "role": "authenticated",
            "iat": now,
            "exp": now + 3600,
        }
        claims.update(overrides)
        return {key: value for key, value in claims.items() if value is not None}

    def issue(self, user_id: UUID, **overrides: Any) -> str:
        return jwt.encode(
            self.claims(user_id, **overrides),
            self._private_key,
            algorithm="ES256",
            headers={"kid": KEY_ID},
        )
