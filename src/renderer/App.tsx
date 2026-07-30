import React from 'react';
import { ConfigProvider, Layout, Menu } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TemplatesPage } from './pages/TemplatesPage';
import { WorkbenchPage } from './pages/WorkbenchPage';

const { Header, Content } = Layout;

const AppNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const selected = location.pathname.startsWith('/templates') ? '/templates' : '/';

  return (
    <Menu
      theme="dark"
      mode="horizontal"
      selectedKeys={[selected]}
      onClick={({ key }) => navigate(key)}
      items={[
        { key: '/', label: '分析工作台' },
        { key: '/templates', label: '策略模板' },
      ]}
      style={{ flex: 1, minWidth: 0 }}
    />
  );
};

export const App: React.FC = () => (
  <ConfigProvider locale={zhCN}>
    <HashRouter>
      <Layout style={{ minHeight: '100vh' }}>
        <Header style={{ display: 'flex', alignItems: 'center', gap: 16, paddingInline: 20 }}>
          <div style={{ color: '#fff', fontWeight: 600, whiteSpace: 'nowrap' }}>素材投放诊断</div>
          <AppNav />
        </Header>
        <Content>
          <Routes>
            <Route path="/" element={<WorkbenchPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Content>
      </Layout>
    </HashRouter>
  </ConfigProvider>
);
