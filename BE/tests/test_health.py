def test_live(client):
    r = client.get("/api/v1/health/live")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert "X-Trace-Id" in r.headers


def test_ready_reports_db_state(client):
    # Không có MySQL trong CI unit test → 503 'degraded' là đúng hành vi
    r = client.get("/api/v1/health/ready")
    assert r.status_code in (200, 503)
    assert "db" in r.json()


def test_unknown_route_uses_error_format(client):
    r = client.get("/api/v1/khong-ton-tai")
    assert r.status_code == 404
    body = r.json()
    assert body["code"] == "NOT_FOUND" and "traceId" in body
