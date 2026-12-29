from datetime import datetime, timedelta, timezone

import pytest

from app.engine import CONFIG, haversine_km, normalise_weights, recommend

START = datetime(2026, 3, 2, 4, 0, tzinfo=timezone.utc)
END = START + timedelta(hours=3)
HERE = {"lat": 12.9345, "lng": 77.6197}


def space(id="a", **changes):
    base = {
        "id": id, "lat": 12.9345, "lng": 77.6297, "price_hourly": 40, "price_daily": 300,
        "free_from": START - timedelta(hours=2), "free_until": END + timedelta(hours=2), "has_conflict": False,
        "is_covered": True, "security_features": ["cctv"], "owner_verified": True, "rating_avg": 4.5, "rating_count": 10,
    }
    return {**base, **changes}


def run(*spaces, **options):
    return recommend(HERE, START, END, list(spaces), **options)


def test_every_profile_sums_to_one():
    for weights in CONFIG["profiles"].values():
        assert sum(weights.values()) == pytest.approx(1)


def test_initial_weights_match_the_specification():
    assert CONFIG["profiles"]["best"] == {"distance": 0.35, "price": 0.30, "availability": 0.20, "quality": 0.15}


def test_score_is_the_weighted_sum_of_components():
    result = run(space())
    item = result["ranked"][0]
    assert item["score"] == pytest.approx(sum(result["weights"][k] * v for k, v in item["components"].items()), abs=0.1)


def test_components_worked_by_hand():
    # 40 an hour against the default ceiling of 120 -> 66.7. Two free hours on both sides -> 100.
    # Quality: 0.45*30 + 0.25*((3.5*5+4.5*10)/15 - 1)/4*100 + 0.15*100 + 0.15*100 = 63.3
    c = run(space())["ranked"][0]["components"]
    assert c["price"] == 66.7 and c["availability"] == 100 and c["quality"] == 63.3


def test_all_scores_stay_between_0_and_100():
    crazy = [space(str(i), price_hourly=p, price_daily=p, security_features=["cctv"] * 9) for i, p in enumerate([1, 119, 500, 4000])]
    for item in run(*crazy)["ranked"]:
        assert all(0 <= v <= 100 for v in [item["score"], *item["components"].values()])


@pytest.mark.parametrize(
    ("change", "code"),
    [
        ({"free_from": START + timedelta(minutes=30)}, "time_not_covered"),
        ({"free_until": END - timedelta(minutes=1)}, "time_not_covered"),
        ({"free_from": None}, "closed"),
        ({"has_conflict": True}, "booked"),
        ({"lat": None}, "missing_location"),
        ({"lat": float("nan")}, "missing_location"),
        ({"lng": 500}, "missing_location"),
        ({"price_hourly": None}, "missing_price"),
        ({"price_hourly": 0}, "missing_price"),
        ({"lat": 13.2}, "too_far"),
    ],
)
def test_ineligible_spaces_are_left_out_with_a_reason(change, code):
    result = run(space(**change))
    assert result["ranked"] == [] and result["excluded"][0]["code"] == code


def test_price_limit():
    result = run(space("cheap", price_hourly=30), space("dear", price_hourly=61), max_price_hourly=60)
    assert [r["id"] for r in result["ranked"]] == ["cheap"]
    assert result["excluded"] == [{"id": "dear", "code": "over_budget", "reason": "Above your maximum price"}]


def test_daily_cap_lowers_the_effective_price():
    item = run(space(price_hourly=100, price_daily=150))["ranked"][0]
    assert item["total_price"] == 150 and item["effective_hourly"] == 50


def test_preferences_change_the_winner():
    near = space("near", lat=12.9350, lng=77.6200, price_hourly=90, price_daily=900, security_features=[], is_covered=False, owner_verified=False)
    cheap = space("cheap", lng=77.6480, price_hourly=12, security_features=[], is_covered=False, owner_verified=False)
    safe = space("safe", lng=77.6460, price_hourly=70, security_features=["cctv", "guard", "gated", "access_control", "lighting"])
    winner = {p: run(near, cheap, safe, preference=p)["ranked"][0]["id"] for p in ("nearest", "price", "security")}
    assert winner == {"nearest": "near", "price": "cheap", "security": "safe"}


def test_missing_rating_is_neutral_and_disclosed():
    unrated = run(space(rating_avg=None, rating_count=0))["ranked"][0]
    average = run(space(rating_avg=3.5, rating_count=50))["ranked"][0]
    assert unrated["components"]["quality"] == average["components"]["quality"]
    assert "No reviews yet, so a neutral rating was used" in unrated["cautions"]


def test_one_perfect_review_does_not_beat_many_good_ones():
    one = run(space(rating_avg=5, rating_count=1))["ranked"][0]["components"]["quality"]
    many = run(space(rating_avg=4.6, rating_count=60))["ranked"][0]["components"]["quality"]
    assert many > one


def test_ranking_does_not_depend_on_input_order():
    spaces = [space(str(i), lng=77.62 + i / 1000, price_hourly=30 + i % 3) for i in range(12)]
    assert run(*spaces, limit=12)["ranked"] == run(*reversed(spaces), limit=12)["ranked"]


def test_bad_weights_are_rejected():
    for bad in ({"distance": 0, "price": 0, "availability": 0, "quality": 0}, {"distance": -1, "price": 2, "availability": 0, "quality": 0}):
        with pytest.raises(ValueError):
            normalise_weights(bad)


def test_haversine_against_a_known_distance():
    # Bengaluru (12.9716, 77.5946) to Chennai (13.0827, 80.2707) is about 290 km.
    assert haversine_km(12.9716, 77.5946, 13.0827, 80.2707) == pytest.approx(290, abs=2)
