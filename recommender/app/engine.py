"""ParkShare weighted recommendation algorithm (main implementation).

This is an explainable multi-criteria formula. It is NOT machine learning:
nothing is trained and nothing is predicted.

    score = w_distance * D + w_price * P + w_availability * A + w_quality * Q

D, P, A and Q are each normalised to 0..100 and the weights always sum to 1.
The numbers live in recommender/config.json, shared with the TypeScript copy.
"""

from __future__ import annotations

import json
import math
import time
from datetime import datetime
from pathlib import Path
from typing import Any

CONFIG: dict[str, Any] = json.loads((Path(__file__).parent.parent / "config.json").read_text())
PARTS = ("distance", "price", "availability", "quality")
LABELS = {
    "cctv": "CCTV",
    "guard": "security guard",
    "gated": "gated entry",
    "lighting": "good lighting",
    "access_control": "access control",
}


def clamp(value: float) -> float:
    return min(100.0, max(0.0, value))


def round_half_up(value: float, digits: int = 1) -> float:
    """Round like JavaScript does, so both engines print the same numbers."""
    scale = 10**digits
    return math.floor((value + 2.220446049250313e-16) * scale + 0.5) / scale


def is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle (straight-line) distance. It is not a driving distance."""
    a = (
        math.sin(math.radians(lat2 - lat1) / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    )
    return 2 * 6371.0088 * math.asin(min(1.0, math.sqrt(a)))


def normalise_weights(weights: dict[str, float]) -> dict[str, float]:
    if any(weights[k] < 0 for k in PARTS) or sum(weights[k] for k in PARTS) <= 0:
        raise ValueError("Weights must be zero or more, and not all zero.")
    total = sum(weights[k] for k in PARTS)
    return {k: weights[k] / total for k in PARTS}


def minutes_between(a: datetime, b: datetime) -> float:
    return (b - a).total_seconds() / 60


def quality_score(c: dict[str, Any]) -> tuple[float, list[str]]:
    q = CONFIG["quality"]
    cautions: list[str] = []
    security = clamp(sum(q["security_points"].get(f, 0) for f in c.get("security_features") or []))
    # A few reviews are weak evidence, so the average is pulled towards a neutral
    # 3.5 until enough reviews exist. With no reviews it is exactly 3.5.
    average = c.get("rating_avg")
    count = max(0, c.get("rating_count") or 0) if is_number(average) else 0
    prior, strength = q["rating_prior_mean"], q["rating_prior_weight"]
    mean = (prior * strength + (average or 0) * count) / (strength + count)
    if count == 0:
        cautions.append("No reviews yet, so a neutral rating was used")
    if c.get("is_covered") is None:
        cautions.append("Covered or open parking is not stated")
    covered = 50 if c.get("is_covered") is None else (100 if c["is_covered"] else 0)
    verified = 100 if c.get("owner_verified") else 0
    parts = q["parts"]
    score = (
        parts["security"] * security
        + parts["rating"] * clamp((mean - 1) / 4 * 100)
        + parts["covered"] * covered
        + parts["verified"] * verified
    )
    return clamp(score), cautions


def join_words(words: list[str]) -> str:
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def exclusion(c: dict[str, Any], start: datetime, end: datetime) -> tuple[str, str] | None:
    """Reasons a space cannot be recommended, before any scoring."""
    lat, lng = c.get("lat"), c.get("lng")
    if not is_number(lat) or not is_number(lng) or abs(lat) > 90 or abs(lng) > 180:
        return "missing_location", "The location is missing"
    hourly, daily = c.get("price_hourly"), c.get("price_daily")
    if not is_number(hourly) or not is_number(daily) or hourly <= 0 or daily <= 0:
        return "missing_price", "The price is missing"
    if c.get("has_conflict"):
        return "booked", "Already booked for part of this time"
    if not c.get("free_from") or not c.get("free_until"):
        return "closed", "Not open on this day"
    if minutes_between(c["free_from"], start) < 0 or minutes_between(end, c["free_until"]) < 0:
        return "time_not_covered", "Not open for the complete time"
    return None


def recommend(
    destination: dict[str, float],
    start: datetime,
    end: datetime,
    candidates: list[dict[str, Any]],
    *,
    preference: str = "best",
    weights: dict[str, float] | None = None,
    max_distance_km: float | None = None,
    max_price_hourly: float | None = None,
    limit: int | None = None,
) -> dict[str, Any]:
    started = time.perf_counter()
    w = normalise_weights(weights or CONFIG["profiles"][preference])
    max_km = max_distance_km or CONFIG["defaults"]["max_distance_km"]
    ceiling = max_price_hourly or CONFIG["defaults"]["price_ceiling_hourly"]
    minutes = minutes_between(start, end)
    if minutes <= 0:
        raise ValueError("The end time must be after the start time.")
    hours = minutes / 60
    base, buffer = CONFIG["availability"]["base"], CONFIG["availability"]["buffer_minutes"]

    ranked: list[tuple[tuple, dict[str, Any]]] = []
    excluded: list[dict[str, str]] = []

    for c in candidates:
        # Step 1: eligibility. Incomplete data is left out instead of guessed.
        problem = exclusion(c, start, end)
        if problem is None:
            distance = haversine_km(destination["lat"], destination["lng"], c["lat"], c["lng"])
            total = min(c["price_hourly"] * hours, c["price_daily"])
            hourly = total / hours
            if distance > max_km:
                problem = "too_far", "Farther than your maximum distance"
            elif max_price_hourly is not None and hourly > max_price_hourly:
                problem = "over_budget", "Above your maximum price"
        if problem:
            excluded.append({"id": c["id"], "code": problem[0], "reason": problem[1]})
            continue

        # Step 2: every criterion becomes a score from 0 to 100.
        before = minutes_between(c["free_from"], start)
        after = minutes_between(end, c["free_until"])
        quality, cautions = quality_score(c)
        components = {
            "distance": clamp(100 * (1 - distance / max_km)),
            "price": clamp(100 * (1 - hourly / ceiling)),
            # Eligible spaces start at 60. Spare time before and after earns the
            # rest, because it protects against arriving early or leaving late.
            "availability": clamp(base + (100 - base) * (min(before, buffer) + min(after, buffer)) / (2 * buffer)),
            "quality": quality,
        }

        # Step 3: weighted sum. Contributions show how each part built the score.
        contributions = {k: w[k] * components[k] for k in PARTS}
        raw = sum(contributions[k] for k in PARTS)

        # Step 4: explain it in words.
        where = f"{int(round_half_up(distance * 100, 0)) * 10} m" if distance < 1 else f"{distance:.1f} km"
        reasons = [f"{where} from your destination in a straight line"]
        price_text = f"₹{int(round_half_up(hourly, 0))} an hour"
        if max_price_hourly is not None and components["price"] >= 1:
            reasons.append(f"{price_text}, {int(round_half_up(components['price'], 0))}% under your limit")
        else:
            reasons.append(f"{price_text} for this booking")
        if c["price_daily"] < c["price_hourly"] * hours:
            reasons.append("The daily price cap lowers the total")
        if before >= buffer and after >= buffer:
            reasons.append("Free for at least an hour before and after your booking")
        elif before > 0 or after > 0:
            reasons.append("Open for your complete time, with a little to spare")
        else:
            reasons.append("Open for exactly the time you need")
        strengths = [LABELS[f] for f in c.get("security_features") or [] if f in LABELS]
        if strengths:
            reasons.append(f"Has {join_words(strengths)}")
        if c.get("owner_verified"):
            reasons.append("Verified owner")

        item = {
            "id": c["id"],
            "score": round_half_up(raw),
            "components": {k: round_half_up(components[k]) for k in PARTS},
            "contributions": {k: round_half_up(contributions[k]) for k in PARTS},
            "distance_km": round_half_up(distance, 3),
            "total_price": round_half_up(total, 2),
            "effective_hourly": round_half_up(hourly, 2),
            "reasons": reasons,
            "cautions": cautions,
        }
        ranked.append(((-raw, item["distance_km"], item["total_price"], c["id"]), item))

    # Step 5: rank. Ties are settled by distance, then price, then id, so the
    # same request always returns the same order.
    ranked.sort(key=lambda pair: pair[0])
    return {
        "version": CONFIG["version"],
        "weights": w,
        "ranked": [item for _, item in ranked[: limit or CONFIG["defaults"]["limit"]]],
        "excluded": excluded,
        "compute_ms": round_half_up((time.perf_counter() - started) * 1000, 3),
    }
