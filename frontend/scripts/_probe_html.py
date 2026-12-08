# -*- coding: utf-8 -*-
"""结构化探查一个 HTML 文件：标题、标题层级、可点元素、脚本、内联数据、正文摘要。

用法：python scripts/_probe_html.py <file.html> [--text N]
"""
import sys, re, json
from lxml import html as LH


def txt(el):
    s = " ".join(el.itertext())
    return re.sub(r"\s+", " ", s).strip()


def main():
    path = sys.argv[1]
    limit = 1600
    if "--text" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--text") + 1])
    raw = open(path, "rb").read()
    doc = LH.fromstring(raw, parser=LH.HTMLParser(encoding="utf-8"))
    out = {}
    t = doc.find(".//title")
    out["title"] = txt(t) if t is not None else ""
    out["bytes"] = len(raw)
    out["headings"] = [
        {"tag": e.tag, "text": txt(e)[:80]}
        for e in doc.iter("h1", "h2", "h3")
        if txt(e)
    ][:40]

    clicks = []
    for e in doc.iter("button", "a", "label"):
        if e.tag == "a" and not (e.get("href") or e.get("onclick") or e.get("data-action")):
            continue
        d = {
            "tag": e.tag,
            "text": txt(e)[:60],
            "href": e.get("href"),
            "action": e.get("data-action"),
            "id": e.get("id"),
            "cls": (e.get("class") or "")[:70],
            "onclick": (e.get("onclick") or "")[:80],
        }
        d = {k: v for k, v in d.items() if v}
        if d.get("text") or d.get("href") or d.get("action"):
            clicks.append(d)
    # 去重（同样的 text+href）
    seen, uniq = set(), []
    for c in clicks:
        key = (c.get("text"), c.get("href"), c.get("action"))
        if key in seen:
            continue
        seen.add(key)
        uniq.append(c)
    out["clickables"] = uniq[:80]

    out["scripts"] = [
        {"src": s.get("src"), "type": s.get("type"), "chars": len(s.text_content() or "")}
        for s in doc.iter("script")
    ]
    out["stylesheets"] = [l.get("href") for l in doc.iter("link") if l.get("rel") == "stylesheet"]
    out["ids"] = [e.get("id") for e in doc.iter() if e.get("id")][:120]

    data = []
    for e in doc.iter():
        for k, v in e.attrib.items():
            if k.startswith("data-") and v and len(v) < 60:
                data.append(f"{e.tag}.{k}={v}")
    out["data_attrs"] = sorted(set(data))[:120]

    body = doc.find(".//body")
    out["text"] = (txt(body) if body is not None else "")[:limit]
    out["body_text_len"] = len(txt(body)) if body is not None else 0

    # 内联 JS 里的场景/剧情数据线索
    js = "\n".join(s.text_content() or "" for s in doc.iter("script"))
    out["js_len"] = len(js)
    keys = re.findall(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=", js)
    out["js_toplevel"] = sorted(set(keys))[:80]
    outs = re.findall(r"(?:location\.href|location\.replace|window\.open|href)\s*=?\s*['\"]([^'\"]{1,120})['\"]", js)
    out["js_nav"] = sorted(set(outs))[:40]

    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
