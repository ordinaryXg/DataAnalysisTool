import React, { useMemo, useState } from 'react';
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

export const AiAnalysisModal: React.FC<Props> = ({
  open,
  loading,
  role,
  response,
  error,
  progress,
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

  return (
    <Modal
      open={open}
      title={title}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnClose
      afterOpenChange={(v) => {
        if (v) setActiveKeys(['0']);
      }}
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '24px 0 8px' }}>
          <Spin size="large" />
          <div style={{ marginTop: 16 }}>
            <Text>
              {progress
                ? progress.total === 1 && progress.creative === '整表组合分析'
                  ? '正在进行整表 AI 分析…'
                  : `正在分析 ${progress.current}/${progress.total}${
                      progress.creative ? `：${progress.creative}` : ''
                    }`
                : '正在连接 DeepSeek…'}
            </Text>
          </div>
          {progress ? (
            <Progress
              percent={displayPercent}
              status={progress.phase === 'error' ? 'exception' : 'active'}
              style={{ marginTop: 12, maxWidth: 400, marginInline: 'auto' }}
            />
          ) : null}
          <Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0, fontSize: 12 }}>
            思考模式较慢属正常；单条通常数十秒到数分钟。可在设置中改为 Flash + High 以加快速度。
          </Paragraph>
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
