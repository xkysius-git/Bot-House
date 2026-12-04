# ui/ — 앱이 쓰는 보조 PNG (아트 레이어 아님)

`assets/device/clear/` 의 아트 레이어(v37·v38, 오사지)와 섞이지 않도록 앱 쪽에서 만든 UI 보조 그림만 둡니다.

## keyLEmb / keyOKEmb / keyREmb.png

누를 때 조작부 3키의 각인(`< ✓ >`)이 흰 발광에 묻히지 않게 `styles.css` 의 `.dc-emb` 가 곱하기(multiply)로 얹는 **어두운 시안 층의 마스크**입니다.

- 모양 = 같은 키의 `keyLGlow` / `keyOKGlow` / `keyRGlow` 알파를 2.3배로 정규화(최대 255)한 것. 좌표·크기는 Glow와 동일해서 각인과 정확히 겹칩니다.
- Glow 아트가 바뀌면 아래로 다시 만들면 됩니다 (Pillow):

```python
from PIL import Image
import numpy as np
for src, out in (("keyLGlow","keyLEmb"), ("keyOKGlow","keyOKEmb"), ("keyRGlow","keyREmb")):
    im = Image.open(f"assets/device/clear/{src}.png").convert("RGBA")
    a = np.clip(np.array(im)[..., 3].astype(float) * 2.3, 0, 255)
    m = Image.new("RGBA", im.size, (255, 255, 255, 0))
    m.putalpha(Image.fromarray(a.astype(np.uint8)))
    m.save(f"assets/device/clear/ui/{out}.png")
```

색은 CSS(`.dc-emb { background-color: #0b4a63 }`)가 정하므로 PNG 알파만 쓰입니다.
