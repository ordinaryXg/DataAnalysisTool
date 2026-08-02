import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Segmented, Select, Space, Table, Tag, Typography, message } from 'antd';
import { EyeOutlined, RobotOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useNavigate } from 'react-router-dom';
import {
  confidenceTagColor,
  formatConfidenceScore,
  funnelInsightLabel,
} from '../../modules/diagnosis';
import {
  AI_ROLE_OPTIONS,
  PORTFOLIO_DETAIL_MAX,
  type AiAnalyzeMode,
  type AiAnalyzeResponse,
  type AiRoleId,
} from '../../shared/ai';
import { ACTION_LABELS } from '../../shared/schema';
import type { ActionCode, DiagnosisResult } from '../../shared/types';
import { ActionTag } from '../components/ActionTag';
import { AiAnalysisModal, type AiProgressInfo } from '../components/AiAnalysisModal';
import { ImportDropZone } from '../components/ImportDropZone';
import { ResultChartDashboard } from '../components/ResultChartDashboard';
import { resizableTableComponents, useResizableColumns } from '../components/useResizableColumns';
import {
  useAnalysisStore,
  type ActionFilter,
  type ResultsViewMode,
} from '../store/analysis-store';

const { Title, Text } = Typography;

const ACTION_FILTER_OPTIONS: { value: ActionFilter; label: string }[] = [
  { value: 'all', label: '全部动作' },
  ...(Object.entries(ACTION_LABELS) as [ActionCode, string][]).map(([value, label]) => ({
    value,
    label,
  })),
];

function ConfidenceTag({ score }: { score: number }) {
  const n = formatConfidenceScore(score);
  return <Tag color={confidenceTagColor(n)}>{n}</Tag>;
}

function FunnelTag({ code }: { code: string }) {
  const color =
    code === 'funnel_ok'
      ? 'success'
      : code === 'funnel_unknown'
        ? 'default'
        : code === 'bait_mismatch'
          ? 'orange'
          : 'error';
  return <Tag color={color}>{funnelInsightLabel(code)}</Tag>;
}

