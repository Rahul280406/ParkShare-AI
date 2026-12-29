"""HTTP API around the recommendation engine. Run: uvicorn app.main:app --port 8000"""

from __future__ import annotations

import hmac
import os
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import AwareDatetime, BaseModel, Field, model_validator

from .engine import CONFIG, recommend

app = FastAPI(
    title="ParkShare AI recommendation service",
    version=CONFIG["version"],
    description="Explainable weighted ranking of parking spaces. A formula, not a trained model.",
)


class Point(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class Weights(BaseModel):
    distance: float = Field(ge=0)
    price: float = Field(ge=0)
    availability: float = Field(ge=0)
    quality: float = Field(ge=0)


class Candidate(BaseModel):
    """Optional fields may be missing: the engine excludes or neutralises them."""

    id: str = Field(max_length=64)
    lat: float | None = None
    lng: float | None = None
    price_hourly: float | None = None
    price_daily: float | None = None
    free_from: AwareDatetime | None = None
    free_until: AwareDatetime | None = None
    has_conflict: bool = False
    is_covered: bool | None = None
    security_features: list[str] = Field(default_factory=list, max_length=20)
    owner_verified: bool = False
    rating_avg: float | None = Field(default=None, ge=1, le=5)
    rating_count: int = Field(default=0, ge=0)


class RecommendationRequest(BaseModel):
    destination: Point
    start: AwareDatetime
    end: AwareDatetime
    preference: Literal["best", "price", "nearest", "security"] = "best"
    weights: Weights | None = None
    max_distance_km: float | None = Field(default=None, gt=0, le=60)
    max_price_hourly: float | None = Field(default=None, gt=0)
    limit: int = Field(default=CONFIG["defaults"]["limit"], ge=1, le=100)
    candidates: list[Candidate] = Field(max_length=2000)

    @model_validator(mode="after")
    def check(self) -> "RecommendationRequest":
        if self.end <= self.start:
            raise ValueError("The end time must be after the start time.")
        if self.weights and sum(self.weights.model_dump().values()) <= 0:
            raise ValueError("At least one weight must be above zero.")
        return self


def check_token(authorization: Annotated[str | None, Header()] = None) -> None:
    """If RECOMMENDER_TOKEN is set, only the ParkShare server can call this API."""
    token = os.getenv("RECOMMENDER_TOKEN")
    if token and not hmac.compare_digest((authorization or "").encode(), f"Bearer {token}".encode()):
        raise HTTPException(status_code=401, detail="Invalid service token")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": CONFIG["version"]}


@app.get("/v1/profiles")
def profiles() -> dict:
    return CONFIG["profiles"]


@app.post("/v1/recommendations", dependencies=[Depends(check_token)])
def create_recommendations(body: RecommendationRequest) -> dict:
    data = body.model_dump()
    return recommend(
        data["destination"],
        data["start"],
        data["end"],
        data["candidates"],
        preference=body.preference,
        weights=data["weights"],
        max_distance_km=body.max_distance_km,
        max_price_hourly=body.max_price_hourly,
        limit=body.limit,
    )
