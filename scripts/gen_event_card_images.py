# -*- coding: utf-8 -*-
"""按《事件卡插画生成清单_三案例与通用.md》批量生成 35 张事件卡插画。

- 来源: https://image.pollinations.ai (免费、无需 key, 限速约 45s/张)
- 输出: cases/<case_id>/assets/events/<event_id>.jpg 与 cases/events_common_assets/<event_id>.jpg
- 后处理: 裁剪底部 46px 去除 pollinations 水印, 镜像补边恢复 2:1
- 幂等: 已存在的输出文件会跳过, 可反复重跑补齐失败项
"""
import io
import json
import os
import sys
import time
import urllib.parse
import urllib.request

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

STYLE = (
    ", documentary realistic illustration, cinematic lighting, restrained deep blue "
    "and amber-brown palette, subjects centered with safe margins on all four sides, "
    "wide 2:1 banner composition, no readable text, no watermark, no logos, no modern "
    "brands, no identifiable real person's face, period-accurate setting"
)

SP = "cases/sixparty-2005/assets/events"
FR = "cases/us-france-dst-2021/assets/events"
UN = "cases/un-natural-resources-1962/assets/events"
CO = "cases/events_common_assets"

ITEMS = [
    # sixparty-2005
    (f"{SP}/EV-01.jpg", "A long conference table with many diplomats in dark suits seated on both sides, gooseneck microphones and tea cups before them, grand Beijing conference hall, press cameras in the background, solemn opening of international talks", 111),
    (f"{SP}/EV-02.jpg", "Second round of six-party talks in Beijing in winter: delegates around a table exchanging documents and marking text with pens, open documents and translation headphones spread on the table, winter Beijing glimpsed through the window, tense negotiating atmosphere", 102),
    (f"{SP}/EV-03.jpg", "Small meeting room, working group session: a few diplomats around a table organizing working documents, one staff member dividing topic items on a whiteboard into blank blocks, name plates, folders and thermos cups on the table, busy pragmatic mood", 103),
    (f"{SP}/EV-04.jpg", "Midsummer Beijing, opening session of the fourth round of six-party talks: delegations seated in a large conference hall, a draft joint document placed at the center of the long table, the host delegate raising a hand to open the session, camera flashes from the press rows, oppressive calm before a long negotiation", 104),
    (f"{SP}/EV-05.jpg", "Empty conference room after a negotiation session ends: scattered documents, paper cups and an uncapped fountain pen on the table, a few delegates carrying briefcases walking toward the door seen from behind, slightly tired, dusk over Beijing outside the window, mood of pause and waiting", 105),
    (f"{SP}/EV-06.jpg", "Early September corridor of a Beijing venue, resumption of talks after a recess: delegates arriving again with folders, some shaking hands, some talking quietly in pairs, staff guiding at the meeting room door, anticipation mixed with vigilance", 106),
    (f"{SP}/EV-07.jpg", "Macau financial district: modern bank tower exterior with a marble banking hall, two inspectors in dark suits walking through with folders, ledgers and documents on the counter, Macau street outside the window, cold stern financial-enforcement mood", 107),
    (f"{SP}/EV-08.jpg", "Close-up of a heads-of-delegation meeting table: several hands pressing on a revised draft document, one pen pausing at a bracket between paragraphs, multicolored folders and translation headphones scattered on the table, blurred cooling tower of a nuclear power plant in the background", 108),
    # us-france-dst-2021
    (f"{FR}/EV-01.jpg", "Paris parliament chamber during a vote: deputies in a hemicycle raising hands and pressing buttons, the speaker at a high podium striking a gavel, a French tricolor flag hanging in the hall, warm golden light, tense atmosphere", 201),
    (f"{FR}/EV-02.jpg", "A formal government hearing room full of people: officials in suits behind a long bench, a witness speaking at a wooden stand, lawyers and lobbyists seated in rows behind, thick stacks of paper on the tables, serious Washington procedural atmosphere", 212),
    (f"{FR}/EV-03.jpg", "A busy seaport dock: stacked shipping containers, wooden crates of wine bottles piled on the quay, a cargo ship and tall cranes behind, a customs officer in uniform checking boxes, pale morning light", 213),
    (f"{FR}/EV-04.jpg", "OECD conference hall in Paris: delegates of many countries around a round table, small national flags and thick documents on the table, an abstract international organization emblem on the wall behind the podium, focused expressions, sense of a multilateral way out", 204),
    (f"{FR}/EV-05.jpg", "Transatlantic video conference moment: a Washington meeting room on one side of a large screen and a Paris meeting room on the other, delegates on both ends raising hands to signal agreement, agreement texts and national flags on the tables, an across-the-ocean handshake mood", 205),
    (f"{FR}/EV-06.jpg", "Office desk of a US trade agency: a document about trade retaliation being stamped with a round red archive seal, beside it a window view of a French finance ministry building, mood of standing down on one side while taxation continues on the other", 206),
    (f"{FR}/EV-07.jpg", "OECD multilateral convention signing ceremony: a long table with many national flags and a stack of convention texts, delegates signing documents one by one, camera flashes, solemn but cautious expressions, ratification still pending", 207),
    (f"{FR}/EV-08.jpg", "Washington office at night: an official putting a tariff announcement document into a desk drawer, a desk calendar and two telephones on the desk corner, a brightly lit harbor outside the window, mood of a temporary hold while keeping the leverage", 208),
    # un-natural-resources-1962
    (f"{UN}/EV-01.jpg", "Early 1950s United Nations commission meeting room: a Latin American delegate at a wooden table with manuscripts and a typewriter, finger pointing at a document clause, vintage microphone, ashtray and leather chairs, early Cold War diplomatic atmosphere", 301),
    (f"{UN}/EV-02.jpg", "1950s United Nations General Assembly hall: a delegate speaking at the podium, country delegates seated in curved rows below, interpretation headphones and paper documents on desks, grand dome and period architecture, a principled resolution being adopted", 302),
    (f"{UN}/EV-03.jpg", "Nine delegates in dark suits seated around a long narrow table in a wood-paneled committee room, papers and blank name cards before each of them, warm lamp light, intimate diplomatic consultation of the late 1950s", 313),
    (f"{UN}/EV-04.jpg", "1960 United Nations General Assembly vote: delegates raising hands or standing in a crowded grand hall, the presidency table above, many national flags hanging, delegates from newly independent countries elated while western delegates watch cautiously, two moods in one frame", 304),
    (f"{UN}/EV-05.jpg", "1961 committee meeting room: the chairman striking a gavel to announce a vote result, delegates nodding or sitting in silence, a revised draft resolution and voting record spread on the table, hands raised above the documents", 305),
    (f"{UN}/EV-06.jpg", "United Nations Second Committee meeting room: delegates seated discussing the agenda, a staff member arranging agenda papers beside the podium, delegates reading texts and whispering to each other, subtle struggle over agenda ordering", 306),
    (f"{UN}/EV-07.jpg", "1962 Second Committee vote: a crowded meeting hall full of delegates, hands raised and desk bells being pressed, some delegates taking notes, the high podium, an unreadable voting tally board in the background, heated atmosphere after long bargaining", 307),
    (f"{UN}/EV-08.jpg", "1962 United Nations General Assembly hall: a delegate standing at his seat raising a hand to request the floor, a staff member handing him procedural documents, other delegates turning to watch, a beam of window light falling on the procedural papers, the moment a voting threshold is raised", 308),
    (f"{UN}/EV-09.jpg", "1962 United Nations General Assembly podium: a Soviet delegate speaking at the lectern, Eastern bloc delegates seated together on one side, American and British delegates frowning and taking notes or conferring quietly, amendment documents and a fountain pen in the foreground, Cold War confrontation", 309),
    # common pool
    (f"{CO}/G-01.jpg", "Delegates in a modern conference hall taking off interpretation headphones, puzzled and looking toward a glass interpreter booth where a technician leans over his equipment, a sudden pause in the proceedings", 411),
    (f"{CO}/G-02.jpg", "Conference hall during an air-conditioning failure: delegates loosening collars and fanning themselves with folders, staff carrying in standing fans, the chairman wiping sweat at the podium, warm tones, restless summer heat", 402),
    (f"{CO}/G-03.jpg", "A press photographer kneeling in a conference aisle aiming a long telephoto lens at papers lying on a delegate's desk, glowing camera screen, spokesman surrounded by reporters in the background, tense media moment", 413),
    (f"{CO}/G-04.jpg", "Two diplomats in dark suits standing in a quiet hotel corridor holding white coffee cups, talking closely in a corner, warm evening light, the half-open door of a conference room behind them", 414),
    (f"{CO}/G-05.jpg", "Delegation office under political pressure: a TV screen showing election counting without readable text, a delegate holding a telephone receiver, an open treaty draft being put back into a folder, serious pressured mood", 405),
    (f"{CO}/G-06.jpg", "Delegation lounge during global market turmoil: a screen showing a falling stock curve without readable text, several delegates on phone calls at the same time, open documents and cold coffee on the table, tense hurried rhythm", 406),
    (f"{CO}/G-07.jpg", "Outside a conference building: a crowd of protesters holding large completely blank white banners without any lettering, police lines keeping order behind iron fences, a TV broadcast van parked nearby", 421),
    (f"{CO}/G-08.jpg", "Two diplomats in suits exchanging a folder in a quiet side room next to a busy conference hall, one handing papers to the other, discreet quiet conversation in warm shadows, blurred meeting room behind them", 418),
    (f"{CO}/G-09.jpg", "Corridor outside a meeting hall: a delegate sitting in a chair holding his chest and forehead, an accompanying doctor crouching to check on him, onlookers concerned but keeping their distance, reporters held back by security far away, quiet tension", 409),
    (f"{CO}/G-10.jpg", "Entrance corridor of a conference venue: a reporter thrusting a recorder and phone at a spokesperson who stops to respond sideways, a cameraman filming, other delegates walking past quickly, dynamic news-scene energy", 410),
]

