import time
from uuid import UUID

import jwt
import pytest
from pydantic import SecretStr

from coach.auth import InvalidTokenError, TokenVerifier
from coach.config import Settings
from tests.tokens import ISSUER, KEY_ID, TokenFactory

LOCAL_SECRET = "local-development-secret-at-least-32-bytes"


@pytest.fixture
def tokens() -> TokenFactory:
    return TokenFactory()


def verifier(tokens: TokenFactory, local_secret: str | None = None) -> TokenVerifier:
    return TokenVerifier(
        issuer=ISSUER,
        audience="authenticated",
        key_set=tokens.key_set,
        local_hs256_secret=SecretStr(local_secret) if local_secret else None,
    )


def test_valid_token_yields_the_user(tokens: TokenFactory, user_id: UUID) -> None:
    assert verifier(tokens).verify(tokens.issue(user_id)).id == user_id


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"exp": int(time.time()) - 60}, id="expired"),
        pytest.param({"aud": "someone-else"}, id="wrong-audience"),
        pytest.param({"iss": "https://evil.example/auth/v1"}, id="wrong-issuer"),
        pytest.param({"sub": None}, id="missing-sub"),
        pytest.param({"exp": None}, id="missing-exp"),
        pytest.param({"sub": "not-a-uuid"}, id="malformed-sub"),
        pytest.param({"role": "anon"}, id="anon-role"),
    ],
)
def test_rejects_bad_claims(
    tokens: TokenFactory, user_id: UUID, overrides: dict[str, object]
) -> None:
    with pytest.raises(InvalidTokenError):
        verifier(tokens).verify(tokens.issue(user_id, **overrides))


def test_rejects_alg_none(tokens: TokenFactory, user_id: UUID) -> None:
    unsigned = jwt.encode(tokens.claims(user_id), "", algorithm="none", headers={"kid": KEY_ID})
    with pytest.raises(InvalidTokenError):
        verifier(tokens).verify(unsigned)


def test_rejects_a_token_signed_by_another_key(user_id: UUID) -> None:
    trusted, attacker = TokenFactory(), TokenFactory()
    with pytest.raises(InvalidTokenError):
        verifier(trusted).verify(attacker.issue(user_id))


def test_rejects_hs256_unless_a_local_secret_is_configured(
    tokens: TokenFactory, user_id: UUID
) -> None:
    token = jwt.encode(tokens.claims(user_id), LOCAL_SECRET, algorithm="HS256")
    with pytest.raises(InvalidTokenError):
        verifier(tokens).verify(token)
    assert verifier(tokens, LOCAL_SECRET).verify(token).id == user_id


def test_rejects_garbage(tokens: TokenFactory) -> None:
    with pytest.raises(InvalidTokenError):
        verifier(tokens).verify("not.a.jwt")


def test_a_key_removed_upstream_stops_verifying_once_the_set_expires(
    settings: Settings, user_id: UUID, monkeypatch: pytest.MonkeyPatch
) -> None:
    revoked, replacement = TokenFactory(), TokenFactory()
    verifier = TokenVerifier.from_settings(settings)
    key_set = verifier._key_set  # the production client, fed a scripted JWKS
    served = {"jwks": revoked.key_set.fetch_data()}
    monkeypatch.setattr(key_set, "fetch_data", lambda: served["jwks"])
    token = revoked.issue(user_id)
    assert verifier.verify(token).id == user_id
    assert key_set.uri == f"{settings.supabase_auth_url}/.well-known/jwks.json"

    served["jwks"] = replacement.key_set.fetch_data()
    later = time.monotonic() + 601  # past the 600 s lifespan of the cached set
    monkeypatch.setattr("jwt.jwk_set_cache.time.monotonic", lambda: later)
    with pytest.raises(InvalidTokenError):
        verifier.verify(token)
