import { EMPTY_DATA_MESSAGE, importFileBuffer } from '../../src/main/io/import-file';

describe('importFileBuffer', () => {
  it('fails when headers exist but body is empty', () => {
    const csv = '广告素材,点击率\n';
    expect(() => importFileBuffer('empty.csv', Buffer.from(csv, 'utf8'))).toThrow(EMPTY_DATA_MESSAGE);
  });

  it('imports rows missing creative values with warning', () => {
    const csv = '广告素材,点击率\n,6.62\n,1.2\n';
    const result = importFileBuffer('no-creative.csv', Buffer.from(csv, 'utf8'));
    expect(result.rows).toHaveLength(2);
    expect(result.warnings.some((w) => w.includes('缺少「广告素材」值'))).toBe(true);
  });

  it('imports rows when at least one creative is present', () => {
    const csv = '广告素材,点击率\n素材A,6.62\n,1.2\n';
    const result = importFileBuffer('partial.csv', Buffer.from(csv, 'utf8'));
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].creative).toBe('素材A');
  });

  it('imports without creative column and warns instead of blocking', () => {
    const csv = '项目英文简称,点击率\nGameA,6.62\n';
    const result = importFileBuffer('no-col.csv', Buffer.from(csv, 'utf8'));
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].project).toBe('GameA');
    expect(result.warnings.some((w) => w.includes('缺少字段「广告素材」'))).toBe(true);
  });
});