WATERMARK_CROP = 46  # 底部水印高度(1086x543 图上约 33px, 留余量)


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def fetch(prompt, seed, timeout=240):
    url = (
        "https://image.pollinations.ai/prompt/"
        + urllib.parse.quote(prompt)
        + f"?width=1200&height=600&seed={seed}&nologo=true"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read()
    return data


def is_valid_jpeg(data):
    return (
        len(data) > 15000
        and data[:3] == b"\xff\xd8\xff"
        and data[-2:] == b"\xff\xd9"
    )


def strip_watermark(raw, out_path):
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = img.size
    cut = min(WATERMARK_CROP, h // 8)
    body = img.crop((0, 0, w, h - cut))
    # 用裁剪区底部行的镜像补回高度, 恢复 2:1 且无缝
    pad = body.crop((0, h - 2 * cut, w, h - cut)).transpose(Image.FLIP_TOP_BOTTOM)
    canvas = Image.new("RGB", (w, h))
    canvas.paste(body, (0, 0))
    canvas.paste(pad, (0, h - cut))
    canvas.save(out_path, "JPEG", quality=86)


def main():
    only = sys.argv[1:]  # 可只跑部分: python gen_event_card_images.py EV-01 G-03
    done = fail = skip = 0
    for rel, prompt, seed in ITEMS:
        out = os.path.join(ROOT, rel.replace("/", os.sep))
        eid = os.path.basename(rel)
        if only and not any(o in rel for o in only):
            continue
        if os.path.exists(out) and os.path.getsize(out) > 15000:
            log(f"SKIP {eid} (已存在)")
            skip += 1
            continue
        os.makedirs(os.path.dirname(out), exist_ok=True)
        ok = False
        for attempt in range(1, 11):
            try:
                log(f"GEN  {eid} 第{attempt}次尝试")
                raw = fetch(prompt + STYLE, seed)
                if not is_valid_jpeg(raw):
                    raise ValueError(f"返回非JPEG({len(raw)}B): {raw[:80]!r}")
                strip_watermark(raw, out)
                kb = os.path.getsize(out) // 1024
                log(f"OK   {eid} -> {rel} ({kb}KB)")
                ok = True
                break
            except Exception as e:  # noqa: BLE001
                log(f"ERR  {eid} 第{attempt}次: {e}")
                time.sleep(55)
        if ok:
            done += 1
            time.sleep(48)  # 免费层约 45s/张 限速
        else:
            fail += 1
    log(f"完成: 成功{done} 跳过{skip} 失败{fail} / 共{len(ITEMS)}")
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
