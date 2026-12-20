from typing import Any

from pydantic import BaseModel


class HistoryDetails(BaseModel):
    """What the repair page saves for one photograph. All parts are optional
    because a run can stop half way (the photo is still worth keeping)."""

    analysis: dict[str, Any] | None = None
    plan: dict[str, Any] | None = None
    prices: dict[str, Any] | None = None
    costs: dict[str, Any] | None = None
    geometry: dict[str, Any] | None = None
    location: str | None = None
