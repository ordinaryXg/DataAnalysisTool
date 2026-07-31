import React, { useEffect } from 'react';
import { Button, ConfigProvider, Layout, Menu, Popconfirm, Typography, message } from 'antd';
import {
  AppstoreOutlined,
  BulbOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  PlusOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CreativeDetailPage } from './pages/CreativeDetailPage';
import { CreativeGeneratorPage } from './pages/CreativeGeneratorPage';
import { SettingsPage } from './pages/SettingsPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { useAnalysisStore } from './store/analysis-store';
import './app.css';

const { Sider, Content } = Layout;
const { Text } = Typography;

const AppSider: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const workbenches = useAnalysisStore((s) => s.workbenches);
  const activeWorkbenchId = useAnalysisStore((s) => s.activeWorkbenchId);
  const createWorkbench = useAnalysisStore((s) => s.createWorkbench);
  const deleteWorkbench = useAnalysisStore((s) => s.deleteWorkbench);
  const switchWorkbench = useAnalysisStore((s) => s.switchWorkbench);

  const topSelected = location.pathname.startsWith('/templates')
    ? '/templates'
    : location.pathname.startsWith('/creative-gen') ||
        location.pathname.startsWith('/market-heat')
      ? '/creative-gen'
      : location.pathname.startsWith('/settings')
        ? '/settings'
        : 'workbench-section';

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkbench(id);
      navigate('/');
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      message.error(text || '删除失败');
    }
  };

  return (
    <Sider width={240} theme="light" className="app-sider" style={{ borderRight: '1px solid #f0f0f0' }}>
      <div className="sider-inner">
        <div className="sider-top">
          <div style={{ padding: '16px 20px 8px' }}>
            <Text strong style={{ fontSize: 15 }}>
              素材投放诊断
            </Text>
          </div>

          <div className="sider-workbench-block">
            <div className="sider-root-label sider-workbench-head">
              <span>
                <ExperimentOutlined style={{ marginRight: 8 }} />
                分析工作台
              </span>
              <Button
                type="text"
                size="small"
                className="sider-wb-add"
                icon={<PlusOutlined />}
                title="新建子工作台"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  navigate('/');
                  void createWorkbench();
                }}
              />
            </div>
            <div className="sider-wb-list">
              {workbenches.length === 0 ? (
                <Text type="secondary" style={{ padding: '8px 12px', fontSize: 12 }}>
                  暂无工作台
                </Text>
              ) : (
                workbenches.map((wb) => {
                  const active =
                    topSelected === 'workbench-section' && wb.id === activeWorkbenchId;
                  return (
                    <div
                      key={wb.id}
                      className={`sider-wb-row${active ? ' is-active' : ''}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        navigate('/');
                        void switchWorkbench(wb.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          navigate('/');
                          void switchWorkbench(wb.id);
                        }
                      }}
                    >
                      <span className="sider-wb-name" title={wb.name}>
                        {wb.name}
                        {wb.rowCount > 0 ? (
                          <Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>
                            ({wb.rowCount})
                          </Text>
                        ) : null}
                      </span>
                      <Popconfirm
                        title="删除子工作台"
                        description={
                          workbenches.length <= 1
                            ? '将清空数据并重置为空工作台'
                            : '本地导入数据将一并清除'
                        }
                        okText="删除"
                        cancelText="取消"
                        okButtonProps={{ danger: true }}
                        placement="right"
                        onConfirm={(e) => {
                          e?.stopPropagation();
                          return handleDelete(wb.id);
                        }}
                        onCancel={(e) => e?.stopPropagation()}
                      >
                        <Button
                          type="text"
                          size="small"
                          danger
                          className="sider-wb-delete"
                          icon={<DeleteOutlined />}
                          title="删除"
                          aria-label="删除"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                        />
                      </Popconfirm>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Menu
            mode="inline"
            selectedKeys={
              topSelected === 'workbench-section' || topSelected === '/settings'
                ? []
                : [topSelected]
            }
            onClick={({ key }) => {
              if (key === '/templates' || key === '/creative-gen') navigate(key);
            }}
            items={[
              { key: '/templates', icon: <AppstoreOutlined />, label: '策略模板' },
              { key: '/creative-gen', icon: <BulbOutlined />, label: '创意生成器' },
            ]}
            style={{ borderInlineEnd: 'none' }}
          />
        </div>

        <div className="sider-footer">
          <button
            type="button"
            className={`sider-settings-btn${topSelected === '/settings' ? ' is-active' : ''}`}
            onClick={() => navigate('/settings')}
          >
            <SettingOutlined />
            <span>设置</span>
          </button>
        </div>
      </div>
    </Sider>
  );
};

const Bootstrap: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const bootstrap = useAnalysisStore((s) => s.bootstrap);
  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);
  return <>{children}</>;
};

export const App: React.FC = () => (
  <ConfigProvider locale={zhCN}>
    <HashRouter>
      <Bootstrap>
        <Layout className="app-root-layout">
          <AppSider />
          <Layout className="app-main-layout">
            <Content className="app-content">
              <Routes>
                <Route path="/" element={<WorkbenchPage />} />
                <Route path="/detail/:index" element={<CreativeDetailPage />} />
                <Route path="/templates" element={<TemplatesPage />} />
                <Route path="/creative-gen" element={<CreativeGeneratorPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/market-heat" element={<Navigate to="/creative-gen" replace />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Content>
          </Layout>
        </Layout>
      </Bootstrap>
    </HashRouter>
  </ConfigProvider>
);
