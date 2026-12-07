from app.models.user import User
from tests.conftest import make_user


def test_db_fixture_creates_tables(db):
    make_user(db)
    assert db.query(User).count() == 1


def test_db_is_isolated_between_tests(db):
    assert db.query(User).count() == 0
