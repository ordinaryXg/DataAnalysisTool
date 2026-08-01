import fs from 'fs';
import path from 'path';

const text = fs.readFileSync('e:/工作信息/手游素材钩子具体实现方式180种.md', 'utf8');
const lines = text.split(/\r?\n/);

const GROUP_META = {
  1: { key: 'visual_impact', label: '视觉冲击' },
  2: { key: 'emotion_conflict', label: '情绪冲突' },
  3: { key: 'suspense_curiosity', label: '悬念好奇' },
  4: { key: 'fail_challenge', label: '失败挑战' },
  5: { key: 'choice_decision', label: '选择决策' },
  6: { key: 'number_impact', label: '数字冲击' },
  7: { key: 'gacha_unbox', label: '开箱抽卡' },
  8: { key: 'asmr_satisfy', label: 'ASMR满足感' },
  9: { key: 'contrast_compare', label: '反差对比' },
  10: { key: 'pain_question', label: '痛点拷问' },
  11: { key: 'benefit_welfare', label: '利益福利' },
  12: { key: 'social_conform', label: '社交从众' },
  13: { key: 'nostalgia_resonate', label: '情怀共鸣' },
  14: { key: 'ugc_real', label: '真人UGC' },
  15: { key: 'narrative_story', label: '叙事故事' },
  16: { key: 'audio_sfx', label: '音效音频' },
  17: { key: 'gameplay_show', label: '玩法展示' },
  18: { key: 'ai_fx', label: 'AI特效' },
};

const LABEL_FIX = {
  排行榜: '排行榜冲击',
  '"Is it cake?"迷惑': '蛋糕真假迷惑',
  '"评论区自取"': '评论区自取',
};

let cur = null;
const items = [];
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const g = line.match(/^## (\d+)\.\s*(.+)$/);
  if (g) {
    cur = +g[1];
    continue;
  }
  const h = line.match(/^### (\d+)\.(\d+)\s+(.+)$/);
  if (!h || cur == null) continue;
  let desc = '';
  for (let j = i + 1; j < Math.min(i + 10, lines.length); j++) {
    if (lines[j].startsWith('- **画面**')) {
      const cut = lines[j].indexOf('：');
      desc = cut >= 0 ? lines[j].slice(cut + 1).trim() : '';
      break;
    }
  }
  if (desc.length > 48) desc = `${desc.slice(0, 48)}…`;
  let label = h[3].trim();
  if (LABEL_FIX[label]) label = LABEL_FIX[label];
  label = label.replace(/^["“]|["”]$/g, '');
  const major = +h[1];
  const minor = +h[2];
  const id = `hook.g${String(major).padStart(2, '0')}_${String(minor).padStart(2, '0')}`;
  items.push({
    id,
    label,
    group: GROUP_META[major].key,
    description: desc,
  });
}

const esc = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const catalogLines = items
  .map(
    (it) =>
      `  { id: '${it.id}', label: '${esc(it.label)}', dimension: 'hook', group: '${it.group}', description: '${esc(it.description)}' },`,
  )
  .join('\n');

const groupKeys = Object.values(GROUP_META).map((g) => g.key);
const outDir = path.resolve('scripts/.tmp-hooks');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'hooks-catalog.txt'), catalogLines, 'utf8');
fs.writeFileSync(
  path.join(outDir, 'meta.json'),
  JSON.stringify(
    {
      groupKeys,
      labels: Object.fromEntries(Object.values(GROUP_META).map((g) => [g.key, g.label])),
      count: items.length,
      bad: items.filter((i) => [...i.label].length < 4 || [...i.label].length > 12),
    },
    null,
    2,
  ),
  'utf8',
);
console.log('count', items.length, 'bad', items.filter((i) => [...i.label].length < 4 || [...i.label].length > 12));
