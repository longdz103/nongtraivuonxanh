"""DB_SSL_CA_PEM: dán nội dung CA (Aiven) vào biến môi trường → BE tự ghi ra file và thêm ssl_ca vào DATABASE_URL."""

from pathlib import Path

from app.core.config import Settings

PEM = "-----BEGIN CERTIFICATE-----\nMIIBfake\n-----END CERTIFICATE-----"


def test_ssl_ca_pem_written_and_added_to_url():
    s = Settings(database_url="mysql+pymysql://u:p@h:1/db?charset=utf8mb4", db_ssl_ca_pem=PEM)
    assert "charset=utf8mb4" in s.database_url
    ca = s.database_url.split("ssl_ca=")[1].split("&")[0]
    assert Path(ca).read_text(encoding="utf-8").strip() == PEM


def test_ssl_ca_pem_escaped_newlines():
    s = Settings(database_url="mysql+pymysql://u:p@h:1/db", db_ssl_ca_pem=PEM.replace("\n", "\\n"))
    ca = s.database_url.split("?ssl_ca=")[1]
    assert Path(ca).read_text(encoding="utf-8").strip() == PEM


def test_no_pem_keeps_url():
    url = "mysql+pymysql://u:p@h:1/db?charset=utf8mb4"
    assert Settings(database_url=url).database_url == url
