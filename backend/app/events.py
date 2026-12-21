"""In-process event bus. The job runner publishes here; the SSE stream (phase 8) forwards events to browsers.

    bus.publish("job", {...})          from any thread
    q = bus.subscribe(); q.get()      each subscriber gets its own queue of (kind, data)
"""
from __future__ import annotations

import queue
import threading
from typing import Any

MAX_QUEUED = 1000   # a subscriber that stops reading loses its oldest events, never blocks the runner


class EventBus:
    def __init__(self):
        self._subscribers: list[queue.Queue] = []
        self._lock = threading.Lock()

    def subscribe(self) -> queue.Queue:
        q: queue.Queue = queue.Queue(maxsize=MAX_QUEUED)
        with self._lock:
            self._subscribers.append(q)
        return q

    def unsubscribe(self, q: queue.Queue) -> None:
        with self._lock:
            if q in self._subscribers:
                self._subscribers.remove(q)

    def publish(self, kind: str, data: Any) -> None:
        with self._lock:
            subscribers = list(self._subscribers)
        for q in subscribers:
            try:
                q.put_nowait((kind, data))
            except queue.Full:
                try:
                    q.get_nowait()
                    q.put_nowait((kind, data))
                except (queue.Empty, queue.Full):
                    pass
