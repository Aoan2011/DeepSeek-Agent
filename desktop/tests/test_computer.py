from types import SimpleNamespace

import pytest

from agentdesk import computer


def test_run_rejects_executable_outside_allowlist() -> None:
    with pytest.raises(computer.ComputerError, match="不允许执行命令"):
        computer._run(["sh", "-c", "echo unsafe"])


def test_run_executes_without_shell(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = {}

    def fake_run(cmd, **kwargs):
        calls["cmd"] = cmd
        calls["kwargs"] = kwargs
        return SimpleNamespace(returncode=0, stdout="ok", stderr="")

    monkeypatch.setattr(computer.subprocess, "run", fake_run)

    assert computer._run(["osascript", "-e", "return \"ok\""]) == "ok"
    assert calls["cmd"][0] == "osascript"
    assert calls["kwargs"]["shell"] is False


def test_applescript_string_escapes_quotes_and_backslashes() -> None:
    assert computer._applescript_string('a"b\\c') == 'a\\"b\\\\c'
