#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""12/15 交付备份：把仓库打成 zip。

排除：.git / .venv / venv / node_modules / __pycache__ / 缓存 / runtime/sessions /
voice/cache / 日志 / key*.txt / *.pyc / _backup_*。

默认输出到仓库**外面**：../diplomat_backup_1215.zip
    python scripts/backup_1215.py
    python scripts/backup_1215.py --out D:/backup/diplomat_backup_1215.zip
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXCLUDE_DIR_NAMES = {
    ".git", ".venv", "venv", "node_modules", "__pycache__", ".pytest_cache",
    ".mypy_cache", ".codeartsdoer", ".arts", "logs", "_backup",
}
EXCLUDE_PATH_PARTS = {
    ("voice", "cache"),
    ("runtime", "sessions"),
    ("Huawei", "runtime", "sessions"),
}
EXCLUDE_PREFIX = ("_backup",)
KEY_FILES = {"key.txt"}


def _skip_file(name: str) -> bool:
    if name in KEY_FILES or name.startswith("key") and name.endswith(".txt"):
        return True
    if name.endswith((".pyc", ".pyo")):
        return True
    return name.startswith("_backup")


def _skip_dir(rel: Path) -> bool:
    parts = tuple(rel.parts)
    if rel.name in EXCLUDE_DIR_NAMES:
        return True
    if rel.name.startswith(EXCLUDE_PREFIX):
        return True
    return any(parts[: len(part)] == part for part in EXCLUDE_PATH_PARTS)


def collect_files(root: Path) -> list[Path]:
    files: list[Path] = []
    for dirpath, dirnames, filenames in os.walk(root):
        current = Path(dirpath)
        rel_dir = current.relative_to(root)
        dirnames[:] = sorted(d for d in dirnames if not _skip_dir(rel_dir / d))
        for filename in sorted(filenames):
            if _skip_file(filename):
                continue
            files.append(current / filename)
    return files


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=str(ROOT.parent / "diplomat_backup_1215.zip"))
    args = parser.parse_args()

    output = Path(args.out).resolve()
    if ROOT in output.parents or output == ROOT:
        print("拒绝输出到仓库内部；请用仓库外的路径。", file=sys.stderr)
        return 2

    files = collect_files(ROOT)
    output.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for file in files:
            archive.write(file, file.relative_to(ROOT).as_posix())

    size = output.stat().st_size
    digest = sha256_of(output)
    sha_file = output.with_suffix(".sha256")
    sha_file.write_text(f"{digest}  {output.name}\n", encoding="utf-8")

    summary = {
        "output": str(output),
        "files": len(files),
        "size_bytes": size,
        "size_mb": round(size / 1024 / 1024, 2),
        "sha256": digest,
        "collected_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "sha_file": str(sha_file),
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
