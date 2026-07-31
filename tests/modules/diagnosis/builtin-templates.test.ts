import {
  getBuiltinTemplates,
  getDefaultTemplate,
  getMatch3CasualTemplate,
  getSlgTemplate,
} from '../../../src/modules/diagnosis/default-template';
import { validateTemplate } from '../../../src/modules/diagnosis/validate-template';
import {
  assertImportFileAllowed,
  IMPORT_MAX_BYTES,
} from '../../../src/shared/import-limits';

describe('builtin templates', () => {
  test('包含通用、SLG、二合三消/休闲三类内置', () => {
    const ids = getBuiltinTemplates().map((t) => t.id);
    expect(ids).toEqual([
      'builtin-general-mobile',
      'builtin-slg',
      'builtin-match3-casual',
    ]);
  });

  test('三类模板均通过校验', () => {
    for (const t of [
      getDefaultTemplate(),
      getSlgTemplate(),
      getMatch3CasualTemplate(),
    ]) {
      expect(validateTemplate(t).ok).toBe(true);
      expect(t.builtin).toBe(true);
    }
  });

  test('SLG 质量层含七留且 ROI_D7 门槛低于休闲', () => {
    const slg = getSlgTemplate();
    const casual = getMatch3CasualTemplate();
    const slgRoi = slg.rules.find((r) => r.metric === 'roi_d7')!;
    const casualRoi = casual.rules.find((r) => r.metric === 'roi_d7')!;
    expect(slg.rules.some((r) => r.metric === 'retain_d7' && r.enabled)).toBe(true);
    expect(slgRoi.value).toBeLessThan(casualRoi.value);
  });
});

describe('import limits', () => {
  test('拒绝不支持的扩展名', () => {
    expect(() => assertImportFileAllowed('a.txt', 100)).toThrow(/xlsx/);
  });

  test('拒绝超大文件', () => {
    expect(() => assertImportFileAllowed('a.xlsx', IMPORT_MAX_BYTES + 1)).toThrow(/20MB/);
  });

  test('允许合规文件', () => {
    expect(() => assertImportFileAllowed('a.csv', 1024)).not.toThrow();
  });
});
