import {
  applyCreativeExportTemplate,
  getDefaultCreativeExportTemplate,
  renderCreativeExportMarkdown,
} from '../../../src/modules/creative/export-template';
import { generateCreativeScripts } from '../../../src/modules/creative/generator';

describe('creative export template', () => {
  it('renders default template with filled placeholders', () => {
    const [doc] = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
      count: 3,
    });
    const md = renderCreativeExportMarkdown(doc);
    expect(md).toContain(`# ${doc.conceptName}_策划脚本`);
    expect(md).toContain('## 一、创意定位 · 基本配置');
    expect(md).toContain('## 二、创意策划');
    expect(md).toContain(doc.hookDirection);
    expect(md).not.toContain('{{conceptName}}');
  });

  it('applies custom template placeholders', () => {
    const md = applyCreativeExportTemplate('Hello {{conceptName}} / {{durationSec}}', {
      conceptName: '测试',
      durationSec: '60',
    });
    expect(md).toBe('Hello 测试 / 60');
  });

  it('default template is non-empty', () => {
    expect(getDefaultCreativeExportTemplate().length).toBeGreaterThan(200);
  });
});
