from uuid import UUID
from pydantic import Field

from app.common.shemas import BaseSchema


class ChatRequest(BaseSchema):
    thread_id:UUID
    message: str = Field(min_length=1)
