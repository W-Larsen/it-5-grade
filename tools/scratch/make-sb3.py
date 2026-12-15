#!/usr/bin/env python3
"""Builds the Scratch files for lessons 6 and 7: Bit as a sprite, a "computer city" backdrop, starter and ready projects.

Usage: python tools/scratch/make-sb3.py [steps-dir]
Writes lesson-06-scratch/assets/{bit.sprite3, bit-start.sb3, bit-ready.sb3} and lesson-07-game/assets/{pong-start.sb3, pong-ready.sb3}.
With steps-dir it also writes step-1..step-4 and pong-1..pong-4 .sb3 (the guides' screenshots are taken from them).
"""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "lesson-06-scratch" / "assets"
INK = "#16193A"

# ---------- costumes (same drawing as the lesson mascot, no CSS) ----------
def bit_svg(legs, eyes, mouth, ant="#FFC93C", lift=0):
    body = (
        f'<g transform="translate(0 {-lift})">'
        f'<line x1="60" y1="31" x2="60" y2="14" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
        f'<circle cx="60" cy="11" r="7" fill="{ant}" stroke="{INK}" stroke-width="3"/>'
        f'<rect x="15" y="30" width="90" height="80" rx="20" fill="#FF8A3D" stroke="{INK}" stroke-width="4"/>'
        f'<path d="M53 32h14v18l-7-4-7 4z" fill="#FFD7B5" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
        f"{eyes}"
        '<ellipse cx="29" cy="88" rx="7" ry="4" fill="#FF5E7E" opacity=".5"/>'
        '<ellipse cx="91" cy="88" rx="7" ry="4" fill="#FF5E7E" opacity=".5"/>'
        f"{mouth}</g>"
    )
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="104" viewBox="0 0 120 130">'
        '<ellipse cx="60" cy="124" rx="32" ry="5" fill="#16193A" opacity=".15"/>'
        f"{legs}{body}</svg>"
    )

EYES_OPEN = (
    f'<ellipse cx="44" cy="70" rx="11.5" ry="13.5" fill="#fff" stroke="{INK}" stroke-width="3"/>'
    f'<ellipse cx="76" cy="70" rx="11.5" ry="13.5" fill="#fff" stroke="{INK}" stroke-width="3"/>'
    f'<circle cx="48" cy="72" r="6.5" fill="{INK}"/><circle cx="80" cy="72" r="6.5" fill="{INK}"/>'
    '<circle cx="50.5" cy="69" r="2.2" fill="#fff"/><circle cx="82.5" cy="69" r="2.2" fill="#fff"/>'
)
EYES_HAPPY = (
    f'<path d="M34 72 Q44 60 54 72" fill="none" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>'
    f'<path d="M66 72 Q76 60 86 72" fill="none" stroke="{INK}" stroke-width="4.5" stroke-linecap="round"/>'
)
SMILE = f'<path d="M51 90 Q60 99 69 90" fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round"/>'
GRIN = f'<path d="M49 88 Q60 104 71 88 Z" fill="#fff" stroke="{INK}" stroke-width="3.5" stroke-linejoin="round"/>'
LEGS_STAND = f'<rect x="40" y="104" width="13" height="16" rx="5" fill="{INK}"/><rect x="67" y="104" width="13" height="16" rx="5" fill="{INK}"/>'
LEGS_STEP = (
    f'<rect x="40" y="104" width="13" height="16" rx="5" fill="{INK}" transform="rotate(25 46 106)"/>'
    f'<rect x="67" y="104" width="13" height="16" rx="5" fill="{INK}" transform="rotate(-25 73 106)"/>'
)

COSTUMES = [
    ("біт-1", bit_svg(LEGS_STAND, EYES_OPEN, SMILE)),
    ("біт-2", bit_svg(LEGS_STEP, EYES_OPEN, SMILE, lift=4)),
    ("біт-радий", bit_svg(LEGS_STAND, EYES_HAPPY, GRIN, ant="#FFF3B0", lift=2)),
]

