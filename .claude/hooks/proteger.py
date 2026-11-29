#!/usr/bin/env python3
"""Hook PreToolUse: frena antes de que pase lo que este repo no permite. Sale con 2 y un motivo para bloquear."""
import json
import re
import subprocess
import sys
from pathlib import Path

data = json.load(sys.stdin)
tool = data.get("tool_name", "")
inp = data.get("tool_input", {}) or {}


def block(why: str) -> None:
    print(why, file=sys.stderr)
    sys.exit(2)


if tool == "Bash":
    cmd = inp.get("command", "")
    # Los archivos del agente (CLAUDE.md, .claude/) sí se pueden nombrar; lo prohibido es firmar con el asistente.
    msg = re.sub(r"CLAUDE\.md|\.claude/|CLAUDE_PROJECT_DIR", "", cmd)
    if re.search(r"\bgit\s+commit\b", cmd) and re.search(r"co-authored-by|generated with|claude", msg, re.I):
        block("Commits sin Co-Authored-By ni firmas o menciones del asistente.")
    if re.search(r"\bgh\s+pr\s+(create|edit)\b", cmd) and re.search(r"generated with|co-authored-by|claude", msg, re.I):
        block("PRs sin firmas ni menciones del asistente.")
    if re.search(r"\bgit\s+push\b.*\b(origin\s+)?(master|main)\b", cmd) or re.search(r"\bgit\s+push\b.*(--force|\s-f\b)", cmd):
        block("Nada directo a master ni force-push: todo por PR.")
    if re.search(r"\bgit\s+commit\b", cmd):
        branch = subprocess.run(["git", "branch", "--show-current"], capture_output=True, text=True).stdout.strip()
        if branch in ("master", "main"):
            block("Estás en master: crea una rama feat/, fix/, ci/ o chore/ antes de hacer commit.")
    if re.search(r"\b(cat|less|more|head|tail|bat|grep)\b[^|;&]*(\.dev\.vars|compras-peru/[^ ]*\.env|\.env\b)", cmd):
        block("No mostrar secretos: cárgalos con `set -a; . archivo; set +a` dentro del comando.")
    if re.search(r"SEND_MODE[\"']?\s*[:=]\s*[\"']?telegram", cmd):
        block("Pasar a Telegram real necesita el «arranca» de Wilmer.")

if tool in ("Edit", "Write", "MultiEdit"):
    path = Path(inp.get("file_path", ""))
    # Un changeset ya aplicado no se edita (cambia su checksum); solo 004-funciones es runOnChange.
    if path.parent.name == "sql" and path.parent.parent.name == "db-core-comprasperu" and path.exists() \
            and path.name != "004-funciones.sql":
        tracked = subprocess.run(["git", "cat-file", "-e", f"origin/master:db-core-comprasperu/sql/{path.name}"],
                                 capture_output=True, cwd=path.parent).returncode == 0
        if tracked:
            block(f"{path.name} ya está en master (aplicado en Supabase): crea un archivo sql nuevo.")
    text = str(inp.get("content", "")) + str(inp.get("new_string", ""))
    if re.search(r"postgres(ql)?://[^:\s]+:[^@\s]{6,}@", text) or re.search(r"\b\d{8,10}:AA[\w-]{30,}\b", text):
        block("Ese contenido trae una clave (conexión a base o token de Telegram): usa variables de entorno.")
    if 'SEND_MODE": "telegram"' in text.replace("'", '"'):
        block("Pasar a Telegram real necesita el «arranca» de Wilmer.")

sys.exit(0)