export const WorkbenchPage: React.FC = () => {
  const navigate = useNavigate();
  const templates = useAnalysisStore((s) => s.templates);
  const activeTemplateId = useAnalysisStore((s) => s.activeTemplateId);
  const results = useAnalysisStore((s) => s.results);
  const rows = useAnalysisStore((s) => s.rows);
  const loading = useAnalysisStore((s) => s.loading);
  const error = useAnalysisStore((s) => s.error);
  const actionFilter = useAnalysisStore((s) => s.actionFilter);
  const viewMode = useAnalysisStore((s) => s.viewMode);
  const pageSize = useAnalysisStore((s) => s.pageSize);
  const setPageSize = useAnalysisStore((s) => s.setPageSize);
  const workbenchName = useAnalysisStore((s) => s.workbenchName);
  const sourceFileName = useAnalysisStore((s) => s.sourceFileName);
  const setActiveTemplate = useAnalysisStore((s) => s.setActiveTemplate);
  const loadTemplates = useAnalysisStore((s) => s.loadTemplates);
  const importAndAnalyze = useAnalysisStore((s) => s.importAndAnalyze);
  const importDroppedFile = useAnalysisStore((s) => s.importDroppedFile);
  const reAnalyze = useAnalysisStore((s) => s.reAnalyze);
  const exportResults = useAnalysisStore((s) => s.export);
  const setActionFilter = useAnalysisStore((s) => s.setActionFilter);
  const setViewMode = useAnalysisStore((s) => s.setViewMode);
  const drillToListByAction = useAnalysisStore((s) => s.drillToListByAction);
  const saveAiInsight = useAnalysisStore((s) => s.saveAiInsight);

  const [aiRole, setAiRole] = useState<AiRoleId>('ua_placement');
  const [aiOpen, setAiOpen] = useState(false);
  const [aiWide, setAiWide] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<AiAnalyzeResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiProgress, setAiProgress] = useState<AiProgressInfo | null>(null);
  const [aiStreamText, setAiStreamText] = useState('');
  const [aiStreamReasoning, setAiStreamReasoning] = useState('');
  const [aiStreamPhaseLabel, setAiStreamPhaseLabel] = useState<string | undefined>();
  const aiPendingTextRef = useRef('');
  const aiPendingReasoningRef = useRef('');
  const aiFlushTimerRef = useRef<number | null>(null);

  const resultIndexMap = useMemo(() => {
    const m = new Map<DiagnosisResult, number>();
    results.forEach((r, i) => m.set(r, i));
    return m;
  }, [results]);

  const flushAiStreamBuffers = useCallback(() => {
    aiFlushTimerRef.current = null;
    if (aiPendingReasoningRef.current) {
      const chunk = aiPendingReasoningRef.current;
      aiPendingReasoningRef.current = '';
      setAiStreamReasoning((prev) => prev + chunk);
    }
    if (aiPendingTextRef.current) {
      const chunk = aiPendingTextRef.current;
      aiPendingTextRef.current = '';
      setAiStreamText((prev) => prev + chunk);
    }
  }, []);

  const scheduleAiStreamFlush = useCallback(() => {
    if (aiFlushTimerRef.current != null) return;
    aiFlushTimerRef.current = window.setTimeout(() => {
      flushAiStreamBuffers();
    }, 80);
  }, [flushAiStreamBuffers]);

  useEffect(() => {
    void (async () => {
      try {
        const settings = await window.api.getSettings();
        if (settings.aiDefaultRole) setAiRole(settings.aiDefaultRole);
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const runAiAnalyze = useCallback(
    async (targets: DiagnosisResult[], mode: AiAnalyzeMode = 'single') => {
      if (!targets.length) {
        message.warning('没有可分析的素材');
        return;
      }
      if (aiLoading) {
        message.info('已有分析进行中，请稍候');
        return;
      }

      // 先打开弹窗，避免确认框/IPC 等待造成「点击无反应」
      const templateName = templates.find((t) => t.id === activeTemplateId)?.name;
      setAiWide(mode === 'single');
      setAiOpen(true);
      setAiLoading(true);
      setAiError(null);
      setAiResponse(null);
      if (aiFlushTimerRef.current != null) {
        window.clearTimeout(aiFlushTimerRef.current);
        aiFlushTimerRef.current = null;
      }
      aiPendingTextRef.current = '';
      aiPendingReasoningRef.current = '';
      setAiStreamText('');
      setAiStreamReasoning('');
      setAiStreamPhaseLabel(
        mode === 'portfolio' ? '正在进行整表 AI 分析…' : '正在连接 DeepSeek…',
      );
      setAiProgress(
        mode === 'portfolio'
          ? { current: 1, total: 1, creative: '整表组合分析', phase: 'start' }
          : { current: 1, total: targets.length, phase: 'start' },
      );

      if (mode === 'portfolio' && targets.length > PORTFOLIO_DETAIL_MAX) {
        message.info(
          `共 ${targets.length} 条：将做一次整表分析（明细约抽样 ${PORTFOLIO_DETAIL_MAX} 行，分布仍基于全量）`,
          4,
        );
      }

      const offProgress = window.api.onAiAnalyzeProgress((info) => {
        setAiProgress(info);
      });
      const offStream = window.api.onAiAnalyzeStream((ev) => {
        if (ev.deltaText) {
          aiPendingTextRef.current += ev.deltaText;
          setAiStreamPhaseLabel('正在输出分析结论…');
          scheduleAiStreamFlush();
        }
        if (ev.deltaReasoning) {
          aiPendingReasoningRef.current += ev.deltaReasoning;
          setAiStreamPhaseLabel('模型思考中…');
          scheduleAiStreamFlush();
        }
        if (ev.phase === 'error' && ev.error) {
          flushAiStreamBuffers();
          setAiError(ev.error);
        }
        if (ev.phase === 'done') {
          flushAiStreamBuffers();
        }
      });

      try {
        const res = await window.api.aiAnalyze({
          results: targets,
          role: aiRole,
          templateName,
          mode,
        });
        flushAiStreamBuffers();
        setAiResponse(res);
        if (mode === 'portfolio') {
          if (res.items[0]?.error) {
            setAiError(res.items[0].error);
          }
        } else {
          const failed = res.items.filter((i) => i.error).length;
          const success = res.items.filter((i) => !i.error && i.text).length;
          if (failed === res.items.length || success === 0) {
            setAiError(
              res.items.find((i) => i.error)?.error ??
                '全部分析失败，请检查 API Key、网络与模型设置',
            );
          } else if (failed > 0) {
            message.warning(`${failed} 条分析失败，${success} 条已完成`);
          }

          // 单条成功：按角色写入素材并持久化，详情页可查看
          if (mode === 'single' && targets.length === 1) {
            const item = res.items[0];
            if (item && !item.error && item.text) {
              const idx = resultIndexMap.get(targets[0]) ?? -1;
              if (idx >= 0) {
                try {
                  await saveAiInsight(idx, {
                    role: aiRole,
                    text: item.text,
                    reasoningContent: item.reasoningContent,
                    model: res.model,
                    analyzedAt: new Date().toISOString(),
                  });
                } catch (persistErr) {
                  message.warning(
                    persistErr instanceof Error
                      ? `分析已完成，但保存失败：${persistErr.message}`
                      : '分析已完成，但保存到工作台失败',
                  );
                }
              }
            }
          }
        }
      } catch (err) {
        setAiError(err instanceof Error ? err.message : String(err));
      } finally {
        offProgress();
        offStream();
        if (aiFlushTimerRef.current != null) {
          window.clearTimeout(aiFlushTimerRef.current);
          aiFlushTimerRef.current = null;
        }
        setAiLoading(false);
        setAiProgress(null);
        setAiStreamPhaseLabel(undefined);
      }
    },
    [
      activeTemplateId,
      aiLoading,
      aiRole,
      flushAiStreamBuffers,
      resultIndexMap,
      saveAiInsight,
      scheduleAiStreamFlush,
      templates,
    ],
  );

  const baseColumns: ColumnsType<DiagnosisResult> = useMemo(
    () => [
      {
        title: '素材',
        dataIndex: ['row', 'creative'],
        key: 'creative',
        ellipsis: true,
        width: 200,
        render: (v: string | undefined) => v ?? '—',
      },
      {
        title: '项目',
        dataIndex: ['row', 'project'],
        key: 'project',
        width: 110,
        render: (v: string | undefined) => v ?? '—',
      },
      {
        title: '渠道',
        dataIndex: ['row', 'channel'],
        key: 'channel',
        width: 120,
        render: (v: string | undefined) => v ?? '—',
      },
      {
        title: '平台',
        dataIndex: ['row', 'platform'],
        key: 'platform',
        width: 90,
        render: (v: string | undefined) => v ?? '—',
      },
      {
        title: '动作',
        dataIndex: 'action',
        key: 'action',
        width: 100,
        render: (action: ActionCode, record) => (
          <ActionTag action={action} label={record.actionLabel} />
        ),
      },
      {
        title: '置信度',
        key: 'confidence',
        width: 90,
        render: (_: unknown, r) => <ConfidenceTag score={r.confidence} />,
      },
      {
        title: '漏斗',
        key: 'funnel',
        width: 110,
        render: (_: unknown, r) => (
          <FunnelTag code={r.funnelInsight} />
        ),
      },
      {
        title: '理由',
        dataIndex: 'reason',
        key: 'reason',
        ellipsis: true,
        width: 260,
      },
      {
        title: '操作',
        key: 'ops',
        width: 168,
        fixed: 'right',
        render: (_: unknown, record) => {
          const idx = resultIndexMap.get(record) ?? -1;
          return (
            <Space size={0}>
              <Button
                type="link"
                size="small"
                icon={<EyeOutlined />}
                disabled={idx < 0}
                onClick={() => navigate(`/detail/${idx}`)}
              >
                详情
              </Button>
              <Button
                type="link"
                size="small"
                icon={<RobotOutlined />}
                disabled={idx < 0 || aiLoading}
                onClick={() => void runAiAnalyze([record], 'single')}
              >
                AI分析
              </Button>
            </Space>
          );
        },
      },
    ],
    [aiLoading, navigate, resultIndexMap, runAiAnalyze],
  );

  const { columns, scrollX } = useResizableColumns(baseColumns);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [tableScrollY, setTableScrollY] = useState(360);
  const isEmpty = rows.length === 0;

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    const el = resultsRef.current;
    if (!el) return;
    const update = () => {
      const reserved = 120;
      const h = Math.max(160, Math.floor(el.clientHeight - reserved));
      setTableScrollY(h);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, isEmpty]);

  const filtered = useMemo(() => {
    if (actionFilter === 'all') return results;
    return results.filter((r) => r.action === actionFilter);
  }, [results, actionFilter]);

  const safeViewMode: ResultsViewMode = viewMode === 'board' ? 'board' : 'list';

  return (
    <div className="page-shell workbench-page">
      <div className="workbench-toolbar">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {workbenchName || '分析工作台'}
          </Title>
          <Text type="secondary">
            {isEmpty
              ? '导入汇总快照，按策略模板输出素材汰换建议'
              : `已载入本地记录${sourceFileName ? ` · ${sourceFileName}` : ''} · ${rows.length} 条`}
          </Text>
        </div>

        {error ? (
          <Alert
            type="error"
            showIcon
            message={error}
            closable
            onClose={() => useAnalysisStore.setState({ error: null })}
          />
        ) : null}

        {isEmpty ? (
          <ImportDropZone
            disabled={loading}
            onBrowse={() => void importAndAnalyze()}
            onDropFile={(file) => void importDroppedFile(file)}
          />
        ) : null}

        <Space wrap>
          <Select
            style={{ minWidth: 240 }}
            placeholder="选择策略模板"
            value={activeTemplateId || undefined}
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
            onChange={(id) => void setActiveTemplate(id)}
            disabled={loading}
          />
          <Button loading={loading} disabled={results.length === 0} onClick={() => void reAnalyze()}>
            重新分析
          </Button>
          <Button loading={loading} disabled={results.length === 0} onClick={() => void exportResults()}>
            导出
          </Button>
          {safeViewMode === 'list' ? (
            <Select
              style={{ minWidth: 140 }}
              value={actionFilter}
              options={ACTION_FILTER_OPTIONS}
              onChange={setActionFilter}
            />
          ) : null}
        </Space>

        {!isEmpty ? (
          <Space wrap style={{ marginTop: 4 }}>
            <Select
              style={{ minWidth: 160 }}
              value={aiRole}
              disabled={aiLoading}
              options={AI_ROLE_OPTIONS.map((o) => ({
                value: o.value,
                label: o.label,
                title: o.desc,
              }))}
              onChange={setAiRole}
              popupMatchSelectWidth={false}
            />
            <Button
              type="primary"
              icon={<RobotOutlined />}
              loading={aiLoading}
              disabled={filtered.length === 0 || aiLoading}
              onClick={() => {
                void runAiAnalyze(filtered, 'portfolio');
              }}
            >
              全体AI分析
            </Button>
            <Text type="secondary" style={{ fontSize: 12 }}>
              整表一次 · 单条点表格「AI」· 支持流式输出
            </Text>
          </Space>
        ) : null}

        {!isEmpty ? (
          <div className="workbench-view-switch">
            <span className="workbench-view-switch-label">结果视图</span>
            <Segmented
              size="large"
              value={safeViewMode}
              onChange={(v) => setViewMode(v as ResultsViewMode)}
              options={[
                { label: '列表', value: 'list' },
                { label: '看板', value: 'board' },
              ]}
            />
          </div>
        ) : null}
      </div>

      {!isEmpty ? (
        <div
          ref={resultsRef}
          className={
            safeViewMode === 'list'
              ? 'workbench-results workbench-results-list'
              : 'workbench-results workbench-results-scroll'
          }
        >
          {safeViewMode === 'list' ? (
            <div className="workbench-table-wrap">
              <Table<DiagnosisResult>
                rowKey={(r) => {
                  const idx = resultIndexMap.get(r) ?? -1;
                  const d = r.row;
                  return [
                    idx >= 0 ? String(idx) : 'x',
                    d.project ?? '',
                    d.channel ?? '',
                    d.platform ?? '',
                    d.creative ?? '',
                  ].join('\u001f');
                }}
                loading={loading}
                columns={columns}
                dataSource={filtered}
                components={resizableTableComponents}
                pagination={{
                  pageSize,
                  showSizeChanger: true,
                  pageSizeOptions: [10, 20, 50, 100],
                  showTotal: (n) => `共 ${n} 条`,
                  position: ['bottomRight'],
                  onShowSizeChange: (_page, size) => {
                    if (size === 10 || size === 20 || size === 50 || size === 100) {
                      setPageSize(size);
                    }
                  },
                }}
                scroll={{ x: Math.max(scrollX, 1200), y: tableScrollY }}
                locale={{ emptyText: '暂无诊断结果' }}
              />
            </div>
          ) : (
            <ResultChartDashboard results={results} onDrillAction={drillToListByAction} />
          )}
        </div>
      ) : null}

      <AiAnalysisModal
        open={aiOpen}
        loading={aiLoading}
        role={aiRole}
        response={aiResponse}
        error={aiError}
        progress={aiProgress}
        streamText={aiStreamText}
        streamReasoning={aiStreamReasoning}
        streamPhaseLabel={aiStreamPhaseLabel}
        wide={aiWide}
        onClose={() => {
          if (!aiLoading) {
            setAiOpen(false);
            setAiProgress(null);
            setAiStreamText('');
            setAiStreamReasoning('');
            setAiStreamPhaseLabel(undefined);
          }
        }}
      />
    </div>
  );
};
