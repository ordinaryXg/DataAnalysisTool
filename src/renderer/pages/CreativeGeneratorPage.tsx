import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Collapse,
  Input,
  Radio,
  Segmented,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CopyOutlined,
  DownloadOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import {
  creativeScriptToMarkdown,
  creativeScriptsToMarkdownBundle,
  generateCreativeScripts,
  type CreativeScriptDoc,
  type StoryboardBeat,
} from '../../core/creative-generator';
import {
  AUDIENCE_LABELS,
  CREATIVE_MATRIX,
  GENRE_LABELS,
  GENRE_ORDER,
  GESTURE_LABELS,
  MARKET_LABELS,
  MARKET_ORDER,
  type CreativeAudience,
  type CreativeGenre,
  type CreativeGesture,
  type CreativeMarket,
} from '../../shared/creative-matrix';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

type EditMode = 'form' | 'markdown';

function safeFileName(name: string): string {
  return `${name || '策划脚本'}_策划脚本`.replace(/[<>:"/\\|?*]/g, '_');
}

function listToText(items: string[]): string {
  return items.join('\n');
}

function textToList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const CreativeGeneratorPage: React.FC = () => {
  const [selected, setSelected] = useState<{
    market: CreativeMarket;
    genre: CreativeGenre;
  } | null>({ market: 'sea', genre: 'casual' });
  const [audience, setAudience] = useState<CreativeAudience>('mass');
  const [gesture, setGesture] = useState<CreativeGesture>('any');
  const [count, setCount] = useState<3 | 4 | 5>(3);
  const [batchSeed, setBatchSeed] = useState(0);
  const [scripts, setScripts] = useState<CreativeScriptDoc[]>([]);
  const [markdownTexts, setMarkdownTexts] = useState<string[]>([]);
  const [activeScript, setActiveScript] = useState(0);
  const [editMode, setEditMode] = useState<EditMode>('form');

  useEffect(() => {
    void (async () => {
      try {
        const settings = await window.api.getSettings();
        setSelected({ market: settings.creativeMarket, genre: settings.creativeGenre });
        setAudience(settings.creativeAudience);
        setGesture(settings.creativeGesture);
        setCount(settings.creativeCount);
      } catch {
        /* 使用页面默认值 */
      }
    })();
  }, []);

  const selectedHook = selected
    ? CREATIVE_MATRIX[selected.market][selected.genre].hook
    : null;

  const runGenerate = (nextSeed = batchSeed) => {
    if (!selected) {
      message.warning('请先在矩阵中点选品类×市场格子');
      return;
    }
    const docs = generateCreativeScripts({
      genre: selected.genre,
      market: selected.market,
      audience,
      gesture,
      count,
      batchSeed: nextSeed,
    });
    setScripts(docs);
    setMarkdownTexts(docs.map((d) => creativeScriptToMarkdown(d)));
    setActiveScript(0);
    setBatchSeed(nextSeed);
    setEditMode('form');
  };

  const activeDoc = scripts[activeScript];
  const activeMarkdown = markdownTexts[activeScript] ?? '';

  const patchActive = (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => {
    setScripts((prev) => {
      if (!prev[activeScript]) return prev;
      const next = [...prev];
      next[activeScript] = updater(next[activeScript]);
      const md = creativeScriptToMarkdown(next[activeScript]);
      setMarkdownTexts((mds) => {
        const out = [...mds];
        out[activeScript] = md;
        return out;
      });
      return next;
    });
  };

  const patchStoryboard = (beatIndex: number, field: keyof StoryboardBeat, value: string) => {
    patchActive((doc) => ({
      ...doc,
      storyboard: doc.storyboard.map((b, i) =>
        i === beatIndex
          ? {
              ...b,
              [field]: field === 'index' ? Number(value) || b.index : value,
            }
          : b
      ),
    }));
  };

  const currentExportText = () => markdownTexts[activeScript] ?? '';

  const bundleExportText = () => {
    if (!scripts.length) return '';
    if (markdownTexts.length === scripts.length) {
      return markdownTexts
        .map((md, i) => `<!-- 变体 ${i + 1}/${scripts.length} -->\n${md}`)
        .join('\n\n---\n\n');
    }
    return creativeScriptsToMarkdownBundle(scripts);
  };

  const copyOne = async () => {
    const text = currentExportText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      message.success('已复制当前脚本 Markdown');
    } catch {
      message.error('复制失败，请手动选择文本');
    }
  };

  const copyAll = async () => {
    const text = bundleExportText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      message.success(`已复制全部 ${scripts.length} 份脚本`);
    } catch {
      message.error('复制失败');
    }
  };

  const exportOne = async () => {
    const text = currentExportText();
    if (!text || !activeDoc) return;
    try {
      const filePath = await window.api.exportMarkdown(text, safeFileName(activeDoc.conceptName));
      if (filePath) message.success(`已导出：${filePath}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '导出失败');
    }
  };

  const exportAll = async () => {
    const text = bundleExportText();
    if (!text || !scripts.length) return;
    try {
      const filePath = await window.api.exportMarkdown(
        text,
        safeFileName(`${MARKET_LABELS[scripts[0].market]}_${GENRE_LABELS[scripts[0].genre]}_批量`)
      );
      if (filePath) message.success(`已导出：${filePath}`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '导出失败');
    }
  };

  const matrixRows = useMemo(
    () =>
      MARKET_ORDER.map((market) => {
        const row: Record<string, React.ReactNode> = {
          key: market,
          market: MARKET_LABELS[market],
        };
        for (const genre of GENRE_ORDER) {
          const hook = CREATIVE_MATRIX[market][genre].hook;
          const isOn = selected?.market === market && selected?.genre === genre;
          row[genre] = (
            <button
              type="button"
              className={`cg-matrix-cell${isOn ? ' is-selected' : ''}`}
              onClick={() => setSelected({ market, genre })}
            >
              <span className="cg-matrix-hook">{hook}</span>
            </button>
          );
        }
        return row;
      }),
    [selected]
  );

  return (
    <div className="page-shell page-shell-scroll">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            创意生成器
          </Title>
          <Text type="secondary">
            生成后可手动改字段或改 Markdown，再复制 / 导出 .md 文档
          </Text>
        </div>
        <Space wrap>
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            disabled={!selected}
            onClick={() => runGenerate(batchSeed)}
          >
            生成脚本
          </Button>
          <Button
            icon={<ReloadOutlined />}
            disabled={!selected}
            onClick={() => runGenerate(batchSeed + 1)}
          >
            换一批
          </Button>
          <Button icon={<CopyOutlined />} disabled={!activeDoc} onClick={() => void copyOne()}>
            复制当前
          </Button>
          <Button
            icon={<DownloadOutlined />}
            disabled={!activeDoc}
            type="primary"
            ghost
            onClick={() => void exportOne()}
          >
            导出当前 .md
          </Button>
          <Button disabled={!scripts.length} onClick={() => void copyAll()}>
            复制全部
          </Button>
          <Button disabled={!scripts.length} onClick={() => void exportAll()}>
            导出全部 .md
          </Button>
        </Space>
      </div>

      <Card size="small" title="① 品类 × 市场矩阵" className="cg-card">
        <Paragraph type="secondary" style={{ marginTop: 0 }}>
          点击格子锁定钩子方向
          {selectedHook ? (
            <>
              ：当前 <Tag color="blue">{selectedHook}</Tag>
              <Tag>
                {MARKET_LABELS[selected!.market]} · {GENRE_LABELS[selected!.genre]}
              </Tag>
            </>
          ) : (
            '（未选择）'
          )}
        </Paragraph>
        <Table
          size="small"
          pagination={false}
          bordered
          dataSource={matrixRows}
          columns={[
            {
              title: '市场 \\ 品类',
              dataIndex: 'market',
              width: 88,
              fixed: 'left',
            },
            ...GENRE_ORDER.map((g) => ({
              title: GENRE_LABELS[g],
              dataIndex: g,
              align: 'center' as const,
            })),
          ]}
          scroll={{ x: 720 }}
        />
      </Card>

      <Card size="small" title="② 受众（第三维）与生成参数" className="cg-card">
        <div className="cg-controls">
          <div>
            <Text strong>受众</Text>
            <div style={{ marginTop: 8 }}>
              <Radio.Group
                value={audience}
                onChange={(e) => setAudience(e.target.value as CreativeAudience)}
                optionType="button"
                buttonStyle="solid"
                options={(Object.keys(AUDIENCE_LABELS) as CreativeAudience[]).map((k) => ({
                  label: AUDIENCE_LABELS[k],
                  value: k,
                }))}
              />
            </div>
          </div>
          <div>
            <Text strong>手势</Text>
            <div style={{ marginTop: 8 }}>
              <Segmented
                value={gesture}
                onChange={(v) => setGesture(v as CreativeGesture)}
                options={(Object.keys(GESTURE_LABELS) as CreativeGesture[]).map((k) => ({
                  label: GESTURE_LABELS[k],
                  value: k,
                }))}
              />
            </div>
          </div>
          <div>
            <Text strong>生成条数</Text>
            <div style={{ marginTop: 8 }}>
              <Segmented
                value={count}
                onChange={(v) => setCount(v as 3 | 4 | 5)}
                options={[3, 4, 5]}
              />
            </div>
          </div>
        </div>
      </Card>

      {scripts.length > 0 && activeDoc ? (
        <Card
          size="small"
          className="cg-card"
          title="③ 编辑与导出"
          extra={
            <Space wrap>
              <Segmented
                value={activeScript}
                onChange={(v) => setActiveScript(v as number)}
                options={scripts.map((s, i) => ({
                  label: `变体${i + 1}`,
                  value: i,
                  title: s.conceptName,
                }))}
              />
              <Segmented
                value={editMode}
                onChange={(v) => {
                  const mode = v as EditMode;
                  if (mode === 'markdown' && activeDoc) {
                    setMarkdownTexts((prev) => {
                      const next = [...prev];
                      // 切到 Markdown 时用当前表单内容刷新，避免旧稿覆盖未保存字段
                      next[activeScript] = creativeScriptToMarkdown(
                        scripts[activeScript] ?? activeDoc
                      );
                      return next;
                    });
                  }
                  setEditMode(mode);
                }}
                options={[
                  { label: '表单编辑', value: 'form' },
                  { label: 'Markdown 编辑', value: 'markdown' },
                ]}
              />
            </Space>
          }
        >
          <Space wrap style={{ marginBottom: 12 }}>
            <Tag>{GENRE_LABELS[activeDoc.genre]}</Tag>
            <Tag>{MARKET_LABELS[activeDoc.market]}</Tag>
            <Tag>{AUDIENCE_LABELS[activeDoc.audience]}</Tag>
            <Tag>手势：{activeDoc.gesture}</Tag>
            <Tag>60s</Tag>
            <Text type="secondary">改完后点「导出当前 .md」保存文档</Text>
          </Space>

          {editMode === 'markdown' ? (
            <TextArea
              className="cg-md-editor"
              value={activeMarkdown}
              onChange={(e) => {
                const value = e.target.value;
                setMarkdownTexts((prev) => {
                  const next = [...prev];
                  next[activeScript] = value;
                  return next;
                });
              }}
              autoSize={{ minRows: 18, maxRows: 36 }}
              spellCheck={false}
            />
          ) : (
            <Collapse
              defaultActiveKey={['meta', 'brief', 'board']}
              items={[
                {
                  key: 'meta',
                  label: '基础信息',
                  children: (
                    <div className="cg-form-grid">
                      <label>
                        <Text strong>概念名</Text>
                        <Input
                          value={activeDoc.conceptName}
                          onChange={(e) =>
                            patchActive((d) => ({ ...d, conceptName: e.target.value }))
                          }
                        />
                      </label>
                      <label>
                        <Text strong>钩子方向</Text>
                        <Input
                          value={activeDoc.hookDirection}
                          onChange={(e) =>
                            patchActive((d) => ({ ...d, hookDirection: e.target.value }))
                          }
                        />
                      </label>
                    </div>
                  ),
                },
                {
                  key: 'brief',
                  label: '① 创意简报',
                  children: (
                    <div className="cg-brief-edit">
                      <label>
                        <Text strong>参考竞品</Text>
                        <TextArea
                          rows={3}
                          value={activeDoc.brief.competitorRef}
                          onChange={(e) =>
                            patchActive((d) => ({
                              ...d,
                              brief: { ...d.brief, competitorRef: e.target.value },
                            }))
                          }
                        />
                      </label>
                      <label>
                        <Text strong>创意简报</Text>
                        <TextArea
                          rows={3}
                          value={activeDoc.brief.creativeBrief}
                          onChange={(e) =>
                            patchActive((d) => ({
                              ...d,
                              brief: { ...d.brief, creativeBrief: e.target.value },
                            }))
                          }
                        />
                      </label>
                      <label>
                        <Text strong>资产风格定调</Text>
                        <TextArea
                          rows={3}
                          value={activeDoc.brief.artDirection}
                          onChange={(e) =>
                            patchActive((d) => ({
                              ...d,
                              brief: { ...d.brief, artDirection: e.target.value },
                            }))
                          }
                        />
                      </label>
                    </div>
                  ),
                },
                {
                  key: 'board',
                  label: '① 概念脚本 / 分镜（60s）',
                  children: (
                    <Table
                      size="small"
                      pagination={false}
                      bordered
                      rowKey="index"
                      dataSource={activeDoc.storyboard}
                      columns={[
                        { title: '序号', dataIndex: 'index', width: 56 },
                        {
                          title: '时间',
                          dataIndex: 'timeRange',
                          width: 100,
                          render: (v: string, _r, i) => (
                            <Input
                              value={v}
                              onChange={(e) => patchStoryboard(i, 'timeRange', e.target.value)}
                            />
                          ),
                        },
                        {
                          title: '操作',
                          dataIndex: 'action',
                          width: 120,
                          render: (v: string, _r, i) => (
                            <Input
                              value={v}
                              onChange={(e) => patchStoryboard(i, 'action', e.target.value)}
                            />
                          ),
                        },
                        {
                          title: '描述',
                          dataIndex: 'description',
                          render: (v: string, _r, i) => (
                            <TextArea
                              autoSize={{ minRows: 2, maxRows: 4 }}
                              value={v}
                              onChange={(e) => patchStoryboard(i, 'description', e.target.value)}
                            />
                          ),
                        },
                        {
                          title: '备注',
                          dataIndex: 'note',
                          width: 200,
                          render: (v: string, _r, i) => (
                            <TextArea
                              autoSize={{ minRows: 2, maxRows: 4 }}
                              value={v}
                              onChange={(e) => patchStoryboard(i, 'note', e.target.value)}
                            />
                          ),
                        },
                      ]}
                      scroll={{ x: 900 }}
                    />
                  ),
                },
                {
                  key: 'launch',
                  label: '① 投放说明',
                  children: (
                    <div className="cg-brief-edit">
                      <label>
                        <Text strong>渠道</Text>
                        <Input
                          value={activeDoc.launch.channels}
                          onChange={(e) =>
                            patchActive((d) => ({
                              ...d,
                              launch: { ...d.launch, channels: e.target.value },
                            }))
                          }
                        />
                      </label>
                      <label>
                        <Text strong>语言</Text>
                        <Input
                          value={activeDoc.launch.languages}
                          onChange={(e) =>
                            patchActive((d) => ({
                              ...d,
                              launch: { ...d.launch, languages: e.target.value },
                            }))
                          }
                        />
                      </label>
                      <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                        埋点 9 项为标准口径，导出 Markdown 时写入；如需改事件名请切到「Markdown
                        编辑」。
                      </Paragraph>
                    </div>
                  ),
                },
                {
                  key: 'assets',
                  label: '② 资产拆解骨架（每行一项）',
                  children: (
                    <div className="cg-brief-edit">
                      {(
                        [
                          ['scenes', '场景'],
                          ['characters', '角色'],
                          ['ui', 'UI'],
                          ['vfx', '特效'],
                          ['audio', '音频'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key}>
                          <Text strong>{label}</Text>
                          <TextArea
                            rows={3}
                            value={listToText(activeDoc.assetSkeleton[key])}
                            onChange={(e) =>
                              patchActive((d) => ({
                                ...d,
                                assetSkeleton: {
                                  ...d.assetSkeleton,
                                  [key]: textToList(e.target.value),
                                },
                              }))
                            }
                          />
                        </label>
                      ))}
                    </div>
                  ),
                },
                {
                  key: 'later',
                  label: '⑥ 迭代预填',
                  children: (
                    <TextArea
                      rows={3}
                      value={activeDoc.iterationHint}
                      onChange={(e) =>
                        patchActive((d) => ({ ...d, iterationHint: e.target.value }))
                      }
                    />
                  ),
                },
              ]}
            />
          )}
        </Card>
      ) : (
        <Card size="small" className="cg-card">
          <Text type="secondary">选择矩阵格子与受众后，点击「生成脚本」。</Text>
        </Card>
      )}
    </div>
  );
};
