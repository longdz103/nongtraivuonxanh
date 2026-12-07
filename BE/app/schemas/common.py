"""Schema dùng chung. JSON dùng camelCase giống FE (alias_generator), Python dùng snake_case."""

from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

T = TypeVar("T")


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class Page(CamelModel, Generic[T]):
    """Khớp FE models/common.ts → Paged<T>."""

    items: list[T]
    total: int
    page: int = 1
    page_size: int = 20


class ErrorBody(CamelModel):
    code: str
    message: str
    field_errors: dict[str, str] | None = None
    trace_id: str


class Ok(CamelModel):
    ok: bool = True
    message: str | None = None
