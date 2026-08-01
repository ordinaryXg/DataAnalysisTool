import React, { useMemo } from 'react';
import { Typography } from 'antd';

const { Paragraph, Title } = Typography;

/** 简易 Markdown：标题/列表，避免再引依赖 */
export function SimpleMarkdown({ text }: { text: string }) {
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