# ---------- backdrop: a light circuit board, the "city" inside the computer ----------
def backdrop_svg():
    traces = []
    for y, xs in ((60, (0, 150, 190, 330)), (150, (90, 260, 300, 480)), (250, (0, 120, 160, 360)), (320, (220, 400, 440, 480))):
        a, b, c, d = xs
        traces.append(f'<path d="M{a} {y}H{b}L{c} {y - 24}H{d}" fill="none" stroke="#C9D5EC" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')
        traces.append(f'<circle cx="{b}" cy="{y}" r="7" fill="#C9D5EC"/><circle cx="{c}" cy="{y - 24}" r="7" fill="#C9D5EC"/>')
    chips = []
    for x, y, w, h, col, label in ((30, 280, 90, 56, "#7A5CFA", "CPU"), (370, 20, 90, 56, "#0B8FB0", "RAM"), (360, 230, 96, 48, "#2BAA6B", "DISK")):
        pins = "".join(f'<rect x="{x + 10 + i * 18}" y="{y - 8}" width="6" height="10" rx="2" fill="{INK}"/>'
                       f'<rect x="{x + 10 + i * 18}" y="{y + h - 2}" width="6" height="10" rx="2" fill="{INK}"/>' for i in range(w // 18))
        chips.append(f'{pins}<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{col}" stroke="{INK}" stroke-width="4"/>'
                     f'<text x="{x + w / 2}" y="{y + h / 2 + 7}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="20" fill="#fff">{label}</text>')
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360" viewBox="0 0 480 360">'
        '<rect width="480" height="360" fill="#E9F0FB"/>'
        + "".join(traces) + "".join(chips) + "</svg>"
    )

# ---------- blocks ----------
class Script:
    """Builds Scratch 3 block JSON; one Script per top-level stack."""
    def __init__(self, blocks, prefix, x, y):
        self.blocks, self.prefix, self.n, self.pos, self.last = blocks, prefix, 0, (x, y), None

    def _id(self):
        self.n += 1
        return f"{self.prefix}{self.n}"

    def add(self, opcode, inputs=None, fields=None, shadows=()):
        bid = self._id()
        block = {"opcode": opcode, "next": None, "parent": self.last, "inputs": inputs or {}, "fields": fields or {},
                 "shadow": False, "topLevel": self.last is None}
        if self.last is None:
            block["x"], block["y"] = self.pos
        else:
            self.blocks[self.last]["next"] = bid
        self.blocks[bid] = block
        for sid, sblock in shadows:
            sblock["parent"] = bid
            self.blocks[sid] = sblock
        self.last = bid
        return self

num = lambda v: [1, [4, str(v)]]
text = lambda v: [1, [10, str(v)]]

def say_hello(b):
    Script(b, "h", 40, 40).add("event_whenflagclicked") \
        .add("motion_gotoxy", {"X": num(0), "Y": num(0)}) \
        .add("looks_sayforsecs", {"MESSAGE": text("Привіт! Я Біт!"), "SECS": num(2)})

def arrow(b, key, prefix, x, y, opcode, field, value, costume=True):
    s = Script(b, prefix, x, y).add("event_whenkeypressed", fields={"KEY_OPTION": [key, None]}) \
        .add(opcode, {field: num(value)})
    if costume:
        s.add("looks_nextcostume")

def click_happy(b):
    shadow = ("k_menu", {"opcode": "looks_costume", "next": None, "inputs": {}, "fields": {"COSTUME": ["біт-радий", None]},
                         "shadow": True, "topLevel": False})
    Script(b, "k", 430, 400).add("event_whenthisspriteclicked") \
        .add("looks_switchcostumeto", {"COSTUME": [1, "k_menu"]}, shadows=[shadow]) \
        .add("looks_sayforsecs", {"MESSAGE": text("Ой, лоскотно!"), "SECS": num(1)}) \
        .add("looks_switchcostumeto", {"COSTUME": [1, "k_menu2"]},
             shadows=[("k_menu2", {"opcode": "looks_costume", "next": None, "inputs": {}, "fields": {"COSTUME": ["біт-1", None]},
                                   "shadow": True, "topLevel": False})])

def blocks_for(step):
    """step 0: nothing · 1: hello · 2: + right arrow · 3: + all arrows · 4 (ready): + click."""
    b = {}
    if step >= 1:
        say_hello(b)
    if step >= 2:
        arrow(b, "right arrow", "r", 40, 260, "motion_changexby", "DX", 10)
    if step >= 3:
        arrow(b, "left arrow", "l", 40, 480, "motion_changexby", "DX", -10)
        arrow(b, "up arrow", "u", 430, 40, "motion_changeyby", "DY", 10, costume=False)
        arrow(b, "down arrow", "d", 430, 220, "motion_changeyby", "DY", -10, costume=False)
    if step >= 4:
        click_happy(b)
    return b

# ---------- packaging ----------
def asset(svg):
    data = svg.encode("utf-8")
    md5 = hashlib.md5(data).hexdigest()
    return md5, data

def costume_entry(name, svg, cx, cy):
    md5, data = asset(svg)
    return {"name": name, "bitmapResolution": 1, "dataFormat": "svg", "assetId": md5, "md5ext": md5 + ".svg",
            "rotationCenterX": cx, "rotationCenterY": cy}, (md5 + ".svg", data)

def bit_target(step):
    costumes, files = [], []
    for name, svg in COSTUMES:
        entry, f = costume_entry(name, svg, 60, 65)
        costumes.append(entry); files.append(f)
    target = {"isStage": False, "name": "Біт", "variables": {}, "lists": {}, "broadcasts": {}, "blocks": blocks_for(step),
              "comments": {}, "currentCostume": 0, "costumes": costumes, "sounds": [], "volume": 100, "layerOrder": 1,
              "visible": True, "x": 0, "y": 0, "size": 100, "direction": 90, "draggable": False, "rotationStyle": "all around"}
    return target, files

def project(step):
    stage_costume, stage_file = costume_entry("місто", backdrop_svg(), 240, 180)
    stage = {"isStage": True, "name": "Stage", "variables": {}, "lists": {}, "broadcasts": {}, "blocks": {}, "comments": {},
             "currentCostume": 0, "costumes": [stage_costume], "sounds": [], "volume": 100, "layerOrder": 0, "tempo": 60,
             "videoTransparency": 50, "videoState": "on", "textToSpeechLanguage": None}
    bit, files = bit_target(step)
    meta = {"semver": "3.0.0", "vm": "0.2.0", "agent": "it-5-grade/make-sb3.py"}
    return {"targets": [stage, bit], "monitors": [], "extensions": [], "meta": meta}, [stage_file] + files

def write_zip(path, main_name, main_json, files):
    path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(main_name, json.dumps(main_json, ensure_ascii=False))
        for name, data in dict(files).items():
            z.writestr(name, data)
    print("wrote", path)

# ---------- lesson 7: «Біт відбиває м'ячик» ----------
OUT7 = ROOT / "lesson-07-game" / "assets"
BIT_Y = -120          # Bit stands on the lava strip as the paddle
LAVA_Y, LAVA_H = -172, 16
VAR_ID, VAR_NAME = "var_score", "очки"

def ball_svg():
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30">'
            f'<circle cx="15" cy="15" r="12.5" fill="#FF5E7E" stroke="{INK}" stroke-width="2.8"/>'
            '<path d="M4 13 Q15 20 26 13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'
            '<circle cx="10" cy="8.5" r="2.6" fill="#fff" opacity=".8"/></svg>')

