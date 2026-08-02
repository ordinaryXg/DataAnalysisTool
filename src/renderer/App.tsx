import React, { useEffect, useState } from 'react';
import { Button, ConfigProvider, Layout, Popconfirm, Typography, message } from 'antd';
import {
  AppstoreOutlined,
  BulbOutlined,
  DeleteOutlined,
  ExperimentOutlined,
  PlusOutlined,
  SettingOutlined,
  TagsOutlined,
} from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CreativeDetailPage } from './pages/CreativeDetailPage';
import { CreativeGeneratorPage } from './pages/CreativeGeneratorPage';
import { CreativeScriptResultPage } from './pages/CreativeScriptResultPage';
import { SettingsPage } from './pages/SettingsPage';
import { TagPoolPage } from './pages/TagPoolPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { WorkbenchPage } from './pages/WorkbenchPage';
import { Starfield } from './components/Starfield';
import { useAnalysisStore } from './store/analysis-store';
import { useCreativeStore } from './store/creative-store';
import { applyDocumentFontSize, applyDocumentSkin, buildAntdTheme } from './theme/skins';
import type { UiSkinId } from '../shared/skins';
import type { UiFontSize } from '../shared/settings';
import { creativeSessionRoute } from '../shared/creative-session';
import './app.css';

const { Sider, Content } = Layout;
const { Text } = Typography;

type PrimaryNav =
  | 'creative-gen'
  | 'workbench'
  | 'tag-pool'
  | 'templates'
  | 'settings';

