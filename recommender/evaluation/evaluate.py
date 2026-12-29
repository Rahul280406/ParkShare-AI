"""Compares the recommender with nearest-parking baselines and measures its speed.

Run from recommender/:  python -m evaluation.evaluate
Writes docs/evaluation/recommender-results.md, .json and scenarios.csv.

Data: the 40 DEMO listings in db/seed/spaces.json and SIMULATED requests and
bookings from a fixed random seed. The numbers describe this simulation, not
real drivers in Bengaluru.
"""

from __future__ import annotations

import json
import platform
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from app.engine import CONFIG, exclusion, haversine_km, recommend

ROOT = Path(__file__).parents[2]
OUT = ROOT / "docs/evaluation"
IST = timezone(timedelta(hours=5, minutes=30))
SEED, REQUESTS, MAX_KM = 2026, 1000, 5.0
VEHICLE = {"b": "two_wheeler", "c": "car", "s": "suv", "v": "van"}
rng = np.random.default_rng(SEED)


def load_spaces() -> list[dict]:
    spaces = []
    for i, r in enumerate(json.loads((ROOT / "db/seed/spaces.json").read_text())):
        days = {"wd": {0, 1, 2, 3, 4}, "we": {5, 6}, "all": set(range(7))}
        prefix = "all" if r[12].startswith("all") else r[12][:2]
        opens, closes = map(int, r[12][len(prefix):].split("-"))
        count = int(rng.integers(0, 25))
        spaces.append({
            "id": f"{i:02d}", "lat": round(r[2], 3), "lng": round(r[3], 3), "vehicles": {VEHICLE[v] for v in r[5].split(",")},
            "is_covered": r[6] == "1", "security_features": r[7].split(",") if r[7] else [], "price_hourly": r[9], "price_daily": r[10],
            "owner_verified": bool(rng.random() < 0.6), "rating_count": count,
            "rating_avg": round(float(np.clip(rng.normal(4.2, 0.4), 1, 5)), 2) if count else None,
            "days": days[prefix], "opens": opens, "closes": closes,
        })
    return spaces


def make_request(spaces: list[dict]) -> dict:
    """A driver heading somewhere near a listed locality, on a random day."""
    anchor = spaces[rng.integers(len(spaces))]
    day = datetime(2026, 3, 2, tzinfo=IST) + timedelta(days=int(rng.integers(0, 28)))
    start = day + timedelta(minutes=30 * int(rng.integers(14, 38)))  # 7 AM to 7 PM
    end = min(start + timedelta(minutes=30 * int(rng.integers(2, 17))), day + timedelta(days=1))
    return {"lat": anchor["lat"] + rng.normal(0, 0.008), "lng": anchor["lng"] + rng.normal(0, 0.008), "day": day, "start": start, "end": end,
            "vehicle": str(rng.choice(["car", "car", "car", "suv", "two_wheeler"]))}


def candidates_for(req: dict, spaces: list[dict]) -> list[dict]:
    """What search_spaces() returns: the free gap around the request on that day."""
    out = []
    for s in spaces:
        if req["vehicle"] not in s["vehicles"]:
            continue
        c = {**s, "free_from": None, "free_until": None, "has_conflict": False}
        if req["day"].weekday() in s["days"]:
            opens, closes = req["day"] + timedelta(hours=s["opens"]), req["day"] + timedelta(hours=s["closes"])
            c["free_from"], c["free_until"] = opens, closes
            if rng.random() < 0.35:  # one simulated existing booking that day
                b0 = opens + timedelta(hours=int(rng.integers(0, max(1, s["closes"] - s["opens"] - 1))))
                b1 = min(b0 + timedelta(hours=int(rng.integers(1, 6))), closes)
                c["has_conflict"] = req["start"] < b1 and req["end"] > b0
                if b1 <= req["start"]:
                    c["free_from"] = max(opens, b1)
                if b0 >= req["end"]:
                    c["free_until"] = min(closes, b0)
        c["distance"] = haversine_km(req["lat"], req["lng"], c["lat"], c["lng"])
        if c["distance"] <= MAX_KM:
            out.append(c)
    return out


def describe(c: dict, req: dict) -> dict:
    hours = (req["end"] - req["start"]).total_seconds() / 3600
    points = CONFIG["quality"]["security_points"]
    return {"usable": exclusion(c, req["start"], req["end"]) is None, "distance_km": c["distance"],
            "price_per_hour": min(c["price_hourly"] * hours, c["price_daily"]) / hours,
            "security_points": sum(points[f] for f in c["security_features"]), "covered": c["is_covered"]}


def compare(spaces: list[dict]) -> tuple[pd.DataFrame, dict]:
    rows, counts = [], {"requests": REQUESTS, "no_candidate_nearby": 0, "no_usable_space": 0, "compared": 0, "choice_of_two_or_more": 0}
    for n in range(REQUESTS):
        req = make_request(spaces)
        options = sorted(candidates_for(req, spaces), key=lambda c: c["distance"])
        if not options:
            counts["no_candidate_nearby"] += 1
            continue
        usable = [c for c in options if exclusion(c, req["start"], req["end"]) is None]
        if not usable:
            counts["no_usable_space"] += 1
            continue
        counts["compared"] += 1
        counts["choice_of_two_or_more"] += len(usable) > 1
        by_id = {c["id"]: c for c in options}
        score = {r["id"]: r["score"] for r in recommend(req, req["start"], req["end"], options, max_distance_km=MAX_KM, limit=100)["ranked"]}
        picks = {"Nearest (ignores time)": options[0], "Nearest that is free": usable[0]}
        for key, label in (("best", "ParkShare: best overall"), ("nearest", "ParkShare: nearest"), ("price", "ParkShare: lowest price"), ("security", "ParkShare: better security")):
            picks[label] = by_id[recommend(req, req["start"], req["end"], options, preference=key, max_distance_km=MAX_KM)["ranked"][0]["id"]]
        for method, c in picks.items():
            rows.append({"request": n, "method": method, "space": c["id"], **describe(c, req), "best_overall_score": score.get(c["id"], 0.0)})
    return pd.DataFrame(rows), counts


