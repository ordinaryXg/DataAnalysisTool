import React from 'react';
import { Empty, Typography } from 'antd';
import { FireOutlined } from '@ant-design/icons';

const { Title, Text, Paragraph } = Typography;

/** 市场热度 — 预留入口，后续接外部热度/竞品数据源。 */
export const MarketHeatPage: React.FC = () => (
  <div className="page-shell page-shell-scroll">
    <div>
      <Title level={3} style={{ margin: 0 }}>
        市场热度
      </Title>
      <Text type="secondary">预留模块 · 尚未接入数据源</Text>
    </div>
    <div className="market-heat-placeholder">
      <Empty
        image={<FireOutlined style={{ fontSize: 48, color: '#fa8c16' }} />}
        description={
          <div>
            <Paragraph style={{ marginBottom: 4 }}>此处将展示品类/素材市场热度洞察</Paragraph>
            <Text type="secondary">
              计划接口：热度榜、题材趋势、竞品素材动向（待产品定稿后接入）
            </Text>
          </div>
        }
      />
    </div>
  </div>
);
