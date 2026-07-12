from typing import Literal

from pydantic import BaseModel, Field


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
    text: str | None = Field(default=None, max_length=1200)
    is_typing: bool | None = None


class ServerEvent(BaseModel):
    type: ServerEventType
    text: str | None = None
    client_id: str | None = None
    room_id: str | None = None
    partner_id: str | None = None
    is_typing: bool | None = None