def lava_svg():
    d = "M0 7" + "".join(f" Q{x + 10} 1 {x + 20} 7 T{x + 40} 7" for x in range(0, 480, 40))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="{LAVA_H}" viewBox="0 0 480 {LAVA_H}">'
            f'<path d="{d} V{LAVA_H} H0z" fill="#FF5E3A" stroke="{INK}" stroke-width="2.5"/>'
            '<path d="M0 12 H480" stroke="#FFC93C" stroke-width="2.5" stroke-dasharray="14 22"/></svg>')

def node(opcode, inputs=None, fields=None, sub=None, cond=None, rep=None, menu=None, mutation=None):
    """One block. sub: nested stack (SUBSTACK); cond: boolean block (CONDITION);
    rep: {input: (reporter node, default shadow)}; menu: (input, shadow opcode, field, value)."""
    return dict(opcode=opcode, inputs=inputs or {}, fields=fields or {}, sub=sub, cond=cond, rep=rep or {}, menu=menu, mutation=mutation)

class Tree:
    """Writes nested node stacks into Scratch 3 block JSON."""
    def __init__(self, blocks, prefix):
        self.blocks, self.prefix, self.n = blocks, prefix, 0

    def _id(self):
        self.n += 1
        return f"{self.prefix}{self.n}"

    def emit(self, nd, parent, top=False, pos=None):
        bid = self._id()
        block = {"opcode": nd["opcode"], "next": None, "parent": parent, "inputs": dict(nd["inputs"]), "fields": nd["fields"],
                 "shadow": False, "topLevel": top}
        if top:
            block["x"], block["y"] = pos
        if nd["mutation"]:
            block["mutation"] = nd["mutation"]
        self.blocks[bid] = block
        if nd["sub"]:
            block["inputs"]["SUBSTACK"] = [2, self.stack(nd["sub"], bid)]
        if nd["cond"]:
            block["inputs"]["CONDITION"] = [2, self.emit(nd["cond"], bid)]
        for name, (rnode, default) in nd["rep"].items():
            block["inputs"][name] = [3, self.emit(rnode, bid), default]
        if nd["menu"]:
            name, opcode, field, value = nd["menu"]
            sid = self._id()
            self.blocks[sid] = {"opcode": opcode, "next": None, "parent": bid, "inputs": {}, "fields": {field: [value, None]},
                                "shadow": True, "topLevel": False}
            block["inputs"][name] = [1, sid]
        return bid

    def stack(self, nodes, parent=None, pos=None):
        first = prev = None
        for nd in nodes:
            bid = self.emit(nd, prev or parent, top=pos is not None and prev is None, pos=pos)
            if prev:
                self.blocks[prev]["next"] = bid
            else:
                first = bid
            prev = bid
        return first

