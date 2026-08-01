import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Collapse, Modal, Progress, Spin, Typography } from 'antd';
import { AI_ROLE_OPTIONS, type AiAnalyzeResponse, type AiRoleId } from '../../shared/ai';

const { Paragraph, Text, Title } = Typography;

export type AiProgressInfo = {
  current: number;
  total: number;
  creative?: string;
  phase: 'start' | 'done' | 'error';
  error?: string;
};

type Props = {
  open: boolean;
  loading: boolean;
  role: AiRoleId;
  response: AiAnalyzeResponse | null;
  error: string | null;
  progress: AiProgressInfo | null;
  /** 流式累计正文 */
  streamText?: string;
  /** 流式累计思考 */
  streamReasoning?: string;
  /** 当前流式阶段文案 */
  streamPhaseLabel?: string;
  /** 单条分析用更宽弹窗 */
  wide?: boolean;
  onClose: () => void;
};

function roleLabel(role: AiRoleId): string {
  return AI_ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role;
}

/** 简易 Markdown：标题/列表/粗体，避免再引依赖 */
function SimpleMarkdown({ text }: { text: string }) {
  const blocks = useMemo(() => text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean), [text]);

  return (
    <div className="ai-md">
      {blocks.map((block, i) => {
        if (/^###\s+/.test(block)) {
          return (
            <Title key={i} level={5} style={{ marginTop: 12, marginBottom: 6 }}>
              {block.replace(/^###\s+/, '')}
            </Title>
          );
        }
        if (/^##\s+/.test(block)) {
          return (
            <Title key={i} level={4} style={{ marginTop: 14, marginBottom: 6 }}>
              {block.replace(/^##\s+/, '')}
            </Title>
          );
        }
        const lines = block.split('\n');
        const isList = lines.every((l) => /^[-*]\s+/.test(l) || l.trim() === '');
        if (isList) {
          return (
            <ul key={i} style={{ margin: '0 0 8px', paddingLeft: 20 }}>
              {lines
                .filter((l) => l.trim())
                .map((l, j) => (
                  <li key={j}>{l.replace(/^[-*]\s+/, '')}</li>
                ))}
            </ul>
          );
        }
        return (
          <Paragraph key={i} style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}>
            {block}
          </Paragraph>
        );
      })}
    </div>
  );
}

function StreamPanel({
  text,
  reasoning,
  phaseLabel,
}: {
  text: string;
  reasoning: string;
  phaseLabel?: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [text, reasoning]);

  const hasContent = Boolean(text || reasoning);
  return (
    <div style={{ textAlign: 'left', marginTop: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Spin size="small" />
        <Text type="secondary">{phaseLabel || '正在生成…'}</Text>
      </div>
      {reasoning ? (
        <Collapse
          defaultActiveKey={text ? [] : ['reasoning']}
          style={{ marginBottom: 12 }}
          items={[
            {
              key: 'reasoning',
              label: '思考过程（实时）',
              children: (
                <Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                  {reasoning}
                  <span className="ai-stream-caret">▍</span>
                </Paragraph>
              ),
            },
          ]}
        />
      ) : null}
      {text ? (
        <div>
          <SimpleMarkdown text={text} />
          <span className="ai-stream-caret">▍</span>
        </div>
      ) : null}
      {!hasContent ? (
        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
          已连接模型，等待首个 token…
        </Paragraph>
      ) : null}
      <div ref={endRef} />
    </div>
  );
}

export const AiAnalysisModal: React.FC<Props> = ({
  open,
  loading,
  role,
  response,
  error,
  progress,
  streamText = '',
  streamReasoning = '',
  streamPhaseLabel,
  wide = false,
  onClose,
}) => {
  const [activeKeys, setActiveKeys] = useState<string | string[]>(['0']);

  const title = loading
    ? 'AI 分析进行中…'
    : `AI 分析 · ${roleLabel(role)}${response ? ` · ${response.model}` : ''}`;

  const percent =
    progress && progress.total > 0
      ? Math.round(((progress.current - (progress.phase === 'start' ? 1 : 0)) / progress.total) * 100)
      : 0;
  const displayPercent =
    progress && progress.phase !== 'start'
      ? Math.round((progress.current / progress.total) * 100)
      : Math.max(0, Math.min(99, percent));

  const isPortfolioProgress =
    progress?.total === 1 && progress?.creative === '整表组合分析';
  const defaultPhase =
    streamPhaseLabel ||
    (isPortfolioProgress
      ? '正在进行整表 AI 分析…'
      : progress
        ? `正在分析 ${progress.current}/${progress.total}${
            progress.creative ? `：${progress.creative}` : ''
          }`
        : '正在连接 DeepSeek…');

  return (
    <Modal
      open={open}
      title={title}
      onCancel={onClose}
      footer={null}
      width={wide ? 1080 : 880}
      style={{ top: 40 }}
      styles={{ body: { maxHeight: 'calc(100vh - 160px)', overflowY: 'auto' } }}
      destroyOnClose
      afterOpenChange={(v) => {
        if (v) setActiveKeys(['0']);
      }}
    >
      {loading ? (
        <div style={{ padding: '8px 0' }}>
          {!streamText && !streamReasoning ? (
            <div style={{ textAlign: 'center', marginBottom: 8 }}>
              <Spin size="large" />
              {progress ? (
                <Progress
                  percent={displayPercent}
                  status={progress.phase === 'error' ? 'exception' : 'active'}
                  style={{ marginTop: 12, maxWidth: 400, marginInline: 'auto' }}
                />
              ) : null}
            </div>
          ) : null}
          <StreamPanel text={streamText} reasoning={streamReasoning} phaseLabel={defaultPhase} />
        </div>
      ) : null}

      {error && !loading ? <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} /> : null}

      {!loading && response ? (
        response.items.length === 1 ? (
          <div>
            <Text type="secondary">
              {[response.items[0].creative, response.items[0].project, response.items[0].channel]
                .filter(Boolean)
                .join(' · ') || '素材'}
            </Text>
            {response.items[0].error ? (
              <Alert type="error" showIcon message={response.items[0].error} style={{ marginTop: 12 }} />
            ) : (
              <>
                <div style={{ marginTop: 12 }}>
                  <SimpleMarkdown text={response.items[0].text} />
                </div>
                {response.items[0].reasoningContent ? (
                  <Collapse
                    style={{ marginTop: 16 }}
                    items={[
                      {
                        key: 'reasoning',
                        label: '思考过程（可选展开）',
                        children: (
                          <Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                            {response.items[0].reasoningContent}
                          </Paragraph>
                        ),
                      },
                    ]}
                  />
                ) : null}
              </>
            )}
          </div>
        ) : (
          <Collapse
            activeKey={activeKeys}
            onChange={setActiveKeys}
            items={response.items.map((item, idx) => ({
              key: String(idx),
              label: (
                <span>
                  {item.creative || `素材 #${idx + 1}`}
                  {item.error ? (
                    <Text type="danger" style={{ marginLeft: 8 }}>
                      失败
                    </Text>
                  ) : null}
                </span>
              ),
              children: item.error ? (
                <Alert type="error" showIcon message={item.error} />
              ) : (
                <>
                  <SimpleMarkdown text={item.text} />
                  {item.reasoningContent ? (
                    <Collapse
                      style={{ marginTop: 12 }}
                      items={[
                        {
                          key: 'r',
                          label: '思考过程',
                          children: (
                            <Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                              {item.reasoningContent}
                            </Paragraph>
                          ),
                        },
                      ]}
                    />
                  ) : null}
                </>
              ),
            }))}
          />
        )
      ) : null}
    </Modal>
  );
};
