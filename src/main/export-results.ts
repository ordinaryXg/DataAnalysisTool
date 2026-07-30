import * as XLSX from 'xlsx';
import type { DiagnosisResult } from '../shared/types';

export function exportDiagnosisToXlsx(results: DiagnosisResult[], destPath: string): void {
  const rows = results.map((r) => ({
    项目: r.row.project ?? '',
    渠道: r.row.channel ?? '',
    平台: r.row.platform ?? '',
    素材: r.row.creative ?? '',
    动作: r.actionLabel,
    理由: r.reason,
    efficiency: r.efficiency,
    quality: r.quality,
    置信度: r.confidence,
    置信等级: r.confidenceLevel,
    漏斗洞察: r.funnelInsightLabel,
    异常: r.anomalies.join('；'),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, '诊断结果');
  XLSX.writeFile(workbook, destPath);
}