flag = lambda: node("event_whenflagclicked")
key = lambda k: node("event_whenkeypressed", fields={"KEY_OPTION": [k, None]})
goto = lambda x, y: node("motion_gotoxy", {"X": num(x), "Y": num(y)})
touching = lambda who: node("sensing_touchingobject", menu=("TOUCHINGOBJECTMENU", "sensing_touchingobjectmenu", "TOUCHINGOBJECTMENU", who))
set_var = lambda v: node("data_setvariableto", {"VALUE": text(v)}, {"VARIABLE": [VAR_NAME, VAR_ID]})
change_var = lambda v: node("data_changevariableby", {"VALUE": num(v)}, {"VARIABLE": [VAR_NAME, VAR_ID]})
stop_all = lambda: node("control_stop", fields={"STOP_OPTION": ["all", None]},
                        mutation={"tagName": "mutation", "children": [], "hasnext": "false"})
point_random = lambda: node("motion_pointindirection", rep={"DIRECTION": (
    node("operator_random", {"FROM": num(-45), "TO": num(45)}), [8, "90"])})

PONG_READY = 5

def pong_blocks(sprite, step):
    """step 0: nothing · 1: Bit paddle · 2: + ball flies · 3: + bounces off Bit · 4: + score · 5 (ready): + lava ends the game."""
    b = {}
    if sprite == "bit" and step >= 1:
        t = Tree(b, "b")
        t.stack([flag(), goto(0, BIT_Y)], pos=(40, 40))
        t.stack([key("left arrow"), node("motion_changexby", {"DX": num(-15)})], pos=(40, 200))
        t.stack([key("right arrow"), node("motion_changexby", {"DX": num(15)})], pos=(40, 330))
    if sprite == "ball" and step >= 2:
        hit = [point_random()] + ([change_var(1)] if step >= 4 else []) + [node("motion_movesteps", {"STEPS": num(15)})]
        loop = [node("motion_movesteps", {"STEPS": num(8)}), node("motion_ifonedgebounce")]
        if step >= 3:
            loop.append(node("control_if", cond=touching("Біт"), sub=hit))
        if step >= 5:
            loop.append(node("control_if", cond=touching("Лава"), sub=[
                node("looks_sayforsecs", {"MESSAGE": text("Гру закінчено!"), "SECS": num(2)}), stop_all()]))
        start = [flag()] + ([set_var(0)] if step >= 4 else []) + [goto(0, 100), node("motion_pointindirection", {"DIRECTION": [1, [8, "150"]]})]
        Tree(b, "m").stack(start + [node("control_forever", sub=loop)], pos=(40, 40))
    return b

