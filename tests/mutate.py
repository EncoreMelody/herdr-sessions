"""Mutation test: break one condition of the mod at a time; a test must fail. Every file is restored.
Run in a clean checkout: python mutate.py   (Python 3.9 or later, Node 20 or later; a few minutes)"""
import os
import pathlib
import subprocess

T = pathlib.Path(__file__).resolve().parent
S = T.parent / "mods" / "sessions" / "main.js"
opn = T / "open-session.test.mjs"
MUT = [
    # Agent Sessions
    (S, "if (a.live && !s.live) return null;", "", [opn]),
    (S, 't.state !== "live" || ', "", [opn]),
    (S, "!(t.status || Date.now()", "!(true || Date.now()", [opn]),
    (S, "(t.created_ms ?? 0) < STARTING_MS", "(t.created_ms ?? 0) < 0", [opn]),
    (S, "label ? label === s.id : words.includes(s.id)", "label === s.id", [opn]),
    (S, "label ? label === s.id : words.includes(s.id)", "label === s.id || words.includes(s.id)", [opn]),
    (S, "words.includes(s.id)) return", "words.some((x) => x.includes(s.id))) return", [opn]),
    (S, "if (!label && t.status", "if (t.status", [opn]),
    (S, "&& samePath(pane.cwd, s.cwd)\n", "\n", [opn]),
    (S, "(pane.app === a.app || isAgent(t)) && ", "", [opn]),
    (S, "&& !this.sessions.some((o) => words.includes(o.id))", "", [opn]),
    (S, "maybe && !a.live ? { maybe } : null", "null", [opn]),
    (S, "open?.pane && (s.live || !open.focused)", "open?.pane", [opn]),
    (S, "open?.pane && (s.live || !open.focused)", "open?.pane && !open.focused", [opn]),
    (S, "if (open && !again)", "if (open)", [opn]),
    (S, "const again = this.notice === s.id;", "const again = this.notice !== \"\";", [opn]),
    (S, "    this.noticeText = \"\";\n    if (s.live) {", "    if (s.live) {", [opn]),
]
alive = killed = 0
for f, a, b, tests in MUT:
    raw = f.read_bytes()
    t = raw.decode("utf-8").replace("\r\n", "\n")
    assert t.count(a) == 1, (f.name, t.count(a), a)
    try:
        f.write_bytes(t.replace(a, b).encode("utf-8"))
        env = {**os.environ, "PS": os.environ.get("PS", "powershell.exe")}
        r = subprocess.run(["node", "--test", *map(str, tests)], capture_output=True, env=env, timeout=180)
    finally:
        f.write_bytes(raw)
    if r.returncode:
        killed += 1
    else:
        alive += 1
        print("SURVIVED", f.name, "|", a.strip()[:80], "->", b.strip()[:60])
print(f"mutants {killed + alive}: killed {killed}, survived {alive}")
