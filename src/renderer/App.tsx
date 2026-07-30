import React from 'react';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { WorkbenchPage } from './pages/WorkbenchPage';

export const App: React.FC = () => (
  <ConfigProvider locale={zhCN}>
    <HashRouter>
      <Routes>
        <Route path="/" element={<WorkbenchPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </ConfigProvider>
);
