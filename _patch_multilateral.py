# -*- coding: utf-8 -*-
"""多边谈判改造补丁：
1. fe 增加 欧盟/日本/俄罗斯 三个代表团 + Ao 增加三面 SVG 旗帜
2. pt 增加三方开场发言（中间对话区直接呈现多边对话）
3. state 增加 targetParty；主舞台底部新增「发言对象」选择条（renderTargetBar）
4. Xe 支持 target 徽标（致 XX）；我方发言带 target；对方按被选择的主体回应，偶数轮有第三方插话
5. Y.mode 双边 -> 多边
"""
from pathlib import Path

ROOT = Path(r"D:\RainbowKATE\大学研究生时\华为杯\Huawei\Diplomat-多边谈判")
js_path = ROOT / "js" / "app.js"
html_path = ROOT / "index.html"
css_path = ROOT / "css" / "33-target-bar.css"

js = js_path.read_bytes().decode("utf-8")

EU_FLAG = '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#039"/><g fill="#fc0"><circle cx="46" cy="30" r="2.4"/><circle cx="43.9" cy="22" r="2.4"/><circle cx="38" cy="16.1" r="2.4"/><circle cx="30" cy="14" r="2.4"/><circle cx="22" cy="16.1" r="2.4"/><circle cx="16.1" cy="22" r="2.4"/><circle cx="14" cy="30" r="2.4"/><circle cx="16.1" cy="38" r="2.4"/><circle cx="22" cy="43.9" r="2.4"/><circle cx="30" cy="46" r="2.4"/><circle cx="38" cy="43.9" r="2.4"/><circle cx="43.9" cy="38" r="2.4"/></g></svg>'
JP_FLAG = '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#fff"/><circle cx="30" cy="30" r="13" fill="#bc002d"/></svg>'
RU_FLAG = '<svg viewBox="0 0 60 60" aria-hidden="true" focusable="false"><rect width="60" height="60" fill="#fff"/><rect y="20" width="60" height="20" fill="#0039a6"/><rect y="40" width="60" height="20" fill="#d52b1e"/></svg>'

