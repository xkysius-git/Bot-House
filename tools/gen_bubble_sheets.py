"""Build 512x640 app sprite sheets for the bubble trio (oiji / osanji / osaji)
from Oyonji's separated 64x64 layers (body / eyes / attached / floating).

Rows (house.js NEW_ROWS): 0 idle, 1 emotion, 2 work, 3 sleep, 4 walk. 4 frames x 128px.
Motion is baked per frame: body bob, attached bubbles wobble, floating bubbles drift up.
Optional eye layers eyes_closed / eyes_focus / eyes_happy replace open eyes per row.

usage: python tools/gen_bubble_sheets.py <layers_dir> [--keep-emotion oiji]
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'sprites'
CELL, SCALE, COLS = 128, 2, 4

# per-frame offsets in 64px layer units: (body_dy, attached_dx, attached_dy, floating_dy)
MOTION = {
    'idle':    [(0, 0, 0, 0), (1, 0, 1, -1), (1, 1, 1, -2), (0, 0, 0, -1)],
    'emotion': [(0, 0, 0, 0), (-1, 0, -1, -2), (-2, 1, -2, -3), (-1, 0, -1, -1)],
    'work':    [(0, 0, 0, 0), (1, 0, 1, -1), (0, 1, 0, -2), (1, 0, 1, -1)],
    'sleep':   [(0, 0, 0, 0), (1, 0, 1, -1), (1, 0, 1, -1), (0, 0, 0, 0)],
    'walk':    [(0, 0, 0, 0), (-1, 1, -1, -1), (0, 0, 0, -2), (-1, -1, -1, -1)],
}
ROWS = {'idle': 0, 'emotion': 1, 'work': 2, 'sleep': 3, 'walk': 4}
VIEW = {'idle': 'front', 'emotion': 'front', 'work': 'iso', 'sleep': 'front', 'walk': 'iso'}
EYES = {'idle': 'eyes', 'emotion': 'eyes_happy', 'work': 'eyes_focus', 'sleep': 'eyes_closed', 'walk': 'eyes'}


def layer(d, cid, view, name):
    # per-character layer, else shared eye-expression layer (layers_eyes/<name>_<view>.png next to <d>)
    for p in (d / f'{cid}_{view}_{name}.png', d.parent / 'layers_eyes' / f'{name}_{view}.png'):
        if p.exists():
            return Image.open(p).convert('RGBA')
    return None


def frame(d, cid, anim, i):
    view = VIEW[anim]
    body, att, flo = (layer(d, cid, view, n) for n in ('body', 'attached', 'floating'))
    eyes = layer(d, cid, view, EYES[anim]) or layer(d, cid, view, 'eyes')
    bdy, adx, ady, fdy = MOTION[anim][i]
    c = Image.new('RGBA', (64, 64))
    if flo: c.alpha_composite(flo, (0, max(-8, fdy)))
    if body: c.alpha_composite(body, (0, bdy))
    if eyes: c.alpha_composite(eyes, (0, bdy))
    if att: c.alpha_composite(att, (adx, ady))
    return c.resize((64 * SCALE, 64 * SCALE), Image.NEAREST)


def build(d, cid, keep_emotion):
    sheet = Image.new('RGBA', (CELL * COLS, CELL * 5))
    old = OUT / f'{cid}.png'
    old_img = Image.open(old).convert('RGBA') if old.exists() else None
    for anim, row in ROWS.items():
        if anim == 'emotion' and keep_emotion and old_img:
            box = (0, row * CELL, CELL * COLS, (row + 1) * CELL)
            sheet.paste(old_img.crop(box), (0, row * CELL))
            continue
        for i in range(COLS):
            sheet.alpha_composite(frame(d, cid, anim, i), (i * CELL, row * CELL))
    sheet.save(old)
    print('wrote', old)


if __name__ == '__main__':
    d = Path(sys.argv[1])
    keep = sys.argv[sys.argv.index('--keep-emotion') + 1].split(',') if '--keep-emotion' in sys.argv else []
    for cid in ('oiji', 'osanji', 'osaji'):
        build(d, cid, cid in keep)
