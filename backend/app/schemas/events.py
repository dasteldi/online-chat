from typing import Literal

from pydantic import BaseModel, Field

from app.core.config import get_settings

_settings = get_settings()

ClientEventType = Literal["message", "typing", "skip", "find"]
ServerEventType = Literal[
    "connected",
    "searching",
    "matched",
    "message",
    "typing",
    "partner_left",
    "error",
]


class ClientEvent(BaseModel):
    type: ClientEventType
    text: str | None = Field(default=None, max_length=_settings.message_max_length)
    is_typing: bool | None = None


class ServerEvent(BaseModel):
    type: ServerEventType
    text: str | None = None
    client_id: str | None = None
    room_id: str | None = None
    partner_id: str | None = None
    is_typing: bool | None = None
