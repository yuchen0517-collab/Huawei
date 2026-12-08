# -*- coding: utf-8 -*-
"""Diplomat 独立语音包 · 预录生成器

把「事件卡播报」和「固定台词」提前合成成 wav，写进 pack/ 与 manifest.json。
前端拿到 manifest 后可以直接播本地文件，不必每次等合成。

    python build_pack.py                 # 全量：C01–C10 + 固定台词
    python build_pack.py --only C01 C02  # 只生成指定条目（调试用）
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

import engine  # noqa: E402

PACK_DIR = ROOT / "pack"
MANIFEST = PACK_DIR / "manifest.json"

# 仓库里的卡池（相对 voice/ 的上一级）
DEFAULT_CARDS = ROOT.parent / "Huawei" / "event_cards.json"

# 固定台词：短、稳定、每局都会用到
FIXED_LINES = {
    "line-open": ("中立播报", "本轮谈判开始。你可以直接发言，也可以先听对方怎么说。"),
    "line-your-turn": ("中立播报", "轮到你方发言。"),
    "line-event": ("中立播报", "突发事件。"),
    "line-deal": ("中立播报", "双方达成协议，本场谈判结束。"),
    "line-deadlock": ("中立播报", "谈判陷入僵局，本场谈判结束。"),
    "line-timeout": ("中立播报", "回合耗尽，本场谈判结束。"),
    "line-vote": ("中立播报", "现在开始表决。"),
    "line-sign": ("中立播报", "协议已签署。"),
}


def load_cards(path: Path, pool: str = "compute-chip") -> list[dict]:
    """卡池 JSON 是「同一场景的字段数组」，按平行数组还原成一张张卡。"""
    if not path.exists():
        print(f"[pack] 找不到卡池：{path}（跳过事件卡，只生成固定台词）")
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    block = data.get(pool) or []
    cards = []
    # 形态一：每张卡一个对象（当前仓库就是这个）
    if isinstance(block, list):
        for entry in block:
            title = str(entry.get("title") or "").strip()
            body = str(entry.get("text") or "").strip()
            text = f"{title}。{body}".strip("。 ")
            if not text:
                continue
            cards.append({
                "id": str(entry.get("id") or f"card-{len(cards) + 1}"),
                "kind": "event",
                "party": "cn",
                "rate": 1,
                "text": text[:110],
            })
        return cards
    # 形态二：同一场景的平行数组（老版本导出）
    ids = block.get("id") or []
    titles = block.get("title") or []
    texts = block.get("text") or []
    if isinstance(ids, str):
        ids = ids.split()
    if isinstance(titles, str):
        titles = [titles]
    if isinstance(texts, str):
        texts = [texts]
    cards = []
    for index, card_id in enumerate(ids):
        title = titles[index] if index < len(titles) else ""
        body = texts[index] if index < len(texts) else ""
        text = f"{title}。{body}".strip("。 ")
        if not text:
            continue
        cards.append({
            "id": str(card_id),
            "kind": "event",
            "party": "cn",
            "text": text[:220],
        })
    return cards


def render(item: dict) -> dict:
    started = time.time()
    wav = engine.synthesize(
        item["text"],
        party=item.get("party", "cn"),
        rate=item.get("rate"),
        pitch=item.get("pitch"),
    )
    kind = item.get("kind", "line")
    file_name = item["id"] if item["id"].startswith(f"{kind}-") else f"{kind}-{item['id']}.wav"
    if not file_name.endswith(".wav"):
        file_name += ".wav"
    target = PACK_DIR / file_name
    target.write_bytes(wav.read_bytes())
    return {
        "id": item["id"],
        "kind": item.get("kind", "line"),
        "party": item.get("party", "cn"),
        "text": item["text"],
        "file": file_name,
        "seconds": engine.duration_seconds(target),
        "bytes": target.stat().st_size,
        "_ms": int((time.time() - started) * 1000),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--cards", default=str(DEFAULT_CARDS))
    parser.add_argument("--pool", default="compute-chip")
    parser.add_argument("--only", nargs="*", default=None)
    parser.add_argument("--no-fixed", action="store_true")
    args = parser.parse_args()

    PACK_DIR.mkdir(parents=True, exist_ok=True)

    queued: list[dict] = list(load_cards(Path(args.cards), args.pool))
    if not args.no_fixed:
        for item_id, (kind, text) in FIXED_LINES.items():
            queued.append({"id": item_id, "kind": "line", "party": "cn", "text": text})

    if args.only:
        keep = set(args.only)
        queued = [item for item in queued
                  if item["id"] in keep or item["id"].replace("event-", "") in keep]

    items: list[dict] = []
    for item in queued:
        items.append(render(item))
        print(f"[pack] {item['id']}  {items[-1]['seconds']}s  {items[-1]['bytes']//1024}KB")


    old = {}
    if MANIFEST.exists():
        try:
            old = {item["id"]: item for item in json.loads(MANIFEST.read_text(encoding="utf-8")).get("items", [])}
        except Exception:
            old = {}
    for item in items:
        old[item["id"]] = item

    manifest = {
        "version": 1,
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "engine": "sapi5",
        "items": sorted(old.values(), key=lambda entry: entry["id"]),
    }
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    total = sum(item["seconds"] for item in manifest["items"])
    print(f"[pack] 完成：{len(manifest['items'])} 条，共 {total:.1f}s，清单 {MANIFEST}")
    print(f"[pack] 目录 {PACK_DIR}")


if __name__ == "__main__":
    main()
