import React, { useEffect, useState } from 'react';
import { Alert, Collapse, Space, Spin, Typography } from 'antd';

const { Text, Paragraph } = Typography;

/** 流式输出面板：计时器与正文隔离，避免拖垮整页向导 */
export const AiStreamPanel = React.memo(function AiStreamPanel(props: {
  title: string;
  hint: string;
  contentLabel?: string;
  startedAt: number | null;
  phase: 'reasoning' | 'content' | 'done' | 'error';
  reasoning: string;
  text: string;
  endRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { title, hint, contentLabel = '生成正文…', startedAt, phase, reasoning, text, endRef } =
    props;
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (startedAt == null) return;
    setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    const tick = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(tick);
  }, [startedAt]);

  return (
    <div className="cg-ai-storyboard-panel">
      <Alert
        type="info"
        showIcon
        message={
          <Space size={8} wrap>
            <Spin size="small" />
            <span>{title}</span>
            <Text type="secondary">已用时 {elapsedSec}s</Text>
            <Text type="secondary">
              {phase === 'reasoning'
                ? '思考中…'
                : phase === 'content'
                  ? contentLabel
                  : '处理中…'}
            </Text>
          </Space>
        }
        description={hint}
        style={{ marginBottom: 12 }}
      />
      <div className="cg-ai-stream-box">
        {reasoning ? (
          <Collapse
            size="small"
            defaultActiveKey={text ? [] : ['reasoning']}
            style={{ marginBottom: 10 }}
            items={[
              {
                key: 'reasoning',
                label: '思考过程（实时）',
                children: (
                  <Paragraph
                    type="secondary"
                    style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontSize: 12 }}
                  >
                    {reasoning}
                    {phase === 'reasoning' ? <span className="ai-stream-caret">▍</span> : null}
                  </Paragraph>
                ),
              },
            ]}
          />
        ) : null}
        {text ? (
          <pre className="cg-ai-stream-pre">
            {text}
            {phase === 'content' ? <span className="ai-stream-caret">▍</span> : null}
          </pre>
        ) : (
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            已连接模型，等待首个 token…
          </Paragraph>
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
});
