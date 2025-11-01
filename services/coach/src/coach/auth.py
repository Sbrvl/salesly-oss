"""Verification of Supabase access tokens forwarded by the web app."""

from dataclasses import dataclass
from uuid import UUID

import jwt
from pydantic import SecretStr

from coach.config import Settings

ASYMMETRIC_ALGORITHMS = frozenset({"ES256", "RS256"})
_REQUIRED_CLAIMS = ["exp", "sub", "aud", "iss"]


class InvalidTokenError(Exception):
    """The token is malformed, expired, mis-addressed or not a signed-in user."""


class KeySetUnavailableError(Exception):
    """The JWKS endpoint could not be reached, so no token can be checked."""


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    id: UUID


class TokenVerifier:
    """Checks signature (pinned algorithms), expiry, audience, issuer and subject."""

    def __init__(
        self,
        *,
        issuer: str,
        audience: str,
        key_set: jwt.PyJWKClient,
        local_hs256_secret: SecretStr | None = None,
    ) -> None:
        self._issuer = issuer
        self._audience = audience
        self._key_set = key_set
        self._local_secret = local_hs256_secret

    @classmethod
    def from_settings(cls, settings: Settings) -> "TokenVerifier":
        key_set = jwt.PyJWKClient(
            f"{settings.supabase_auth_url}/.well-known/jwks.json",
            # No per-key cache: it never expires, so a key revoked upstream would stay trusted.
            # Keys are read from the cached set, which is refetched every lifespan seconds.
            cache_keys=False,
            lifespan=600,
            timeout=5,
        )
        return cls(
            issuer=settings.supabase_issuer,
            audience=settings.supabase_jwt_audience,
            key_set=key_set,
            local_hs256_secret=settings.supabase_jwt_secret,
        )

    def verify(self, token: str) -> AuthenticatedUser:
        """Blocking on a JWKS cache miss: call from a worker thread."""
        try:
            algorithm, key = self._signing_key(token)
            claims = jwt.decode(
                token,
                key,
                algorithms=[algorithm],
                audience=self._audience,
                issuer=self._issuer,
                options={"require": _REQUIRED_CLAIMS},
            )
            if claims.get("role") == "anon":
                raise InvalidTokenError("anonymous API key, not a user session")
            return AuthenticatedUser(id=UUID(str(claims["sub"])))
        except jwt.PyJWKClientConnectionError as error:
            raise KeySetUnavailableError(str(error)) from error
        except (jwt.PyJWTError, ValueError) as error:
            raise InvalidTokenError(str(error)) from error

    def _signing_key(self, token: str) -> tuple[str, jwt.PyJWK | str]:
        algorithm = str(jwt.get_unverified_header(token).get("alg"))
        if algorithm in ASYMMETRIC_ALGORITHMS:
            return algorithm, self._key_set.get_signing_key_from_jwt(token)
        if algorithm == "HS256" and self._local_secret is not None:
            return algorithm, self._local_secret.get_secret_value()
        raise InvalidTokenError(f"algorithm {algorithm} is not accepted")
