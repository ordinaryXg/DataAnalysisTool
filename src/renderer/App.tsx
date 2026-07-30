import React from 'react';
import { ConfigProvider, Layout, Menu, Typography } from 'antd';
import {
  AppstoreOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TemplatesPage } from './pages/TemplatesPage';
import { WorkbenchPage } from './pages/WorkbenchPage';
import './app.css';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const AppSider: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const selected = location.pathname.startsWith('/templates') ? '/templates' : '/';

  return (
    <Sider width={200} theme="light" className="app-sider" style={{ borderRight: '1px solid #f0f0f0' }}>
      <div style={{ padding: '16px 20px 8px' }}>
        <Text strong style={{ fontSize: 15 }}>
          素材投放诊断
        </Text>
      </div>
      <Menu
        mode="inline"
        selectedKeys={[selected]}
        onClick={({ key }) => navigate(key)}
        items={[
          { key: '/', icon: <ExperimentOutlined />, label: '分析工作台' },
          { key: '/templates', icon: <AppstoreOutlined />, label: '策略模板' },
        ]}
        style={{ borderInlineEnd: 'none' }}
      />
    </Sider>
  );
};

export const App: React.FC = () => (
  <ConfigProvider locale={zhCN}>
    <HashRouter>
      <Layout style={{ minHeight: '100vh' }}>
        <AppSider />
        <Layout>
          <Header
            style={{
              background: '#fff',
              borderBottom: '1px solid #f0f0f0',
              paddingInline: 24,
              height: 52,
              lineHeight: '52px',
            }}
          >
            <Text type="secondary">发行素材投放结果 · 固定策略诊断</Text>
          </Header>
          <Content style={{ background: '#f5f5f5', minWidth: 0, overflow: 'auto' }}>
            <Routes>
              <Route path="/" element={<WorkbenchPage />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Content>
        </Layout>
      </Layout>
    </HashRouter>
  </ConfigProvider>
);
