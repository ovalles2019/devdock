from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {"X-API-Key": "dev-local-key"}


def test_health_no_auth_required():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_services_requires_api_key():
    resp = client.get("/api/v1/services")
    assert resp.status_code == 401


def test_services_with_key():
    resp = client.get("/api/v1/services", headers=HEADERS)
    assert resp.status_code == 200
    services = resp.json()["services"]
    assert len(services) >= 1
    assert {"id", "name", "owner", "health"} <= set(services[0].keys())


def test_templates_list():
    resp = client.get("/api/v1/templates", headers=HEADERS)
    assert resp.status_code == 200
    templates = resp.json()["templates"]
    assert any(t["id"] == "python-fastapi-service" for t in templates)


def test_template_detail_contains_files():
    resp = client.get("/api/v1/templates/python-fastapi-service", headers=HEADERS)
    assert resp.status_code == 200
    body = resp.json()
    paths = [f["path"] for f in body["files"]]
    assert "app/main.py" in paths
    assert ".github/workflows/ci.yml" in paths


def test_template_not_found():
    resp = client.get("/api/v1/templates/nope", headers=HEADERS)
    assert resp.status_code == 404
