from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
BODY = {
    "destination": {"lat": 12.9345, "lng": 77.6197},
    "start": "2026-03-02T10:00:00+05:30",
    "end": "2026-03-02T12:00:00+05:30",
    "candidates": [{"id": "a", "lat": 12.935, "lng": 77.621, "price_hourly": 40, "price_daily": 280,
                    "free_from": "2026-03-02T09:00:00+05:30", "free_until": "2026-03-02T18:00:00+05:30"}],
}


def test_health():
    assert client.get("/health").json()["status"] == "ok"


def test_recommendation():
    data = client.post("/v1/recommendations", json=BODY).json()
    assert data["ranked"][0]["id"] == "a" and data["ranked"][0]["total_price"] == 80


def test_invalid_requests_are_refused():
    for change in ({"end": BODY["start"]}, {"start": "2026-03-02T10:00:00"}, {"destination": {"lat": 200, "lng": 0}},
                   {"weights": {"distance": 0, "price": 0, "availability": 0, "quality": 0}}, {"preference": "magic"}):
        assert client.post("/v1/recommendations", json={**BODY, **change}).status_code == 422


def test_service_token(monkeypatch):
    monkeypatch.setenv("RECOMMENDER_TOKEN", "s3cret")
    assert client.post("/v1/recommendations", json=BODY).status_code == 401
    assert client.post("/v1/recommendations", json=BODY, headers={"Authorization": "Bearer s3cret"}).status_code == 200
