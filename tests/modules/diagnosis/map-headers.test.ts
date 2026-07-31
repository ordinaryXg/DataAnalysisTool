import { mapHeaders, rowsFromMatrix } from '../../../src/modules/diagnosis/map-headers';

test('映射样例中文表头', () => {
  const { mapping } = mapHeaders(['广告素材', '点击率', '7日包含变现ROI']);
  expect(Object.values(mapping)).toEqual(expect.arrayContaining(['creative', 'ctr', 'roi_d7']));
});

test('rowsFromMatrix 产出 SnapshotRow 并规范化比率', () => {
  const rows = rowsFromMatrix(
    ['广告素材', '点击率', '新增设备成本'],
    [['素材A', 6.62, 17.34]],
  );
  expect(rows[0].creative).toBe('素材A');
  expect(rows[0].ctr).toBeCloseTo(0.0662);
  expect(rows[0].cpi).toBe(17.34);
});