def sprite_target(name, costumes, x, y, layer, blocks):
    entries, files = [], []
    for cname, svg, cx, cy in costumes:
        entry, f = costume_entry(cname, svg, cx, cy)
        entries.append(entry); files.append(f)
    return {"isStage": False, "name": name, "variables": {}, "lists": {}, "broadcasts": {}, "blocks": blocks, "comments": {},
            "currentCostume": 0, "costumes": entries, "sounds": [], "volume": 100, "layerOrder": layer, "visible": True,
            "x": x, "y": y, "size": 100, "direction": 90, "draggable": False, "rotationStyle": "all around"}, files

def pong_project(step):
    ready = step >= 4                                   # the variable exists from step 4 on
    stage_costume, stage_file = costume_entry("місто", backdrop_svg(), 240, 180)
    stage = {"isStage": True, "name": "Stage", "variables": {VAR_ID: [VAR_NAME, 0]} if ready else {}, "lists": {}, "broadcasts": {},
             "blocks": {}, "comments": {}, "currentCostume": 0, "costumes": [stage_costume], "sounds": [], "volume": 100,
             "layerOrder": 0, "tempo": 60, "videoTransparency": 50, "videoState": "on", "textToSpeechLanguage": None}
    lava, f1 = sprite_target("Лава", [("лава", lava_svg(), 240, LAVA_H / 2)], 0, LAVA_Y, 1, {})
    bit, f2 = sprite_target("Біт", [(n, svg, 60, 65) for n, svg in COSTUMES], 0, BIT_Y, 2, pong_blocks("bit", step))
    ball, f3 = sprite_target("М'ячик", [("м'ячик", ball_svg(), 15, 15)], 0, 100, 3, pong_blocks("ball", step))
    ball["direction"] = 150
    monitors = [{"id": VAR_ID, "mode": "default", "opcode": "data_variable", "params": {"VARIABLE": VAR_NAME}, "spriteName": None,
                 "value": 0, "width": 0, "height": 0, "x": 5, "y": 5, "visible": True, "sliderMin": 0, "sliderMax": 100,
                 "isDiscrete": True}] if ready else []
    meta = {"semver": "3.0.0", "vm": "0.2.0", "agent": "it-5-grade/make-sb3.py"}
    # Bit first in the sprite list, so the editor opens with Bit selected; layerOrder keeps lava at the back.
    return {"targets": [stage, bit, ball, lava], "monitors": monitors, "extensions": [], "meta": meta}, [stage_file] + f1 + f2 + f3

def main():
    for step, name in ((0, "pong-start.sb3"), (PONG_READY, "pong-ready.sb3")):
        proj, files = pong_project(step)
        write_zip(OUT7 / name, "project.json", proj, files)
    proj, files = project(0)
    write_zip(OUT / "bit-start.sb3", "project.json", proj, files)
    proj, files = project(4)
    write_zip(OUT / "bit-ready.sb3", "project.json", proj, files)
    sprite, files = bit_target(0)
    sprite.pop("layerOrder")
    write_zip(OUT / "bit.sprite3", "sprite.json", sprite, files)
    if len(sys.argv) > 1:
        steps = Path(sys.argv[1])
        for step in range(1, 5):
            proj, files = project(step)
            write_zip(steps / f"step-{step}.sb3", "project.json", proj, files)
        for step in range(1, PONG_READY):
            proj, files = pong_project(step)
            write_zip(steps / f"pong-{step}.sb3", "project.json", proj, files)

if __name__ == "__main__":
    main()
