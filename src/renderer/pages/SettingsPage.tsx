import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Card,
  Divider,
  Form,
  Input,
  Menu,
  Select,
  Space,
  Tabs,
  Typography,
  message,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  AppstoreOutlined,
  BgColorsOutlined,
  ExportOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  InfoCircleOutlined,
  RobotOutlined,
  ToolOutlined,
  UndoOutlined,
} from '@ant-design/icons';
import { getDefaultRolePrompts } from '../../modules/ai';
import {
  CREATIVE_EXPORT_PLACEHOLDERS,
  getDefaultCreativeExportTemplate,
} from '../../modules/creative';
import {
  AI_ANALYZE_ROLE_OPTIONS,
  AI_ROLE_OPTIONS,
  DEEPSEEK_DEFAULT_BASE_URL,
  type AiRoleId,
} from '../../shared/ai';
import {
  DEFAULT_APP_SETTINGS,
  UI_FONT_SIZE_OPTIONS,
  mergeAppSettings,
  type AppSettings,
  type UiFontSize,
} from '../../shared/settings';
import { UI_SKIN_OPTIONS, type UiSkinId } from '../../shared/skins';
import { useAnalysisStore } from '../store/analysis-store';
import { applyDocumentFontSize, applyDocumentSkin } from '../theme/skins';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

type SettingsSectionId =
  | 'skin'
  | 'workbench'
  | 'creative'
  | 'export-template'
  | 'ai-api'
  | 'ai-roles'
  | 'storage'
  | 'about';

type SectionMeta = {
  id: SettingsSectionId;
  title: string;
  desc: string;
};

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const SECTION_META: Record<SettingsSectionId, SectionMeta> = {
  skin: {
    id: 'skin',
    title: '皮肤与字体',
    desc: '切换界面外观与正文字号，即时预览并自动保存。',
  },
  workbench: {
    id: 'workbench',
    title: '工作台默认',
    desc: '影响导入分析前的默认策略与结果区展示习惯；修改后自动保存。',
  },
  creative: {
    id: 'creative',
    title: '创意生成器',
    desc: '创意定位改由侧栏「标签池」启用标签驱动；此处仅保留说明。',
  },
  'export-template': {
    id: 'export-template',
    title: '导出模板',
    desc: '编辑创意生成器导出的 Markdown 策划脚本结构；修改后自动保存。',
  },
  'ai-api': {
    id: 'ai-api',
    title: 'AI 接口',
    desc: 'DeepSeek 密钥与模型；密钥仅保存在本机，修改后自动保存。',
  },
  'ai-roles': {
    id: 'ai-roles',
    title: '角色 Prompt',
    desc: '编辑发行投放 / 创意策划的 system prompt；修改后自动保存。',
  },
  storage: {
    id: 'storage',
    title: '数据与存储',
    desc: '工作台、策略模板、设置均保存在本机用户目录。',
  },
  about: {
    id: 'about',
    title: '关于',
    desc: '应用信息与设置项说明。',
  },
};

function dispatchSkinChange(skin: UiSkinId) {
  applyDocumentSkin(skin);
  window.dispatchEvent(new CustomEvent('app-skin-change', { detail: skin }));
}

function dispatchFontSizeChange(size: UiFontSize) {
  applyDocumentFontSize(size);
  window.dispatchEvent(new CustomEvent('app-font-size-change', { detail: size }));
}

function serializeSettingsForCompare(s: AppSettings, defaultExportTpl: string): string {
  const exportTpl =
    typeof s.creativeExportTemplate === 'string' &&
    s.creativeExportTemplate.trim() === defaultExportTpl.trim()
      ? ''
      : (s.creativeExportTemplate ?? '');
  return JSON.stringify({
    ...s,
    creativeExportTemplate: exportTpl,
    // 标签池由独立页管理，不参与本页对比
    enabledTagIds: undefined,
    customTags: undefined,
    removedTagIds: undefined,
  });
}

/**
 * 设置页：左侧分类 + 右侧表单；修改即时自动保存（与标签池一致）。
 */
