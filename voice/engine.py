# -*- coding: utf-8 -*-
"""Diplomat 独立语音包 · 合成引擎（Windows SAPI，离线、免 Key、免联网）

设计要点
--------
1. 只依赖 Windows 自带的 SAPI5（SpVoice + SpFileStream），不装任何第三方包。
2. SAPI 的 SpFileStream 打开**中文路径**会失败（0x80045040），所以先合成到
   系统临时目录（ASCII 路径），再把字节复制回 cache/。
3. 结果按 (text, voice, rate, pitch) 做 SHA1 缓存，同一句只合成一次。
"""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CACHE_DIR = ROOT / "cache"
PACK_DIR = ROOT / "pack"
SYNTH_PS1 = ROOT / "synth.ps1"

POWERSHELL = Path(r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe")

# 音色预设：SAPI 只有 Huihui 一个中文女声；美方用更低的语速 + 音高区分。
VOICE_PRESETS = {
    "cn": {"voice": "Microsoft Huihui Desktop", "rate": 0, "pitch": 0},
    "us": {"voice": "Microsoft Huihui Desktop", "rate": -2, "pitch": -3},
}

DEFAULT_TIMEOUT = 30


class TTSError(RuntimeError):
    pass


def _ensure_dirs() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    PACK_DIR.mkdir(parents=True, exist_ok=True)


def _resolve(party: str | None, voice: str | None, rate, pitch) -> tuple[str, int, int]:
    preset = VOICE_PRESETS.get((party or "cn").lower(), VOICE_PRESETS["cn"])
    name = voice or preset["voice"]
    try:
        rate_value = int(rate) if rate is not None else int(preset["rate"])
    except (TypeError, ValueError):
        rate_value = int(preset["rate"])
    try:
        pitch_value = int(pitch) if pitch is not None else int(preset["pitch"])
    except (TypeError, ValueError):
        pitch_value = int(preset["pitch"])
    return name, max(-10, min(10, rate_value)), max(-10, min(10, pitch_value))


def cache_key(text: str, voice: str, rate: int, pitch: int) -> str:
    raw = f"{text}\x1f{voice}\x1f{rate}\x1f{pitch}".encode("utf-8")
    return hashlib.sha1(raw).hexdigest()


def duration_seconds(path: Path) -> float:
    """读 WAV 头里的 data 大小 / byte rate，用来给 manifest 标时长。"""
    try:
        data = path.read_bytes()
        if data[:4] != b"RIFF":
            return 0.0
        pos = 12
        byte_rate = 0
        data_size = 0
        while pos + 8 <= len(data):
            chunk_id = data[pos:pos + 4]
            chunk_size = struct.unpack("<I", data[pos + 4:pos + 8])[0]
            if chunk_id == b"fmt ":
                byte_rate = struct.unpack("<I", data[pos + 16:pos + 20])[0]
            elif chunk_id == b"data":
                data_size = chunk_size
                break
            pos += 8 + chunk_size + (chunk_size % 2)
        return round(data_size / byte_rate, 2) if byte_rate else 0.0
    except Exception:
        return 0.0


def synthesize(text: str, party: str = "cn", voice: str | None = None,
               rate=None, pitch=None, force: bool = False) -> Path:
    """合成一句话，返回 cache 里的 wav 路径；失败抛 TTSError。"""
    text = (text or "").strip()
    if not text:
        raise TTSError("空文本不合成")
    if not POWERSHELL.exists():
        raise TTSError(f"找不到 Windows PowerShell：{POWERSHELL}")

    _ensure_dirs()
    name, rate_value, pitch_value = _resolve(party, voice, rate, pitch)
    key = cache_key(text, name, rate_value, pitch_value)
    target = CACHE_DIR / f"{key}.wav"
    if target.exists() and target.stat().st_size > 1024 and not force:
        return target

    tmp_dir = Path(tempfile.mkdtemp(prefix="diplomat_tts_"))
    tmp_wav = tmp_dir / "out.wav"
    job_path = tmp_dir / "job.json"
    # 临时目录必须是 ASCII：SAPI 不认中文/OneDrive 路径
    job = {
        "text": text,
        "voice": name,
        "rate": rate_value,
        "pitch": pitch_value,
        "out": str(tmp_wav),
    }
    job_path.write_text(json.dumps(job, ensure_ascii=False), encoding="utf-8")

    try:
        proc = subprocess.run(
            [str(POWERSHELL), "-NoProfile", "-ExecutionPolicy", "Bypass",
             "-File", str(SYNTH_PS1), str(job_path)],
            capture_output=True, timeout=DEFAULT_TIMEOUT,
        )
        if not tmp_wav.exists() or tmp_wav.stat().st_size <= 1024:
            detail = (proc.stderr or b"").decode("utf-8", "ignore")[-400:]
            size = tmp_wav.stat().st_size if tmp_wav.exists() else -1
            raise TTSError(
                f"合成失败：{detail.strip() or '没有产出音频'} "
                f"(rc={proc.returncode}, size={size}, tmp={tmp_dir})"
            )
        shutil.copyfile(tmp_wav, target)
        return target
    except subprocess.TimeoutExpired as exc:
        raise TTSError("合成超时（30s）") from exc
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def probe() -> dict:
    """给 /health 用：确认 PowerShell 与 SAPI 中文语音在位。"""
    info = {"engine": "sapi5", "powershell": str(POWERSHELL), "voices": [], "ok": False}
    if not POWERSHELL.exists():
        info["reason"] = "找不到 powershell.exe"
        return info
    script = (
        "Add-Type -AssemblyName System.Speech;"
        "$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;"
        "$s.GetInstalledVoices()|%{$_.VoiceInfo.Name};"
        "$s.Dispose()"
    )
    try:
        proc = subprocess.run(
            [str(POWERSHELL), "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
            capture_output=True, timeout=15,
        )
        names = [line.strip() for line in proc.stdout.decode("utf-8", "ignore").splitlines() if line.strip()]
        info["voices"] = names
        info["ok"] = any("Chinese" in n or "Huihui" in n for n in names)
    except Exception as exc:  # noqa: BLE001
        info["reason"] = str(exc)
    return info


if __name__ == "__main__":
    # 手动冒烟：python engine.py "你好"
    arg = sys.argv[1] if len(sys.argv) > 1 else "你好，这是独立语音包的自检。"
    path = synthesize(arg)
    print(f"{path}  {path.stat().st_size} bytes  {duration_seconds(path)}s")