def speed(spaces: list[dict]) -> pd.DataFrame:
    rows = []
    for size in (40, 200, 1000, 5000):
        pool = [{**spaces[i % len(spaces)], "id": str(i)} for i in range(size)]
        times = []
        for _ in range(60 if size < 5000 else 25):
            req = make_request(spaces)
            batch = [{**c, "free_from": req["day"], "free_until": req["day"] + timedelta(days=1)} for c in pool]
            t = time.perf_counter()
            recommend(req, req["start"], req["end"], batch, max_distance_km=60)
            times.append((time.perf_counter() - t) * 1000)
        rows.append({"candidates": size, "runs": len(times), "mean_ms": np.mean(times), "median_ms": np.median(times), "p95_ms": np.percentile(times, 95)})
    return pd.DataFrame(rows)


def table(df: pd.DataFrame, formats: dict[str, str]) -> str:
    head = "| " + " | ".join(df.columns) + " |\n|" + "---|" * len(df.columns)
    return head + "\n" + "\n".join("| " + " | ".join(format(v, formats.get(c, "")) for c, v in row.items()) + " |" for row in df.to_dict("records"))


def main() -> None:
    spaces = load_spaces()
    rows, counts = compare(spaces)
    order = list(dict.fromkeys(rows["method"]))
    g = rows.groupby("method")
    summary = pd.DataFrame({
        "Method": order,
        "Usable (%)": [100 * g.get_group(m)["usable"].mean() for m in order],
        "Avg distance (km)": [g.get_group(m)["distance_km"].mean() for m in order],
        "Avg price (Rs/hour)": [g.get_group(m)["price_per_hour"].mean() for m in order],
        "Avg security points (0-100)": [g.get_group(m)["security_points"].mean() for m in order],
        "Covered (%)": [100 * g.get_group(m)["covered"].mean() for m in order],
        "Avg best-overall score*": [g.get_group(m)["best_overall_score"].mean() for m in order],
    })
    base, best = (rows[rows.method == m].set_index("request") for m in ("Nearest that is free", "ParkShare: best overall"))
    diff = {k: (best[k] - base[k]).to_numpy(float) for k in ("distance_km", "price_per_hour", "security_points")}
    boot = np.random.default_rng(SEED)
    paired = pd.DataFrame([{
        "Difference (best overall minus nearest free)": label, "Mean": d.mean(),
        "95% interval": "{:.2f} to {:.2f}".format(*np.percentile([boot.choice(d, d.size).mean() for _ in range(2000)], [2.5, 97.5])),
    } for label, d in (("Distance (km)", diff["distance_km"]), ("Price (Rs/hour)", diff["price_per_hour"]), ("Security points", diff["security_points"]))])
    same = 100 * (best["space"] == base["space"]).mean()
    timing = speed(spaces)

    OUT.mkdir(parents=True, exist_ok=True)
    rows.round(4).to_csv(OUT / "scenarios.csv", index=False)
    (OUT / "recommender-results.json").write_text(json.dumps({
        "seed": SEED, "algorithm_version": CONFIG["version"], "counts": counts, "same_pick_percent": round(same, 1),
        "summary": summary.round(3).to_dict("records"), "paired": paired.round(3).to_dict("records"), "speed": timing.round(3).to_dict("records")}, indent=2))
    (OUT / "recommender-results.md").write_text(f"""# Recommender evaluation

Generated by `python -m evaluation.evaluate` (seed {SEED}, algorithm {CONFIG["version"]}, Python {platform.python_version()}). Do not edit by hand.

**Data:** the 40 demo listings with {counts["requests"]} simulated requests and simulated existing bookings. This is a simulation, not field data.
{counts["no_candidate_nearby"]} requests had no space within {MAX_KM:g} km for that vehicle and {counts["no_usable_space"]} had none free for the whole time. The other {counts["compared"]} are compared below; {counts["choice_of_two_or_more"]} of them had at least two usable spaces.

## First choice of each method

{table(summary, {"Usable (%)": ".1f", "Avg distance (km)": ".2f", "Avg price (Rs/hour)": ".1f", "Avg security points (0-100)": ".1f", "Covered (%)": ".1f", "Avg best-overall score*": ".1f"})}

\\* ParkShare optimises this score, so it wins on it by definition. It shows the size of the gap, and is not independent evidence. Unusable picks count as 0.

## ParkShare compared with the nearest free space

{table(paired, {"Mean": ".2f"})}

Both methods chose the same space in {same:.1f}% of the requests. Intervals are bootstrap intervals over the simulated requests.

## Computation time (Python engine, without network or database)

{table(timing, {"mean_ms": ".2f", "median_ms": ".2f", "p95_ms": ".2f"})}
""")
    print((OUT / "recommender-results.md").read_text())


if __name__ == "__main__":
    main()