export const SettingsPage: React.FC = () => {
  const defaults = getDefaultRolePrompts();
  const defaultExportTpl = getDefaultCreativeExportTemplate();
  const templates = useAnalysisStore((s) => s.templates);
  const applySettingsPrefs = useAnalysisStore((s) => s.applySettingsPrefs);
  const [form] = Form.useForm<AppSettings>();
  const uiSkin = Form.useWatch('uiSkin', form) as UiSkinId | undefined;
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [section, setSection] = useState<SettingsSectionId>('skin');
  const [appInfo, setAppInfo] = useState<{
    name: string;
    version: string;
    userDataPath: string;
  } | null>(null);

  const hydratedRef = useRef(false);
  const lastPersistedKeyRef = useRef('');
  const saveSeqRef = useRef(0);
  const persistTimerRef = useRef<number | null>(null);

  const menuItems: MenuProps['items'] = useMemo(
    () => [
      { key: 'skin', icon: <BgColorsOutlined />, label: '皮肤与字体' },
      { key: 'workbench', icon: <AppstoreOutlined />, label: '工作台默认' },
      { key: 'creative', icon: <ToolOutlined />, label: '创意生成器' },
      { key: 'export-template', icon: <ExportOutlined />, label: '导出模板' },
      { key: 'ai-api', icon: <RobotOutlined />, label: 'AI 接口' },
      { key: 'ai-roles', icon: <FileTextOutlined />, label: '角色 Prompt' },
      { key: 'storage', icon: <FolderOpenOutlined />, label: '数据与存储' },
      { key: 'about', icon: <InfoCircleOutlined />, label: '关于' },
    ],
    [],
  );

  const persistNow = useCallback(async () => {
    if (!hydratedRef.current || loading) return;
    const values = form.getFieldsValue(true) as AppSettings;
    const key = serializeSettingsForCompare(values, defaultExportTpl);
    if (key === lastPersistedKeyRef.current) return;

    const seq = ++saveSeqRef.current;
    setSaveStatus('saving');
    try {
      let exportTpl =
        typeof values.creativeExportTemplate === 'string' ? values.creativeExportTemplate : '';
      if (exportTpl.trim() === defaultExportTpl.trim()) {
        exportTpl = '';
      }
      // 不传标签池字段：主进程 patch 会保留库内最新启用/自定义/移除集
      const {
        enabledTagIds: _ignoreEnabled,
        customTags: _ignoreCustom,
        removedTagIds: _ignoreRemoved,
        ...rest
      } = values;
      const saved = await window.api.patchSettings({
        ...rest,
        creativeExportTemplate: exportTpl,
      });
      if (seq !== saveSeqRef.current) return;
      applySettingsPrefs(saved);
      dispatchSkinChange(saved.uiSkin);
      dispatchFontSizeChange(saved.uiFontSize);
      window.dispatchEvent(new CustomEvent('app-settings-saved', { detail: saved }));
      lastPersistedKeyRef.current = serializeSettingsForCompare(
        {
          ...saved,
          creativeExportTemplate: saved.creativeExportTemplate.trim() || defaultExportTpl,
        },
        defaultExportTpl,
      );
      setSaveStatus('saved');
    } catch (err) {
      if (seq !== saveSeqRef.current) return;
      setSaveStatus('error');
      message.error(err instanceof Error ? err.message : '保存失败');
    }
  }, [applySettingsPrefs, defaultExportTpl, form, loading]);

  const schedulePersist = useCallback(
    (delayMs = 320) => {
      if (!hydratedRef.current || loading) return;
      if (persistTimerRef.current != null) {
        window.clearTimeout(persistTimerRef.current);
      }
      persistTimerRef.current = window.setTimeout(() => {
        persistTimerRef.current = null;
        void persistNow();
      }, delayMs);
    },
    [loading, persistNow],
  );

  useEffect(() => {
    return () => {
      if (persistTimerRef.current != null) {
        window.clearTimeout(persistTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      hydratedRef.current = false;
      try {
        const [settings, info] = await Promise.all([
          window.api.getSettings(),
          window.api.getAppInfo(),
        ]);
        const merged = mergeAppSettings(settings);
        const formValues = {
          ...merged,
          creativeExportTemplate:
            merged.creativeExportTemplate.trim() || defaultExportTpl,
        };
        form.setFieldsValue(formValues);
        lastPersistedKeyRef.current = serializeSettingsForCompare(
          formValues,
          defaultExportTpl,
        );
        setAppInfo(info);
        hydratedRef.current = true;
        setSaveStatus('idle');
      } catch (err) {
        message.error(err instanceof Error ? err.message : '加载设置失败');
        form.setFieldsValue(DEFAULT_APP_SETTINGS);
        hydratedRef.current = true;
      } finally {
        setLoading(false);
      }
    })();
  }, [defaultExportTpl, form]);

  const restoreRoleDefaults = (role: AiRoleId) => {
    const pair = defaults[role];
    form.setFieldValue(['aiRolePrompts', role, 'single'], pair.single);
    form.setFieldValue(['aiRolePrompts', role, 'portfolio'], pair.portfolio);
    schedulePersist();
    message.info(
      `已填入「${AI_ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role}」内置默认`,
    );
  };

  const restoreExportTemplateDefault = () => {
    form.setFieldValue('creativeExportTemplate', defaultExportTpl);
    schedulePersist();
    message.info('已恢复内置导出模板');
  };

  const openDataDir = async () => {
    try {
      const dir = await window.api.openUserDataPath();
      message.success(`已打开：${dir}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '无法打开目录');
    }
  };

  const statusText =
    saveStatus === 'saving'
      ? '保存中…'
      : saveStatus === 'saved'
        ? '已自动保存'
        : saveStatus === 'error'
          ? '保存失败'
          : '修改后自动保存';

  const meta = SECTION_META[section];
  const panel = (id: SettingsSectionId, node: React.ReactNode) =>
    section === id ? (
      <div className="settings-panel" key={id}>
        {node}
      </div>
    ) : null;

  return (
    <div className="page-shell settings-page">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            设置
          </Title>
          <Text type="secondary">按分类管理外观、工作台、AI 与本地数据</Text>
        </div>
        <Text
          type={saveStatus === 'error' ? 'danger' : 'secondary'}
          style={{ fontSize: 13 }}
        >
          {loading ? '加载中…' : statusText}
        </Text>
      </div>

      <div className="settings-layout">
        <aside className="settings-sider">
          <Menu
            mode="inline"
            className="settings-menu"
            selectedKeys={[section]}
            items={menuItems}
            onClick={({ key }) => {
              if (key in SECTION_META) setSection(key as SettingsSectionId);
            }}
          />
        </aside>

        <div className="settings-content">
          <div className="settings-content-header">
            <Title level={4} style={{ margin: 0 }}>
              {meta.title}
            </Title>
            <Paragraph type="secondary" style={{ margin: '6px 0 0' }}>
              {meta.desc}
            </Paragraph>
          </div>

          <Form
            form={form}
            layout="vertical"
            disabled={loading}
            className="settings-form"
            preserve
            onValuesChange={(changed) => {
              const keys = Object.keys(changed);
              const heavy = keys.some(
                (k) =>
                  k === 'creativeExportTemplate' ||
                  k === 'aiRolePrompts' ||
                  k === 'aiApiKey',
              );
              schedulePersist(heavy ? 800 : 320);
            }}
          >
            {panel(
              'skin',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  切换后即时预览并自动保存。
                </Paragraph>
                <Form.Item name="uiSkin" rules={[{ required: true, message: '请选择皮肤' }]}>
                  <div className="skin-picker">
                    {UI_SKIN_OPTIONS.map((opt) => {
                      const active = (uiSkin ?? 'aurora') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`skin-card${active ? ' is-active' : ''}`}
                          onClick={() => {
                            form.setFieldValue('uiSkin', opt.id);
                            dispatchSkinChange(opt.id);
                            schedulePersist();
                          }}
                        >
                          <span className="skin-swatches" aria-hidden>
                            {opt.swatch.map((c) => (
                              <span key={c} style={{ background: c }} />
                            ))}
                          </span>
                          <span className="skin-card-title">{opt.label}</span>
                          <span className="skin-card-desc">{opt.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </Form.Item>
                <Form.Item
                  name="uiFontSize"
                  label="界面字体大小"
                  rules={[{ required: true, message: '请选择字体大小' }]}
                  style={{ maxWidth: 280, marginBottom: 0 }}
                >
                  <Select
                    options={UI_FONT_SIZE_OPTIONS}
                    onChange={(v: UiFontSize) => {
                      dispatchFontSizeChange(v);
                    }}
                  />
                </Form.Item>
              </Card>,
            )}

            {panel(
              'workbench',
              <Card size="small" className="cg-card" bordered={false}>
                <Form.Item name="defaultTemplateId" label="默认策略模板">
                  <Select
                    allowClear
                    placeholder="沿用当前激活模板"
                    options={templates.map((t) => ({
                      value: t.id,
                      label: t.builtin ? `${t.name}（内置）` : t.name,
                    }))}
                  />
                </Form.Item>
                <Space size="large" wrap style={{ width: '100%' }}>
                  <Form.Item name="defaultResultsView" label="默认结果视图" style={{ minWidth: 200 }}>
                    <Select
                      options={[
                        { value: 'list', label: '列表' },
                        { value: 'board', label: '看板' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="defaultPageSize" label="列表默认每页条数" style={{ minWidth: 200 }}>
                    <Select
                      options={[10, 20, 50, 100].map((n) => ({ value: n, label: String(n) }))}
                    />
                  </Form.Item>
                </Space>
              </Card>,
            )}

            {panel(
              'creative',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  每次只生成<strong>一条</strong>创意；侧栏「+」可新建并自动保存。
                  定位维度（钩子 / 市场 / 受众 / 品类等）请到侧栏「标签池」启用后，在创意生成内多选。
                </Paragraph>
                <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                  Markdown 导出结构请到「导出模板」编辑。
                </Paragraph>
              </Card>,
            )}

            {panel(
              'export-template',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  用于创意生成器「导出 / 复制 Markdown」。可用占位符（导出时自动替换）：
                </Paragraph>
                <Paragraph type="secondary" style={{ marginTop: 0, fontSize: 12 }}>
                  {CREATIVE_EXPORT_PLACEHOLDERS.map((p) => `{{${p.key}}}`).join(' · ')}
                </Paragraph>
                <Form.Item
                  name="creativeExportTemplate"
                  label="Markdown 导出模板"
                  rules={[{ required: true, message: '导出模板不能为空' }]}
                >
                  <TextArea
                    rows={22}
                    spellCheck={false}
                    style={{
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                      fontSize: 12,
                    }}
                  />
                </Form.Item>
                <Button icon={<UndoOutlined />} onClick={restoreExportTemplateDefault}>
                  恢复内置默认模板
                </Button>
              </Card>,
            )}

            {panel(
              'ai-api',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  默认模型为 <Text code>deepseek-v4-flash</Text>、思考强度 <Text code>high</Text>
                  ；需要更强推理时可改为 Pro + MAX。
                </Paragraph>
                <Form.Item name="aiProvider" label="服务商">
                  <Select disabled options={[{ value: 'deepseek', label: 'DeepSeek' }]} />
                </Form.Item>
                <Form.Item
                  name="aiApiKey"
                  label="API Key"
                  extra="在 platform.deepseek.com 申请；留空则无法发起分析"
                >
                  <Input.Password placeholder="sk-…" autoComplete="off" />
                </Form.Item>
                <Form.Item
                  name="aiBaseUrl"
                  label="Base URL"
                  rules={[{ required: true, message: '请填写 Base URL' }]}
                >
                  <Input placeholder={DEEPSEEK_DEFAULT_BASE_URL} />
                </Form.Item>
                <Space size="large" wrap style={{ width: '100%' }}>
                  <Form.Item
                    name="aiModel"
                    label="模型"
                    style={{ minWidth: 220 }}
                    rules={[{ required: true, message: '请选择模型' }]}
                  >
                    <Select
                      options={[
                        { value: 'deepseek-v4-flash', label: 'deepseek-v4-flash（推荐，更快）' },
                        { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro（更强）' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    name="aiReasoningEffort"
                    label="思考模式"
                    style={{ minWidth: 180 }}
                    rules={[{ required: true }]}
                  >
                    <Select
                      options={[
                        { value: 'high', label: 'High 思考（推荐）' },
                        { value: 'max', label: 'MAX 多思考（更慢）' },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="aiDefaultRole" label="默认分析角色" style={{ minWidth: 180 }}>
                    <Select
                      options={AI_ANALYZE_ROLE_OPTIONS.map((o) => ({
                        value: o.value,
                        label: o.label,
                      }))}
                    />
                  </Form.Item>
                </Space>
              </Card>,
            )}

            {panel(
              'ai-roles',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  留空则使用内置默认；「恢复默认」会写入表单并自动保存。
                </Paragraph>
                <Tabs
                  items={AI_ROLE_OPTIONS.map((opt) => {
                    const fields = opt.promptFields ?? ['single', 'portfolio'];
                    return {
                      key: opt.value,
                      label: opt.label,
                      children: (
                        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                          <Text type="secondary">{opt.desc}</Text>
                          {fields.includes('single') && (
                            <Form.Item
                              name={['aiRolePrompts', opt.value, 'single']}
                              label={
                                opt.value === 'storyboard_writer'
                                  ? '分镜生成 Prompt'
                                  : opt.value === 'asset_breakdown'
                                    ? '资产拆解 Prompt'
                                    : '单条分析 Prompt'
                              }
                              extra={
                                opt.value === 'storyboard_writer'
                                  ? '创意生成器「AI 编写分镜」时使用'
                                  : opt.value === 'asset_breakdown'
                                    ? '创意生成器「AI 智能拆解」时使用'
                                    : '工作台对单条素材点「AI」时使用'
                              }
                            >
                              <TextArea
                                rows={12}
                                placeholder={`${defaults[opt.value].single.slice(0, 120)}…`}
                                style={{
                                  fontFamily:
                                    'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                                  fontSize: 12,
                                }}
                              />
                            </Form.Item>
                          )}
                          {fields.includes('portfolio') && (
                            <Form.Item
                              name={['aiRolePrompts', opt.value, 'portfolio']}
                              label="全体（整表）分析 Prompt"
                              extra="工作台「全体 AI 分析」时使用"
                            >
                              <TextArea
                                rows={12}
                                placeholder={`${defaults[opt.value].portfolio.slice(0, 120)}…`}
                                style={{
                                  fontFamily:
                                    'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                                  fontSize: 12,
                                }}
                              />
                            </Form.Item>
                          )}
                          <Button
                            icon={<UndoOutlined />}
                            onClick={() => restoreRoleDefaults(opt.value)}
                          >
                            恢复该角色默认
                          </Button>
                        </Space>
                      ),
                    };
                  })}
                />
              </Card>,
            )}

            {panel(
              'storage',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph type="secondary" style={{ marginTop: 0 }}>
                  设置、模板、工作台与创意会话保存在目录下的 <Text code>app.db</Text>（SQLite）。
                </Paragraph>
                <Form.Item label="本地数据目录">
                  <Space.Compact style={{ width: '100%' }}>
                    <Input readOnly value={appInfo?.userDataPath ?? '加载中…'} />
                    <Button icon={<FolderOpenOutlined />} onClick={() => void openDataDir()}>
                      打开
                    </Button>
                  </Space.Compact>
                </Form.Item>
              </Card>,
            )}

            {panel(
              'about',
              <Card size="small" className="cg-card" bordered={false}>
                <Paragraph style={{ marginBottom: 4 }}>
                  <Text strong>{appInfo?.name ?? '素材投放诊断'}</Text>
                </Paragraph>
                <Paragraph type="secondary" style={{ marginBottom: 8 }}>
                  版本 {appInfo?.version ?? '—'} · 本地桌面工具：素材诊断 + 创意脚本生成
                </Paragraph>
                <Divider style={{ margin: '12px 0' }} />
                <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                  设置分类：皮肤、工作台默认、创意生成器、导出模板、AI 接口、角色 Prompt、数据与存储、关于。
                  标签池已独立为侧栏一级入口。修改后自动保存。
                </Paragraph>
              </Card>,
            )}
          </Form>
        </div>
      </div>
    </div>
  );
};
