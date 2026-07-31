import fs from 'fs';
import os from 'os';
import path from 'path';
import { diagnoseRows } from '../../src/modules/diagnosis';
import { getDefaultTemplate } from '../../src/modules/diagnosis';
import { exportDiagnosisToXlsx } from '../../src/main/io/export-results';
import { importFileFromPath } from '../../src/main/io/import-file';
import type { StrategyTemplate } from '../../src/shared/types';

const SAMPLE =
  process.env.SAMPLE_XLSX ??
  'e:\\LIVE_WorkBuddy\\数据资产\\日报表仓库_第四版_有价值100条.xlsx';

function summarize(results: ReturnType<typeof diagnoseRows>) {
  const byAction: Record<string, number> = {};
  for (const r of results) {
    byAction[r.action] = (byAction[r.action] ?? 0) + 1;
  }
  const emptyReason = results.filter((r) => !r.reason || r.reason.trim() === '').length;
  return { total: results.length, byAction, emptyReason };
}

describe('§11 端到端验收 smoke', () => {
  const exists = fs.existsSync(SAMPLE);

  (exists ? test : test.skip)('样例 xlsx：每条有动作 + 非空理由，可导出', () => {
    const imported = importFileFromPath(SAMPLE);
    expect('needMapping' in imported && imported.needMapping).toBeFalsy();
    if ('needMapping' in imported) return;

    expect(imported.rows.length).toBeGreaterThan(0);
    const template = getDefaultTemplate();
    const results = diagnoseRows(imported.rows, template);
    const summary = summarize(results);

    expect(summary.emptyReason).toBe(0);
    expect(results.every((r) => r.actionLabel.length > 0)).toBe(true);

    const dest = path.join(os.tmpdir(), `diagnosis-e2e-${Date.now()}.xlsx`);
    exportDiagnosisToXlsx(results, dest);
    expect(fs.existsSync(dest)).toBe(true);
    const stat = fs.statSync(dest);
    expect(stat.size).toBeGreaterThan(100);
    fs.unlinkSync(dest);

    // eslint-disable-next-line no-console
    console.log('[e2e] sample summary', JSON.stringify({ warnings: imported.warnings, summary }));
  });

  (exists ? test : test.skip)('修改模板阈值后重新分析，结论变化', () => {
    const imported = importFileFromPath(SAMPLE);
    if ('needMapping' in imported) return;

    const base = getDefaultTemplate();
    const tight: StrategyTemplate = {
      ...base,
      id: 'tight',
      name: 'tight',
      rules: base.rules.map((r) =>
        r.metric === 'cpi' ? { ...r, value: 0.01 } : r.metric === 'roi_d7' ? { ...r, value: 10 } : r,
      ),
    };

    const a = diagnoseRows(imported.rows, base);
    const b = diagnoseRows(imported.rows, tight);
    const changed = a.filter((r, i) => r.action !== b[i].action).length;
    expect(changed).toBeGreaterThan(0);
    // eslint-disable-next-line no-console
    console.log('[e2e] threshold change', { changed, total: a.length });
  });

  test('缺少 creative 的行标记无法诊断', () => {
    const template = getDefaultTemplate();
    const results = diagnoseRows([{ cpi: 10, roi_d7: 0.3 }, { creative: 'ok', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 }], template);
    expect(results[0].action).toBe('undetermined');
    expect(results[0].reason.length).toBeGreaterThan(0);
    expect(results[1].action).not.toBe('undetermined');
  });

  test('单行与多行均可分析', () => {
    const template = getDefaultTemplate();
    const row = { creative: 'one', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 };
    const one = diagnoseRows([row], template);
    const many = diagnoseRows([row, { ...row, creative: 'two' }, { ...row, creative: 'three' }], template);
    expect(one).toHaveLength(1);
    expect(many).toHaveLength(3);
    expect(one[0].reason.length).toBeGreaterThan(0);
    expect(many.every((r) => r.reason.length > 0)).toBe(true);
  });

  test('导出含动作与理由列', () => {
    const template = getDefaultTemplate();
    const results = diagnoseRows(
      [{ creative: 'export-me', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 }],
      template,
    );
    const dest = path.join(os.tmpdir(), `diagnosis-export-${Date.now()}.xlsx`);
    exportDiagnosisToXlsx(results, dest);
    const XLSX = require('xlsx') as typeof import('xlsx');
    const wb = XLSX.readFile(dest);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
    expect(json[0]['动作']).toBeTruthy();
    expect(json[0]['理由']).toBeTruthy();
    fs.unlinkSync(dest);
  });
});