EDITS = [
    # 1. fe 增加三方
    ('},cn:{id:"cn",code:"CN",name:',
     '},eu:{id:"eu",code:"EU",name:"欧盟代表团"},jp:{id:"jp",code:"JP",name:"日本代表团"},ru:{id:"ru",code:"RU",name:"俄罗斯代表团"},cn:{id:"cn",code:"CN",name:'),
    # 2. Ao 增加三面旗帜
    ('<circle cx="18" cy="28" r="1.3"/></g></svg>\'}',
     f'<circle cx="18" cy="28" r="1.3"/></g></svg>\',eu:\'{EU_FLAG}\',jp:\'{JP_FLAG}\',ru:\'{RU_FLAG}\'}}'),
    # 3. 开场发言追加三方
    ('"}];function bt(){return{round:1',
     '"},{id:"opening-eu",party:"eu",round:1,html:"欧盟强调风险分级治理思路。我们希望公约纳入<strong>统一的风险分级与透明度义务</strong>，避免各搞一套标准。"},{id:"opening-jp",party:"jp",round:1,html:"日方关注<strong>跨境数据流动与供应链安全</strong>。我们支持建立互认的审查框架，但反对设置歧视性的技术门槛。"},{id:"opening-ru",party:"ru",round:1,html:"俄方主张治理框架应尊重<strong>各国主权平等</strong>。任何核查安排都不应成为干涉内政或获取他国敏感数据的工具。"}];function bt(){return{round:1'),
    # 4. state 增加 targetParty（默认美国）
    ('speeches:pt.map(e=>({...e})),metrics:',
     'speeches:pt.map(e=>({...e})),targetParty:"us",metrics:'),
    # 5/6. 模式文案
    (r'mode:"双边谈判"', 'mode:"多边谈判"'),
    (r'Y.mode="双边谈判"', 'Y.mode="多边谈判"'),
    # 7. Xe 支持 target 参数
    ('function Xe({party:e="us",round:t,label:a,text:n="",html:o=null,badge:i="",clauseDiff:r=null,quote:s="",system:l=!1}){',
     'function Xe({party:e="us",round:t,label:a,text:n="",html:o=null,badge:i="",clauseDiff:r=null,quote:s="",system:l=!1,target:w=null}){'),
    # 8. Xe 渲染「致 XX」徽标
    ('<strong>${u(d.name)}</strong>${g}${i?`<em>${u(i)}</em>`:""}</div>',
     '<strong>${u(d.name)}</strong>${g}${i?`<em>${u(i)}</em>`:""}${w&&fe[w]?`<em class="speech-target">致 ${u(fe[w].name.replace(" · 我方",""))}</em>`:""}</div>'),
    # 9. renderTargetBar 组件 + Yt 挂载
    ('function Yt({speeches:e}){return`<section class="main-stage" aria-label="谈判会场" tabindex="-1">\n'
     '    <div class="error-slot" id="errorSlot"></div>\n'
     '    <div class="dialogue-scroll" id="dialogueScroll" aria-live="polite"><div class="status-strip-slot" id="statusStrip"></div>${ne({speeches:e})}</div>\n'
     '  </section>`}',
     'function renderTargetBar(e){return`<div class="target-bar" id="targetBar"><span class="target-bar-label">发言对象</span><div class="target-tabs" role="tablist">${Object.values(fe).filter(t=>!t.self).map(t=>`<button class="target-tab${t.id===e?" active":""}" data-action="select-target" data-target="${t.id}" role="tab" aria-selected="${t.id===e?"true":"false"}">${_e({party:t,mini:!0})}<span class="target-tab-name">${u(t.name)}</span></button>`).join("")}</div></div>`}'
     'function Yt({speeches:e,target:t}){return`<section class="main-stage" aria-label="谈判会场" tabindex="-1">\n'
     '    <div class="error-slot" id="errorSlot"></div>\n'
     '    <div class="dialogue-scroll" id="dialogueScroll" aria-live="polite"><div class="status-strip-slot" id="statusStrip"></div>${ne({speeches:e})}</div>\n'
     '    ${renderTargetBar(t)}\n'
     '  </section>`}'),
    # 10. Pt 调用 Yt 传入 target
    ('${Yt({speeches:pt})}',
     '${Yt({speeches:pt,target:e.targetParty})}'),
    # 11. 动作分发表新增 select-target
    ('var na={"toggle-strategy":Ii,',
     'var na={"select-target":e=>{let t=e&&e.dataset?e.dataset.target:null;if(!t||!fe[t]||fe[t].self)return;c.state.targetParty=t;let a=m("#targetBar");a&&(a.outerHTML=renderTargetBar(t)),q.show("发言对象："+fe[t].name)},"toggle-strategy":Ii,'),
    # 12. 我方发言携带 target
    ('zt({party:"cn",round:o.round,text:o.text})',
     'zt({party:"cn",round:o.round,text:o.text,target:c.state.targetParty})'),
    # 13. 对方回应支持多条（主回应 + 第三方插话）
    ('let s=c.recordOpponentReply(o.round);zt(s),C()',
     'let s=c.recordOpponentReply(o.round);(Array.isArray(s)?s:[s]).forEach(l=>zt(l)),C()'),
    # 14. applyTurn 落库的我方发言也带 target
    ('o.speeches.push({round:t.round,party:"cn",text:t.text,actionId:a})',
     'o.speeches.push({round:t.round,party:"cn",text:t.text,actionId:a,target:o.targetParty})'),
    # 15. 多方回应文案表
    ('var Re=class{constructor(){this.state=bt()}',
     'var MULTI_REPLIES={us:"我们注意到贵方方案中的交换条件。程序性保障可以作为下一步磋商基础，但公共算力配额与安全审查仍需同步形成文本。",eu:"欧方欢迎把安全审查限定在高风险模型的方向。我们建议把风险分级与透明度义务写进同一条款，便于各方对齐标准。",jp:"日方认为数据跨境安排需要更可预期的程序。我们愿意就互认审查框架继续磋商，但希望明确时限与范围。",ru:"俄方提醒，任何核查安排都应尊重主权平等，不应成为获取他国敏感数据的工具。我们愿继续听取各方方案。"},MULTI_COMMENTS={us:"美方补充：配额与审查的挂钩安排，需要在文本中同步体现。",eu:"欧方插一句：风险分级的口径需要先统一，否则审查互认无从谈起。",jp:"日方补充：供应链安全与数据流动可以打包讨论，不必二选一。",ru:"俄方表示：程序透明不能只约束一方，应对所有缔约方一视同仁。"};var Re=class{constructor(){this.state=bt()}'),
    # 16. 回应日志改为按对象
    (r'let o=va(a,this.state.clauses);this.state.log.push({round:t,text:"美方接受继续讨论程序性保障，要求同步处理配额与审查文本。"});',
     'let o=va(a,this.state.clauses),p=this.state.targetParty||"us";this.state.log.push({round:t,text:fe[p].name+"接受继续讨论程序性保障，要求同步处理配额与审查文本。"});'),
    # 17. 回应主体 = 被选中的发言对象；偶数轮第三方插话
    (r'let i={round:t,party:"us",text:"我们注意到贵方方案中的交换条件。程序性保障可以作为下一步磋商基础，但公共算力配额与安全审查仍需同步形成文本。",clauseDiff:o};return this.state.speeches.push(i),i}',
     'let g=MULTI_REPLIES[p]||MULTI_REPLIES.us,i={round:t,party:p,text:g,clauseDiff:o,target:"cn"};this.state.speeches.push(i);let h=[i],b=Object.keys(fe).filter(v=>v!=="cn"&&v!==p);if(b.length&&t%2===0){let v=b[t%b.length],_=MULTI_COMMENTS[v];_&&(h.push({round:t,party:v,text:_}),this.state.speeches.push(h[h.length-1]))}return h}'),
]

