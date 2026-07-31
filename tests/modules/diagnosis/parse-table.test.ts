import * as XLSX from 'xlsx';
import { parseTableBuffer } from '../../../src/modules/diagnosis/parse-table';

function makeXlsxBuffer(rows: unknown[][]): Buffer {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

describe('parseTableBuffer', () => {
  it('parses csv with first row as headers', () => {
    const csv = '广告素材,点击率\nA,6.62\nB,1.2\n';
    const { headers, body } = parseTableBuffer('data.csv', Buffer.from(csv, 'utf8'));
    expect(headers).toEqual(['广告素材', '点击率']);
    expect(body).toHaveLength(2);
    expect(body[0][0]).toBe('A');
  });

  it('skips title row when second row has known headers', () => {
    const buffer = makeXlsxBuffer([
      ['日报表仓库_第四版_有价值100条'],
      ['广告素材', '点击率', '新增设备成本'],
      ['素材A', '6.62', '12'],
      ['素材B', '1.2', '30'],
    ]);
    const { headers, body } = parseTableBuffer('sample.xlsx', buffer);
    expect(headers).toEqual(['广告素材', '点击率', '新增设备成本']);
    expect(body).toHaveLength(2);
    expect(body[0][0]).toBe('素材A');
  });

  it('uses first row as headers when it already has known aliases', () => {
    const buffer = makeXlsxBuffer([
      ['广告素材', '点击率'],
      ['素材A', '6.62'],
    ]);
    const { headers, body } = parseTableBuffer('plain.xlsx', buffer);
    expect(headers).toEqual(['广告素材', '点击率']);
    expect(body).toHaveLength(1);
  });

  it('throws Chinese error when body exceeds 20000 rows', () => {
    const lines = ['广告素材,点击率'];
    for (let i = 0; i < 20001; i += 1) {
      lines.push(`c${i},1`);
    }
    expect(() => parseTableBuffer('big.csv', Buffer.from(lines.join('\n'), 'utf8'))).toThrow(
      /超过上限/,
    );
  });
});