const AppSider: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const workbenches = useAnalysisStore((s) => s.workbenches);
  const activeWorkbenchId = useAnalysisStore((s) => s.activeWorkbenchId);
  const createWorkbench = useAnalysisStore((s) => s.createWorkbench);
  const deleteWorkbench = useAnalysisStore((s) => s.deleteWorkbench);
  const switchWorkbench = useAnalysisStore((s) => s.switchWorkbench);
  const creativeSessions = useCreativeStore((s) => s.sessions);
  const activeCreativeId = useCreativeStore((s) => s.activeSessionId);
  const createCreativeSession = useCreativeStore((s) => s.createSession);
  const deleteCreativeSession = useCreativeStore((s) => s.deleteSession);
  const switchCreativeSession = useCreativeStore((s) => s.switchSession);

  const primaryNav: PrimaryNav = location.pathname.startsWith('/creative-gen')
    ? 'creative-gen'
    : location.pathname.startsWith('/tag-pool')
      ? 'tag-pool'
      : location.pathname.startsWith('/templates')
        ? 'templates'
        : location.pathname.startsWith('/settings')
          ? 'settings'
          : 'workbench';

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkbench(id);
      navigate('/');
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      message.error(text || '删除失败');
    }
  };

  const handleDeleteCreative = async (id: string) => {
    try {
      await deleteCreativeSession(id);
      const next = useCreativeStore.getState();
      const meta = next.sessions.find((s) => s.id === next.activeSessionId);
      navigate(
        meta
          ? creativeSessionRoute(meta)
          : '/creative-gen',
      );
    } catch (err) {
      const text = err instanceof Error ? err.message : String(err);
      message.error(text || '删除失败');
    }
  };

  return (
    <Sider width={248} theme="dark" className="app-sider">
      <div className="sider-inner">
        <div className="sider-top">
          <div className="sider-brand">
            <div className="sider-brand-mark">
              <span className="sider-brand-orb" aria-hidden />
              <div>
                <div className="sider-brand-title">素材投放诊断</div>
                <div className="sider-brand-sub">AETHER · GLASS</div>
              </div>
            </div>
          </div>

          <nav className="sider-nav" aria-label="主导航">
            {/* 1. 创意生成 */}
            <div className="sider-nav-group">
              <div
                className={`sider-nav-item${primaryNav === 'creative-gen' ? ' is-active' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => {
                  const active = creativeSessions.find((s) => s.id === activeCreativeId);
                  navigate(active ? creativeSessionRoute(active) : '/creative-gen');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const active = creativeSessions.find((s) => s.id === activeCreativeId);
                    navigate(active ? creativeSessionRoute(active) : '/creative-gen');
                  }
                }}
              >
                <span className="sider-nav-item-main">
                  <BulbOutlined className="sider-nav-icon" />
                  <span>创意生成</span>
                </span>
                <Button
                  type="text"
                  size="small"
                  className="sider-wb-add"
                  icon={<PlusOutlined />}
                  title="新建创意"
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    navigate('/creative-gen');
                    void createCreativeSession();
                  }}
                />
              </div>

              <div className="sider-wb-list" aria-label="创意列表">
                {creativeSessions.length === 0 ? (
                  <Text type="secondary" className="sider-wb-empty">
                    暂无创意
                  </Text>
                ) : (
                  creativeSessions.map((cs) => {
                    const active =
                      primaryNav === 'creative-gen' && cs.id === activeCreativeId;
                    return (
                      <div
                        key={cs.id}
                        className={`sider-wb-row${active ? ' is-active' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          void (async () => {
                            await switchCreativeSession(cs.id);
                            const meta = useCreativeStore
                              .getState()
                              .sessions.find((s) => s.id === cs.id);
                            navigate(
                              meta ? creativeSessionRoute(meta) : '/creative-gen',
                            );
                          })();
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            void (async () => {
                              await switchCreativeSession(cs.id);
                              const meta = useCreativeStore
                                .getState()
                                .sessions.find((s) => s.id === cs.id);
                              navigate(
                                meta ? creativeSessionRoute(meta) : '/creative-gen',
                              );
                            })();
                          }
                        }}
                      >
                        <span className="sider-wb-name" title={cs.name}>
                          {cs.name}
                          {cs.hasScript ? (
                            <Text type="secondary" style={{ fontSize: 11, marginLeft: 4 }}>
                              ·
                            </Text>
                          ) : null}
                        </span>
                        <Popconfirm
                          title="删除创意"
                          description={
                            creativeSessions.length <= 1
                              ? '将清空并重置为空创意'
                              : '该创意的脚本将一并清除'
                          }
                          okText="删除"
                          cancelText="取消"
                          okButtonProps={{ danger: true }}
                          placement="right"
                          onConfirm={(e) => {
                            e?.stopPropagation();
                            return handleDeleteCreative(cs.id);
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

            {/* 2. 分析工作 */}
            <div className="sider-nav-group">
              <div
                className={`sider-nav-item${primaryNav === 'workbench' ? ' is-active' : ''}`}
                role="button"
                tabIndex={0}
                onClick={() => navigate('/')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate('/');
                }}
              >
                <span className="sider-nav-item-main">
                  <ExperimentOutlined className="sider-nav-icon" />
                  <span>分析工作</span>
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

              <div className="sider-wb-list" aria-label="子工作台">
                {workbenches.length === 0 ? (
                  <Text type="secondary" className="sider-wb-empty">
                    暂无子工作台
                  </Text>
                ) : (
                  workbenches.map((wb) => {
                    const active =
                      primaryNav === 'workbench' && wb.id === activeWorkbenchId;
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

            {/* 3. 标签池 */}
            <button
              type="button"
              className={`sider-nav-item${primaryNav === 'tag-pool' ? ' is-active' : ''}`}
              onClick={() => navigate('/tag-pool')}
            >
              <span className="sider-nav-item-main">
                <TagsOutlined className="sider-nav-icon" />
                <span>标签池</span>
              </span>
            </button>

            {/* 4. 策略模板 */}
            <button
              type="button"
              className={`sider-nav-item${primaryNav === 'templates' ? ' is-active' : ''}`}
              onClick={() => navigate('/templates')}
            >
              <span className="sider-nav-item-main">
                <AppstoreOutlined className="sider-nav-icon" />
                <span>策略模板</span>
              </span>
            </button>
          </nav>
        </div>

        <div className="sider-footer">
          <button
            type="button"
            className={`sider-settings-btn${primaryNav === 'settings' ? ' is-active' : ''}`}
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

const Bootstrap: React.FC<{
  children: React.ReactNode;
  onAppearanceLoaded: (skin: UiSkinId, fontSize: UiFontSize) => void;
}> = ({ children, onAppearanceLoaded }) => {
  const bootstrap = useAnalysisStore((s) => s.bootstrap);
  const bootstrapCreative = useCreativeStore((s) => s.bootstrap);
  useEffect(() => {
    void (async () => {
      try {
        const settings = await window.api.getSettings();
        onAppearanceLoaded(settings.uiSkin, settings.uiFontSize);
        applyDocumentSkin(settings.uiSkin);
        applyDocumentFontSize(settings.uiFontSize);
      } catch {
        onAppearanceLoaded('aurora', 13);
        applyDocumentSkin('aurora');
        applyDocumentFontSize(13);
      }
      await Promise.all([bootstrap(), bootstrapCreative()]);
    })();
  }, [bootstrap, bootstrapCreative, onAppearanceLoaded]);
  return <>{children}</>;
};

export const App: React.FC = () => {
  const [uiSkin, setUiSkin] = useState<UiSkinId>('aurora');
  const [uiFontSize, setUiFontSize] = useState<UiFontSize>(13);
  const antdTheme = buildAntdTheme(uiSkin, uiFontSize);

  useEffect(() => {
    applyDocumentSkin(uiSkin);
  }, [uiSkin]);

  useEffect(() => {
    applyDocumentFontSize(uiFontSize);
  }, [uiFontSize]);

  useEffect(() => {
    const onSkinChange = (e: Event) => {
      const skin = (e as CustomEvent<UiSkinId>).detail;
      if (skin) setUiSkin(skin);
    };
    window.addEventListener('app-skin-change', onSkinChange);
    return () => window.removeEventListener('app-skin-change', onSkinChange);
  }, []);

  useEffect(() => {
    const onFontSizeChange = (e: Event) => {
      const size = (e as CustomEvent<UiFontSize>).detail;
      if (size) setUiFontSize(size);
    };
    window.addEventListener('app-font-size-change', onFontSizeChange);
    return () => window.removeEventListener('app-font-size-change', onFontSizeChange);
  }, []);

  return (
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <HashRouter>
        <Bootstrap
          onAppearanceLoaded={(skin, fontSize) => {
            setUiSkin(skin);
            setUiFontSize(fontSize);
          }}
        >
          <div className="app-shell">
            <Starfield />
            <header className="app-titlebar" aria-hidden>
              <div className="app-titlebar-drag">
                <span className="app-titlebar-label">素材投放诊断</span>
              </div>
            </header>
            <Layout className="app-root-layout">
              <AppSider />
              <Layout className="app-main-layout">
                <Content className="app-content">
                  <Routes>
                    <Route path="/" element={<WorkbenchPage />} />
                    <Route path="/detail/:index" element={<CreativeDetailPage />} />
                    <Route path="/creative-gen" element={<CreativeGeneratorPage />} />
                    <Route
                      path="/creative-gen/result"
                      element={<CreativeScriptResultPage />}
                    />
                    <Route path="/tag-pool" element={<TagPoolPage />} />
                    <Route path="/templates" element={<TemplatesPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Content>
              </Layout>
            </Layout>
          </div>
        </Bootstrap>
      </HashRouter>
    </ConfigProvider>
  );
};
