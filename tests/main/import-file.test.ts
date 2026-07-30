import { EMPTY_DATA_MESSAGE, importFileBuffer } from '../../src/main/import-file';

describe('importFileBuffer', () => {
  it('fails when headers exist but body is empty', () => {
    const csv = '广告素材,点击率\n';
    expect(() => importFileBuffer('empty.csv', Buffer.from(csv, 'utf8'))).toThrow(EMPTY_DATA_MESSAGE);
  });

  it('fails when no row has a creative value', () => {
    const csv = '广告素材,点击率\n,6.62\n,1.2\n';
    expect(() => importFileBuffer('no-creative.csv', Buffer.from(csv, 'utf8'))).toThrow(
      EMPTY_DATA_MESSAGE,
    );
  });

  it('imports rows when at least one creative is present', () => {
    const csv = '广告素材,点击率\n素材A,6.62\n,1.2\n';
    const result = importFileBuffer('partial.csv', Buffer.from(csv, 'utf8'));
    expect('needMapping' in result).toBe(false);
    if ('needMapping' in result) return;
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0].creative).toBe('素材A');
  });
});
