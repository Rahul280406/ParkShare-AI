"""Writes tests/fixtures/recommendation-cases.json: random inputs plus the Python
engine's answers. tests/unit/parity.test.ts replays them through the TypeScript
engine, so the two versions cannot drift apart unnoticed.

Run from recommender/:  python -m tests.make_fixtures
"""

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.engine import recommend

rng = random.Random(7)
FEATURES = ["cctv", "guard", "gated", "lighting", "access_control"]
OUT = Path(__file__).parents[2] / "tests/fixtures/recommendation-cases.json"


def maybe(value, chance=0.05):
    return None if rng.random() < chance else value


def candidate(i: int, start: datetime, end: datetime) -> dict:
    count = rng.choice([0, 0, 1, 3, 12, 40])
    hourly = rng.randint(10, 110)
    return {
        "id": f"space-{i:03d}",
        "lat": maybe(round(12.9345 + rng.uniform(-0.05, 0.05), 3)),
        "lng": maybe(round(77.6197 + rng.uniform(-0.05, 0.05), 3)),
        "price_hourly": maybe(hourly),
        "price_daily": maybe(hourly * rng.randint(3, 8)),
        "free_from": maybe((start - timedelta(minutes=30 * rng.randint(-1, 6))).isoformat()),
        "free_until": maybe((end + timedelta(minutes=30 * rng.randint(-1, 6))).isoformat()),
        "has_conflict": rng.random() < 0.1,
        "is_covered": maybe(rng.random() < 0.5),
        "security_features": rng.sample(FEATURES, rng.randint(0, 5)),
        "owner_verified": rng.random() < 0.5,
        "rating_avg": round(rng.uniform(1, 5), 2) if count else None,
        "rating_count": count,
    }


def parse(c: dict) -> dict:
    return {**c, **{k: datetime.fromisoformat(c[k]) if c[k] else None for k in ("free_from", "free_until")}}


def main() -> None:
    cases = []
    for n in range(24):
        start = datetime(2026, 3, 2, 3, 30, tzinfo=timezone.utc) + timedelta(minutes=30 * rng.randint(0, 12))
        end = start + timedelta(minutes=30 * rng.randint(1, 14))
        request = {
            "destination": {"lat": 12.9345, "lng": 77.6197},
            "start": start.isoformat(),
            "end": end.isoformat(),
            "preference": ["best", "price", "nearest", "security"][n % 4],
            "weights": {"distance": 10, "price": 60, "availability": 5, "quality": 25} if n % 6 == 5 else None,
            "max_distance_km": rng.choice([None, 2, 3.5, 8]),
            "max_price_hourly": rng.choice([None, None, 60, 95]),
            "limit": 50,
            "candidates": [candidate(i, start, end) for i in range(30)],
        }
        expected = recommend(
            request["destination"], start, end, [parse(c) for c in request["candidates"]],
            preference=request["preference"], weights=request["weights"], max_distance_km=request["max_distance_km"],
            max_price_hourly=request["max_price_hourly"], limit=50,
        )
        expected.pop("compute_ms")
        cases.append({"request": request, "expected": expected})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(cases, indent=1, ensure_ascii=False))
    print(f"{len(cases)} cases, {sum(len(c['expected']['ranked']) for c in cases)} ranked results")


if __name__ == "__main__":
    main()
