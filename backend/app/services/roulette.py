from __future__ import annotations

import asyncio
import secrets
from collections import deque
from dataclasses import dataclass

from fastapi import WebSocket

from app.core.config import get_settings
from app.schemas.events import ServerEvent
from app.services.rate_limit import MessageRateLimiter


@dataclass(slots=True)
class Room:
    id: str
    first_id: str
    second_id: str

    def partner_for(self, client_id: str) -> str | None:
        if client_id == self.first_id:
            return self.second_id
        if client_id == self.second_id:
            return self.first_id
        return None


class RouletteHub:
    def __init__(self) -> None:
        settings = get_settings()
        self._clients: dict[str, WebSocket] = {}
        self._rooms: dict[str, Room] = {}
        self._waiting: deque[str] = deque()
        self._lock = asyncio.Lock()
        self._max_length = settings.message_max_length
        self._rate_limiter = MessageRateLimiter(
            min_interval_ms=settings.message_min_interval_ms,
            burst_limit=settings.message_burst_limit,
            burst_window_ms=settings.message_burst_window_ms,
        )

    async def connect(self, websocket: WebSocket) -> str:
        await websocket.accept()
        client_id = secrets.token_urlsafe(8)

        async with self._lock:
            self._clients[client_id] = websocket
            events = [
                (
                    client_id,
                    ServerEvent(type="connected", client_id=client_id).model_dump(exclude_none=True),
                )
            ]
            events.extend(self._queue_or_pair_locked(client_id))

        await self._send_many(events)
        return client_id

    async def disconnect(self, client_id: str) -> None:
        async with self._lock:
            events = self._remove_client_locked(client_id)

        await self._send_many(events)

    async def skip(self, client_id: str) -> None:
        async with self._lock:
            events = self._leave_room_locked(client_id)
            events.extend(self._queue_or_pair_locked(client_id))

        await self._send_many(events)

    async def find(self, client_id: str) -> None:
        async with self._lock:
            events = self._queue_or_pair_locked(client_id)

        await self._send_many(events)

    async def relay_message(self, client_id: str, text: str) -> None:
        text = text.strip()
        if not text:
            return

        if len(text) > self._max_length:
            await self._send_many(
                [
                    (
                        client_id,
                        ServerEvent(
                            type="error",
                            text=f"Сообщение длиннее {self._max_length} символов.",
                        ).model_dump(exclude_none=True),
                    )
                ]
            )
            return

        rate_error = self._rate_limiter.check(client_id)
        if rate_error is not None:
            await self._send_many(
                [
                    (
                        client_id,
                        ServerEvent(type="error", text=rate_error).model_dump(exclude_none=True),
                    )
                ]
            )
            return

        async with self._lock:
            partner_id = self._partner_id_locked(client_id)
            if partner_id is None:
                events = [
                    (
                        client_id,
                        ServerEvent(
                            type="error",
                            text="Собеседник пока не найден.",
                        ).model_dump(exclude_none=True),
                    )
                ]
            else:
                self._rate_limiter.record(client_id)
                events = [
                    (
                        partner_id,
                        ServerEvent(type="message", text=text).model_dump(exclude_none=True),
                    )
                ]

        await self._send_many(events)

    async def relay_typing(self, client_id: str, is_typing: bool) -> None:
        async with self._lock:
            partner_id = self._partner_id_locked(client_id)
            events = []
            if partner_id is not None:
                events.append(
                    (
                        partner_id,
                        ServerEvent(type="typing", is_typing=is_typing).model_dump(
                            exclude_none=True
                        ),
                    )
                )

        await self._send_many(events)

    def _queue_or_pair_locked(self, client_id: str) -> list[tuple[str, dict]]:
        if client_id not in self._clients:
            return []

        if client_id in self._rooms:
            room = self._rooms[client_id]
            return [
                (
                    client_id,
                    ServerEvent(
                        type="matched",
                        room_id=room.id,
                        partner_id=room.partner_for(client_id),
                    ).model_dump(exclude_none=True),
                )
            ]

        partner_id = self._pop_waiting_partner_locked(client_id)
        if partner_id is None:
            if client_id not in self._waiting:
                self._waiting.append(client_id)
            return [(client_id, ServerEvent(type="searching").model_dump(exclude_none=True))]

        room = Room(
            id=secrets.token_urlsafe(10),
            first_id=partner_id,
            second_id=client_id,
        )
        self._rooms[partner_id] = room
        self._rooms[client_id] = room

        return [
            (
                partner_id,
                ServerEvent(
                    type="matched",
                    room_id=room.id,
                    partner_id=client_id,
                ).model_dump(exclude_none=True),
            ),
            (
                client_id,
                ServerEvent(
                    type="matched",
                    room_id=room.id,
                    partner_id=partner_id,
                ).model_dump(exclude_none=True),
            ),
        ]

    def _leave_room_locked(self, client_id: str) -> list[tuple[str, dict]]:
        room = self._rooms.pop(client_id, None)
        if room is None:
            self._remove_from_waiting_locked(client_id)
            return []

        partner_id = room.partner_for(client_id)
        if partner_id is None:
            return []

        self._rooms.pop(partner_id, None)

        events: list[tuple[str, dict]] = []
        if partner_id in self._clients:
            if partner_id not in self._waiting:
                self._waiting.append(partner_id)
            events.extend(
                [
                    (
                        partner_id,
                        ServerEvent(type="partner_left").model_dump(exclude_none=True),
                    ),
                    (
                        partner_id,
                        ServerEvent(type="searching").model_dump(exclude_none=True),
                    ),
                ]
            )

        return events

    def _remove_client_locked(self, client_id: str) -> list[tuple[str, dict]]:
        self._clients.pop(client_id, None)
        self._remove_from_waiting_locked(client_id)
        self._rate_limiter.forget(client_id)
        return self._leave_room_locked(client_id)

    def _partner_id_locked(self, client_id: str) -> str | None:
        room = self._rooms.get(client_id)
        if room is None:
            return None
        return room.partner_for(client_id)

    def _pop_waiting_partner_locked(self, client_id: str) -> str | None:
        while self._waiting:
            partner_id = self._waiting.popleft()
            if partner_id != client_id and partner_id in self._clients and partner_id not in self._rooms:
                return partner_id
        return None

    def _remove_from_waiting_locked(self, client_id: str) -> None:
        self._waiting = deque(waiting_id for waiting_id in self._waiting if waiting_id != client_id)

    async def _send_many(self, events: list[tuple[str, dict]]) -> None:
        for client_id, event in events:
            websocket = self._clients.get(client_id)
            if websocket is not None:
                await websocket.send_json(event)
