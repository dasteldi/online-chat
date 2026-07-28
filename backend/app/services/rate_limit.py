from __future__ import annotations

import time
from collections import defaultdict, deque


class MessageRateLimiter:
    """Sliding-window + min-interval guard for chat spam."""

    def __init__(
        self,
        *,
        min_interval_ms: int,
        burst_limit: int,
        burst_window_ms: int,
    ) -> None:
        self._min_interval = min_interval_ms / 1000
        self._burst_limit = burst_limit
        self._burst_window = burst_window_ms / 1000
        self._last_sent: dict[str, float] = {}
        self._history: dict[str, deque[float]] = defaultdict(deque)

    def check(self, client_id: str) -> str | None:
        now = time.monotonic()
        last = self._last_sent.get(client_id)
        if last is not None and now - last < self._min_interval:
            return "Слишком быстро. Подождите чуть-чуть."

        window = self._history[client_id]
        while window and now - window[0] > self._burst_window:
            window.popleft()

        if len(window) >= self._burst_limit:
            return "Слишком много сообщений. Сбавьте темп."

        return None

    def record(self, client_id: str) -> None:
        now = time.monotonic()
        self._last_sent[client_id] = now
        self._history[client_id].append(now)

    def forget(self, client_id: str) -> None:
        self._last_sent.pop(client_id, None)
        self._history.pop(client_id, None)
