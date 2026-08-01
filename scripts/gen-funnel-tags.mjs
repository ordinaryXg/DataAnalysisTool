import fs from 'fs';
import path from 'path';

const SPECS = [
  {
    file: 'e:/工作信息/手游素材交互环节具体实现方式.md',
    dim: 'interaction',
    idPrefix: 'interact',
    groupPrefix: 'ix',
    out: 'scripts/.tmp-funnel/interaction.txt',
    meta: 'scripts/.tmp-funnel/interaction-meta.json',
  },
  {
    file: 'e:/工作信息/手游素材转化环节具体实现方式.md',
    dim: 'conversion',
    idPrefix: 'convert',
    groupPrefix: 'cv',
    out: 'scripts/.tmp-funnel/conversion.txt',
    meta: 'scripts/.tmp-funnel/conversion-meta.json',
  },
  {
    file: 'e:/工作信息/手游素材号召CTA环节具体实现方式.md',
    dim: 'cta',
    idPrefix: 'cta',
    groupPrefix: 'cta',
    out: 'scripts/.tmp-funnel/cta.txt',
    meta: 'scripts/.tmp-funnel/cta-meta.json',
  },
];

function slugGroup(title, idx, prefix) {
  // keep English-ish keys from index
  return `${prefix}_${String(idx).padStart(2, '0')}`;
}

function fixLabel(label) {
  let l = label.trim().replace(/^["“]|["”]$/g, '');
  // shorten / pad for 2–12 display
  const chars = [...l];
  if (chars.length > 12) l = chars.slice(0, 12).join('');
  if ([...l].length < 2) l = `${l}标签`;
  return l;
}

function parseDoc(text) {
  const lines = text.split(/\r?\n/);
  const groups = [];
  let cur = null;
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const g = line.match(/^## (\d+)\.\s*(.+)$/);
    if (g) {
      const title = g[2]
        .replace(/（.*?）/g, '')
        .replace(/\(.*?\)/g, '')
        .trim();
      cur = { n: +g[1], title };
      groups.push(cur);
      continue;
    }
    const h = line.match(/^### (\d+)\.(\d+)\s+(.+)$/);
    if (!h || !cur) continue;
    let desc = '';
    for (let j = i + 1; j < Math.min(i + 12, lines.length); j++) {
      if (lines[j].startsWith('- **画面**') || lines[j].startsWith('- **节奏**')) {
        const cut = Math.max(lines[j].indexOf('：'), lines[j].indexOf(':'));
        if (cut >= 0) desc = lines[j].slice(cut + 1).trim();
        if (lines[j].startsWith('- **画面**')) break;
      }
    }
    if (desc.length > 48) desc = `${desc.slice(0, 48)}…`;
    items.push({
      major: +h[1],
      minor: +h[2],
      label: fixLabel(h[3]),
      desc,
      groupTitle: cur.title,
      groupN: cur.n,
    });
  }
  return { groups, items };
}

function esc(s) {
  return s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

fs.mkdirSync('scripts/.tmp-funnel', { recursive: true });

for (const spec of SPECS) {
  const text = fs.readFileSync(spec.file, 'utf8');
  const { groups, items } = parseDoc(text);
  const groupKeys = groups.map((g) => slugGroup(g.title, g.n, spec.groupPrefix));
  const groupLabels = Object.fromEntries(
    groups.map((g, i) => [groupKeys[i], g.title.replace(/类交互$|类转化$|型CTA$|设计$/, (m) => m).slice(0, 12)]),
  );
  // cleaner labels: strip trailing 类交互/类转化 etc
  for (const g of groups) {
    const key = slugGroup(g.title, g.n, spec.groupPrefix);
    let lab = g.title
      .replace(/类交互$/, '')
      .replace(/类转化$/, '')
      .replace(/型CTA$/, '')
      .replace(/转化$/, '')
      .trim();
    if ([...lab].length > 12) lab = [...lab].slice(0, 12).join('');
    groupLabels[key] = lab;
  }

  const lines = items.map((it) => {
    const group = slugGroup(it.groupTitle, it.groupN, spec.groupPrefix);
    const id = `${spec.idPrefix}.g${String(it.major).padStart(2, '0')}_${String(it.minor).padStart(2, '0')}`;
    return `  { id: '${id}', label: '${esc(it.label)}', dimension: '${spec.dim}', group: '${group}', description: '${esc(it.desc)}' },`;
  });

  fs.writeFileSync(spec.out, lines.join('\n'), 'utf8');
  fs.writeFileSync(
    spec.meta,
    JSON.stringify(
      {
        dim: spec.dim,
        count: items.length,
        groupKeys,
        groupLabels,
        sample: items.slice(0, 3),
        bad: items.filter((i) => [...i.label].length < 2 || [...i.label].length > 12),
      },
      null,
      2,
    ),
    'utf8',
  );
  console.log(spec.dim, items.length, 'groups', groups.length, 'bad', items.filter((i) => [...i.label].length < 2 || [...i.label].length > 12).length);
}
