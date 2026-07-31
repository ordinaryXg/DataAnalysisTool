import React, { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Divider,
  Form,
  Input,
  Select,
  Space,
  Typography,
  message,
} from 'antd';
import { FolderOpenOutlined, SaveOutlined } from '@ant-design/icons';
import {
  AI_ROLE_OPTIONS,
  DEEPSEEK_DEFAULT_BASE_URL,
  DEEPSEEK_DEFAULT_MODEL,
} from '../../shared/ai';
import {
  DEFAULT_APP_SETTINGS,
  mergeAppSettings,
  type AppSettings,
} from '../../shared/settings';
import { UI_SKIN_OPTIONS, type UiSkinId } from '../../shared/skins';
import {
  AUDIENCE_LABELS,
  GENRE_LABELS,
  GESTURE_LABELS,
  MARKET_LABELS,
  type CreativeAudience,
  type CreativeGenre,
  type CreativeGesture,
  type CreativeMarket,
} from '../../modules/creative';
import { useAnalysisStore } from '../store/analysis-store';
import { applyDocumentSkin } from '../theme/skins';

const { Title, Text, Paragraph } = Typography;

function dispatchSkinChange(skin: UiSkinId) {
  applyDocumentSkin(skin);
  window.dispatchEvent(new CustomEvent('app-skin-change', { detail: skin }));
}

/**
 * 设置页内容结构（产品设计）：
 * 1. 皮肤 / 工作台 / 创意生成器默认
 * 2. AI 接口（DeepSeek）
 * 3. 数据与存储 / 关于
 */
export const SettingsPage: React.FC = () => {
  const templates = useAnalysisStore((s) => s.templates);
  const applySettingsPrefs = useAnalysisStore((s) => s.applySettingsPrefs);
  const [form] = Form.useForm<AppSettings>();
  const uiSkin = Form.useWatch('uiSkin', form) as UiSkinId | undefined;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [appInfo, setAppInfo] = useState<{
    name: string;
    version: string;
    userDataPath: string;
  } | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const [settings, info] = await Promise.all([
          window.api.getSettings(),
          window.api.getAppInfo(),
        ]);
        form.setFieldsValue(mergeAppSettings(settings));
        setAppInfo(info);
      } catch (err) {
        message.error(err instanceof Error ? err.message : '加载设置失败');
        form.setFieldsValue(DEFAULT_APP_SETTINGS);
      } finally {
        setLoading(false);
      }
    })();
  }, [form]);

  const onSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const saved = await window.api.saveSettings(mergeAppSettings(values));
      applySettingsPrefs(saved);
      dispatchSkinChange(saved.uiSkin);
      form.setFieldsValue(saved);
      message.success('设置已保存');
    } catch (err) {
      if (err && typeof err === 'object' && 'errorFields' in err) return;
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const openDataDir = async () => {
    try {
      const dir = await window.api.openUserDataPath();
      message.success(`已打开：${dir}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '无法打开目录');
    }
  };

  return (
    <div className="page-shell page-shell-scroll">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            设置
          </Title>
          <Text type="secondary">工作台、创意生成器、AI 接口与本地数据</Text>
        </div>
        <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void onSave()}>
          保存设置
        </Button>
      </div>

      <Form form={form} layout="vertical" disabled={loading} className="settings-form">
        <Card size="small" title="皮肤设置" className="cg-card">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            切换后即时预览；点击「保存设置」写入本地。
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
        </Card>

        <Card size="small" title="工作台默认" className="cg-card">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            影响导入分析前的默认策略与结果区展示习惯。
          </Paragraph>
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
        </Card>

        <Card size="small" title="创意生成器默认" className="cg-card">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            打开创意生成器时的初始矩阵坐标与生成参数（仍可在页内临时修改）。
          </Paragraph>
          <Space size="large" wrap style={{ width: '100%' }}>
            <Form.Item name="creativeMarket" label="默认市场" style={{ minWidth: 160 }}>
              <Select
                options={(Object.keys(MARKET_LABELS) as CreativeMarket[]).map((k) => ({
                  value: k,
                  label: MARKET_LABELS[k],
                }))}
              />
            </Form.Item>
            <Form.Item name="creativeGenre" label="默认品类" style={{ minWidth: 180 }}>
              <Select
                options={(Object.keys(GENRE_LABELS) as CreativeGenre[]).map((k) => ({
                  value: k,
                  label: GENRE_LABELS[k],
                }))}
              />
            </Form.Item>
            <Form.Item name="creativeAudience" label="默认受众" style={{ minWidth: 160 }}>
              <Select
                options={(Object.keys(AUDIENCE_LABELS) as CreativeAudience[]).map((k) => ({
                  value: k,
                  label: AUDIENCE_LABELS[k],
                }))}
              />
            </Form.Item>
            <Form.Item name="creativeGesture" label="默认手势" style={{ minWidth: 140 }}>
              <Select
                options={(Object.keys(GESTURE_LABELS) as CreativeGesture[]).map((k) => ({
                  value: k,
                  label: GESTURE_LABELS[k],
                }))}
              />
            </Form.Item>
            <Form.Item name="creativeCount" label="默认生成条数" style={{ minWidth: 140 }}>
              <Select options={[3, 4, 5].map((n) => ({ value: n, label: String(n) }))} />
            </Form.Item>
          </Space>
        </Card>

        <Card size="small" title="AI 接口（DeepSeek）" className="cg-card">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            密钥仅保存在本机。工作台「AI 分析」为单轮调用。默认模型为{' '}
            <Text code>deepseek-v4-flash</Text>、思考强度{' '}
            <Text code>high</Text>（更快）；需要更强推理时可改为 Pro + MAX。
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
                options={AI_ROLE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
                }))}
              />
            </Form.Item>
          </Space>
        </Card>

        <Card size="small" title="数据与存储" className="cg-card">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            工作台、策略模板、设置均保存在本机用户目录，不上传云端。
          </Paragraph>
          <Form.Item label="本地数据目录">
            <Space.Compact style={{ width: '100%' }}>
              <Input readOnly value={appInfo?.userDataPath ?? '加载中…'} />
              <Button icon={<FolderOpenOutlined />} onClick={() => void openDataDir()}>
                打开
              </Button>
            </Space.Compact>
          </Form.Item>
        </Card>

        <Card size="small" title="关于" className="cg-card">
          <Paragraph style={{ marginBottom: 4 }}>
            <Text strong>{appInfo?.name ?? '素材投放诊断'}</Text>
          </Paragraph>
          <Paragraph type="secondary" style={{ marginBottom: 8 }}>
            版本 {appInfo?.version ?? '—'} · 本地桌面工具：素材诊断 + 创意脚本生成
          </Paragraph>
          <Divider style={{ margin: '12px 0' }} />
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            设置项说明：工作台默认影响分析习惯；创意生成器默认影响灵感入口；AI 接口用于素材单轮分析；数据目录用于备份或清理本地缓存。
          </Paragraph>
        </Card>
      </Form>
    </div>
  );
};
