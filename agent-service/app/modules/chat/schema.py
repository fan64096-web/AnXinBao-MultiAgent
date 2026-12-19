from uuid import UUID
from typing import Any
from pydantic import Field

from app.common.shemas import BaseSchema


class ChatRequest(BaseSchema):
    thread_id:UUID
    message: str | None = Field(default=None, min_length=1)
    decision: dict[str, Any] | None = None
