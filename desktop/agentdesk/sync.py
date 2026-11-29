"""局域网对话同步：桌面端做中转，同一令牌的设备共享一份会话快照。

设计上有意做得很薄——服务端只保存「每个会话最后一次写入」的快照与版本号，
不做字段级合并。合并放在网页端：那里才知道消息的分支结构、流式状态与墓碑，
也只有那里能安全地写回 IndexedDB。

协议（JSON-RPC，和 tools/* 共用一条连接）：

- ``sync/join``  → {version, changes, peers}
- ``sync/push``  {changes: [{id, updatedAt, deleted, session}]} → {version, accepted}
- ``sync/pull``  {since} → {version, changes, peers}
- ``sync/leave`` → {}

任一设备写入后，服务端向其余连接推送 ``sync/update`` 通知（无 id），
对方收到后按自己的 since 拉取增量。
"""

from __future__ import annotations

import asyncio
import json
import time
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:  # 只用于类型标注，导入本模块不依赖 websockets
    from websockets.asyncio.server import ServerConnection
else:  # pragma: no cover - 运行时不关心具体类型
    ServerConnection = Any

# 单个会话快照上限：超过这个体积多半是工具图片，同步意义不大，直接拒绝
MAX_SESSION_BYTES = 3 * 1024 * 1024
# 一次 push 最多带多少条，防止误触发时把整库推上去
MAX_BATCH = 200


@dataclass
class Record:
    """一个会话的当前快照。updated_at 是写入方给的毫秒时间戳。"""

    updated_at: float
    deleted: bool
    session: dict[str, Any] | None
    rev: int


class SyncHub:
    def __init__(self) -> None:
        self.version = 0
        self.records: dict[str, Record] = {}
        self.peers: dict[int, dict[str, Any]] = {}
        self.connections: dict[int, ServerConnection] = {}
        self._next_peer = 1
        self._lock = asyncio.Lock()

    # ---------- 连接 ----------

    async def join(self, connection: ServerConnection, name: str) -> dict[str, Any]:
        peer_id = id(connection)
        async with self._lock:
            if peer_id not in self.peers:
                self.peers[peer_id] = {
                    "id": self._next_peer,
                    "name": name or f"device-{self._next_peer}",
                    "since": time.strftime("%H:%M:%S"),
                }
                self._next_peer += 1
            self.connections[peer_id] = connection
            return {
                "version": self.version,
                "changes": self._changes_since(0),
                "peers": self._peer_list(),
            }

    def leave(self, connection: ServerConnection) -> None:
        peer_id = id(connection)
        self.peers.pop(peer_id, None)
        self.connections.pop(peer_id, None)

    def _peer_list(self) -> list[dict[str, Any]]:
        return [dict(item) for item in self.peers.values()]

    # ---------- 读写 ----------

    def _changes_since(self, since: int) -> list[dict[str, Any]]:
        return [
            {
                "id": session_id,
                "updatedAt": record.updated_at,
                "deleted": record.deleted,
                "session": record.session,
            }
            for session_id, record in self.records.items()
            if record.rev > since
        ]

    def pull(self, since: int) -> dict[str, Any]:
        return {
            "version": self.version,
            "changes": self._changes_since(since),
            "peers": self._peer_list(),
        }

    async def push(
        self, changes: list[dict[str, Any]], origin: ServerConnection
    ) -> dict[str, Any]:
        accepted: list[str] = []
        dropped: list[str] = []
        if not isinstance(changes, list):
            return {"version": self.version, "accepted": [], "dropped": []}
        async with self._lock:
            for item in changes[:MAX_BATCH]:
                if not isinstance(item, dict):
                    continue
                session_id = item.get("id")
                if not isinstance(session_id, str) or not session_id:
                    continue
                try:
                    updated_at = float(item.get("updatedAt") or 0)
                except (TypeError, ValueError):
                    continue
                deleted = item.get("deleted") is True
                session = item.get("session")
                if not deleted and not isinstance(session, dict):
                    continue
                if session is not None and len(str(session)) > MAX_SESSION_BYTES:
                    dropped.append(session_id)
                    continue
                current = self.records.get(session_id)
                # 同一毫秒的重复推送不覆盖：后到的内容可能是半成品
                if current is not None and updated_at <= current.updated_at:
                    continue
                self.version += 1
                self.records[session_id] = Record(
                    updated_at=updated_at,
                    deleted=deleted,
                    session=None if deleted else session,
                    rev=self.version,
                )
                accepted.append(session_id)
        if accepted:
            await self.broadcast(
                {"jsonrpc": "2.0", "method": "sync/update", "params": {"version": self.version}},
                exclude=id(origin),
            )
        return {"version": self.version, "accepted": accepted, "dropped": dropped}

    async def broadcast(self, message: dict[str, Any], exclude: int | None = None) -> None:
        payload = json.dumps(message, ensure_ascii=False)
        for peer_id, connection in list(self.connections.items()):
            if peer_id == exclude:
                continue
            try:
                await connection.send(payload)
            except Exception:  # noqa: BLE001 - 掉线的连接下一轮会自己清理
                self.leave(connection)
