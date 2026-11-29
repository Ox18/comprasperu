from pydantic import BaseModel, Field


class SummaryImageItem(BaseModel):
    title: str = Field(max_length=300)
    price: float = Field(gt=0)
    list_price: float = Field(gt=0)
    pct: int
    store: str = Field(max_length=60)
    image_url: str | None = Field(default=None, max_length=1000)


class SummaryImageRequest(BaseModel):
    """Lo manda jb-comprasperu-summary: el top ya ordenado."""
    title: str = Field(max_length=80)
    subtitle: str = Field(default="", max_length=120)
    items: list[SummaryImageItem] = Field(min_length=1, max_length=12)
