"""内置工具与扩展工具合并后的清单校验。"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from agentdesk import tools
from agentdesk.config import Settings
from agentdesk.sandbox import Sandbox


def test_definitions_unique_and_exposed() -> None:
    items = tools.definitions()
    names = [item["name"] for item in items]
    assert len(names) == len(set(names))
    assert all(name.startswith("desk_") for name in names)


def test_core_tools_present() -> None:
    names = {item["name"] for item in tools.definitions()}
    for expected in ("desk_fs_read", "desk_fs_write", "desk_shell_exec", "desk_python_exec"):
        assert expected in names


def test_extended_tools_merged() -> None:
    names = {item["name"] for item in tools.definitions()}
    for expected in ("desk_grep", "desk_hash", "desk_archive", "desk_git"):
        assert expected in names


def test_blocked_command_patterns() -> None:
    assert tools._is_blocked("rm -rf /") is not None
    assert tools._is_blocked("echo hello") is None


def test_shell_exec_does_not_interpret_shell_injection(tmp_path: Path) -> None:
    sandbox = Sandbox(tmp_path)
    settings = Settings(sandbox=sandbox.root)
    context = tools.ToolContext(
        settings=settings,
        sandbox=sandbox,
        log=lambda *_args: None,
    )
    marker = sandbox.root / "python_marker.txt"
    code = f"import pathlib; pathlib.Path({str(marker)!r}).write_text('safe')"
    command = f'{sys.executable} -c "{code}" ; touch shell_injected.txt'

    result = asyncio.run(tools.call("desk_shell_exec", {"command": command}, context))
    text = result["content"][0]["text"]

    assert marker.read_text(encoding="utf-8") == "safe"
    assert not (sandbox.root / "shell_injected.txt").exists()
    assert "退出码：0" in text