# 注意：文件里的中文是 \\uXXXX 转义形式，先把 EDITS 里用于匹配的汉字还原成转义形式
def esc(s):
    return s.encode("unicode_escape").decode("ascii").replace("\\x", "\\u00") if False else s

def to_escaped(s):
    """把字符串中的非 ASCII 字符转成 \\uXXXX（与打包文件一致的写法）"""
    out = []
    for ch in s:
        o = ord(ch)
        if o < 128:
            out.append(ch)
        elif o <= 0xFF:
            out.append(f"\\u{o:04X}")
        else:
            out.append(f"\\u{o:04X}")
    return "".join(out)

fails = []
for i, (old, new) in enumerate(EDITS, 1):
    old_esc = to_escaped(old)
    cnt = js.count(old_esc)
    if cnt != 1:
        fails.append((i, cnt, old_esc[:60]))
        continue
    js = js.replace(old_esc, to_escaped(new), 1)

if fails:
    for i, cnt, frag in fails:
        print(f"!! 第 {i} 处锚点匹配 {cnt} 次: {frag}")
    raise SystemExit(1)

js_path.write_bytes(js.encode("utf-8"))
print(f"app.js: {len(EDITS)} 处替换全部完成")

# ---------- index.html ----------
html = html_path.read_bytes().decode("utf-8")
h_edits = [
    ("<title>Diplomat · 外交谈判模拟器</title>", "<title>Diplomat · 多边谈判模拟器</title>"),
    ('<meta name="description" content="Diplomat 外交谈判模拟器：通过策略组合推进全球 AI 治理框架谈判。">',
     '<meta name="description" content="Diplomat 多边谈判模拟器：多方博弈下推进全球 AI 治理框架谈判。">'),
    ('<link rel="stylesheet" href="css/32-event-card.css">',
     '<link rel="stylesheet" href="css/32-event-card.css">\n<link rel="stylesheet" href="css/33-target-bar.css">'),
]
for old, new in h_edits:
    assert html.count(old) == 1, f"index.html 锚点失败: {old[:40]}"
    html = html.replace(old, new, 1)
html_path.write_bytes(html.encode("utf-8"))
print("index.html: 标题 / 描述 / 33-target-bar.css 链接完成")

# ---------- 33-target-bar.css ----------
css_path.write_text("""/* ================================================================
   发言对象选择条 · 多边谈判新增组件
   ================================================================
   对应组件：js/app.js 的 renderTargetBar()
   挂在 .main-stage 底部（对话流之下），每个索引签对应一个谈判主体
   （不含我方）。选中后我方本轮发言即「致」该主体，对方由该主体回应。
================================================================ */

/* 主舞台从两行变三行：错误条 / 对话流 / 发言对象条 */
.main-stage {
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.target-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 18px 12px;
  border-top: 1px solid var(--gold-line, rgba(201, 160, 97, .28));
  background: rgba(10, 7, 4, .55);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.target-bar-label {
  flex: none;
  font-size: 11px;
  letter-spacing: .18em;
  color: var(--gold-dim, #a88955);
  user-select: none;
}

.target-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  min-width: 0;
}
.target-tabs::-webkit-scrollbar { display: none; }

.target-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px 5px 7px;
  border: 1px solid rgba(201, 160, 97, .35);
  border-radius: 999px;
  background: rgba(20, 14, 8, .6);
  color: #d8c49a;
  font-family: inherit;
  font-size: 12.5px;
  letter-spacing: .06em;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color .2s ease, background .2s ease, color .2s ease, box-shadow .2s ease;
}

.target-tab:hover {
  border-color: rgba(239, 215, 168, .7);
  color: #f1dbac;
}

.target-tab.active {
  border-color: var(--gold-bright, #efd7a8);
  background: rgba(201, 160, 97, .22);
  color: #ffe9bd;
  box-shadow: 0 0 0 1px rgba(239, 215, 168, .35), 0 4px 14px rgba(0, 0, 0, .35);
}

.target-tab:focus-visible {
  outline: 2px solid #a77e38;
  outline-offset: 2px;
}

.target-tab .mini-avatar {
  width: 22px;
  height: 22px;
}

/* 对话流里的「致某方」标记 */
.speech-target {
  font-style: normal;
  font-size: 10px;
  letter-spacing: .1em;
  padding: 2px 8px;
  border: 1px solid rgba(201, 160, 97, .5);
  border-radius: 999px;
  color: #e7c98a;
  background: rgba(201, 160, 97, .14);
}

@media (max-width: 900px) {
  .target-bar { padding: 8px 12px 10px; gap: 10px; }
  .target-tab { font-size: 12px; padding: 4px 12px 4px 6px; }
}
""", encoding="utf-8", newline="\n")
# 说明：write_text 已按 utf-8 落盘
print("css/33-target-bar.css: 已创建")
print("完成 ✓")
