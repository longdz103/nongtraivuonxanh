from app.core import phone


def test_normalize_and_mask():
    assert phone.normalize("+84 912 345 678") == "0912345678"
    assert phone.is_valid("0912 345 678")
    assert not phone.is_valid("12345")
    assert phone.mask("0912345678") == "09xx xxx 678"


def test_hash_is_stable_and_not_plain():
    h = phone.hash_phone("0912345678")
    assert h == phone.hash_phone("+84912345678") and "0912345678" not in h
