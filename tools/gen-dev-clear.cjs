#!/usr/bin/env node
/* 새 기기(clear) 레이어 좌표 → renderer/dev-clear-coords.js
 * 오삼지 레이어를 갈아 끼울 때: assets/device/clear/ 에 PNG + coords.json 넣고 `node tools/gen-dev-clear.cjs`
 * 역할(ROLES)은 장현님 11-29 5071 조작: ◀▶ 탭, ✓ 들어가기, 뒤로 = 조작부 아래, 주황 옆키 = 전원, 빔프 전원 = 홀로그램
 * v37 파일 이름은 옛 이름이라(옆 주황 = back, 위 알약 = minimize) 여기서 역할로 바꿔 읽는다. v38부터는 back/power 그대로. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'assets', 'device', 'clear');
const c = JSON.parse(fs.readFileSync(path.join(dir, 'coords.json'), 'utf8'));
const has = (n) => fs.existsSync(path.join(dir, n + '.png'));

// 버튼 역할 → 파일 이름 (v38: power 파일이 있으면 그대로, 없으면 v37 이름으로)
const v38 = has('power');
const ROLES = {
  left: 'keyL', ok: 'keyOK', right: 'keyR',
  back: v38 ? 'back' : 'minimize',
  power: v38 ? 'power' : 'back',
  beam: 'beamPower'
};
const GLOW = { left: 'keyLGlow', ok: 'keyOKGlow', right: 'keyRGlow' };

const out = { canvas: c.canvas, press: c.press || 2, layers: {}, buttons: {} };
for (const [name, box] of Object.entries(c.layers)) {
  if (!has(name)) throw new Error('파일 없음: ' + name + '.png');
  out.layers[name] = box;
}
for (const [role, file] of Object.entries(ROLES)) {
  const hit = (c.hitbox && c.hitbox[file]) || c.layers[file];
  if (!hit) throw new Error('좌표 없음: ' + file);
  out.buttons[role] = { file, on: has(file + 'On') ? file + 'On' : null, glow: GLOW[role] || null, hit };
}
out.lens = { file: 'lens', glow: has('lensGlow') ? 'lensGlow' : null };
const lens = c.layers.lens;
out.lensCenter = [lens.x + lens.w / 2, lens.y + lens.h / 2];

const js = '/* 자동 생성: node tools/gen-dev-clear.cjs (assets/device/clear/coords.json). 손으로 고치지 않는다 */\n'
  + 'window.DEV_CLEAR = ' + JSON.stringify(out, null, 1) + ';\n';
fs.writeFileSync(path.join(root, 'renderer', 'dev-clear-coords.js'), js);
console.log('ok', Object.keys(out.layers).length, 'layers', Object.keys(out.buttons).join(','), 'lens', out.lensCenter);
