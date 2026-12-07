import jwt
import pytest

from app.core.auth_tokens import (
    create_access_token,
    decode_access_token,
    hash_password,
    hash_refresh_token,
    new_refresh_token,
    validate_password,
    validate_username,
    verify_password,
)
from app.core.config import settings
from app.core.errors import ApiError


def test_password_roundtrip():
    h = hash_password("matkhau123")
    assert h != "matkhau123" and verify_password("matkhau123", h)
    assert not verify_password("sai", h)
    assert not verify_password("x", None)


def test_access_token_roundtrip():
    tok, exp = create_access_token(42)
    assert exp == 1800
    assert decode_access_token(tok) == 42


def test_access_token_expired_rejected():
    expired = jwt.encode({"sub": "42", "typ": "access", "exp": 1}, settings.jwt_secret, algorithm="HS256")
    with pytest.raises(ApiError) as e:
        decode_access_token(expired)
    assert e.value.status == 401


def test_access_token_wrong_type_rejected():
    tok = jwt.encode({"sub": "42", "typ": "refresh", "exp": 9999999999}, settings.jwt_secret, algorithm="HS256")
    with pytest.raises(ApiError):
        decode_access_token(tok)


def test_access_token_bad_signature_rejected():
    tok = jwt.encode({"sub": "42", "typ": "access", "exp": 9999999999}, "khoa-khac-0123456789abcdef0123456789", algorithm="HS256")
    with pytest.raises(ApiError):
        decode_access_token(tok)


def test_refresh_token_hash_stable():
    raw, h = new_refresh_token()
    assert len(raw) >= 40 and hash_refresh_token(raw) == h and len(h) == 64


@pytest.mark.parametrize(("pw", "ok"), [("abc12345", True), ("abcdefgh", False), ("12345678", False), ("ab1", False)])
def test_validate_password(pw, ok):
    assert (validate_password(pw) is None) == ok


@pytest.mark.parametrize(
    ("u", "ok"), [("an.nguyen", True), ("an_99", True), ("ab", False), ("a b", False), ("an@x", False), ("a" * 33, False)]
)
def test_validate_username(u, ok):
    assert (validate_username(u) is None) == ok
