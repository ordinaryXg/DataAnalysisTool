import React, { useMemo } from 'react';
import { Empty, Typography } from 'antd';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BOARD_ACTION_ORDER,
  buildChannelActionSeries,
  buildGanttLanes,
  buildPieData,
  buildProjectActionStacks,
  getActionColor,
} from '../../modules/results';
import type { ActionCode, DiagnosisResult } from '../../shared/types';

const { Text, Title } = Typography;

const CHART_AXIS = { fontSize: 11, fill: '#9aa3b2' };
const CHART_GRID = 'rgba(150, 168, 190, 0.12)';
const CHART_TOOLTIP = {
  contentStyle: {
    background: 'rgba(14, 18, 26, 0.94)',
    border: '1px solid rgba(150, 168, 190, 0.25)',
    borderRadius: 10,
    color: '#e6eaf0',
  },
  labelStyle: { color: '#9aa3b2' },
};

type Props = {
  results: DiagnosisResult[];
  onDrillAction?: (action: ActionCode) => void;
};

export const ResultChartDashboard: React.FC<Props> = ({ results, onDrillAction }) => {
  const pieData = useMemo(
    () => buildPieData(results).filter((d) => d.count > 0),
    [results],
  );
  const channelSeries = useMemo(() => buildChannelActionSeries(results).slice(0, 12), [results]);
  const projectStacks = useMemo(() => buildProjectActionStacks(results).slice(0, 10), [results]);
  const ganttLanes = useMemo(() => buildGanttLanes(results, 20), [results]);

  if (results.length === 0) {
    return (
      <div className="result-chart-dashboard result-chart-empty">
        <Empty description="请先导入并分析，看板将展示饼图 / 折线 / 甘特组合" />
      </div>
    );
  }

  return (
    <div className="result-chart-dashboard">
      <div className="result-chart-panel">
        <div className="result-chart-panel-head">
          <Title level={5} style={{ margin: 0 }}>
            动作占比 · 饼图
          </Title>
          <Text type="secondary">点击扇区可下钻到列表</Text>
        </div>
        <div className="result-chart-body">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={pieData}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={90}
                label={({ name, percent }) =>
                  `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                }
                onClick={(data) => {
                  const action = (data as { action?: ActionCode })?.action;
                  if (action && onDrillAction) onDrillAction(action);
                }}
                style={{ cursor: onDrillAction ? 'pointer' : 'default' }}
              >
                {pieData.map((d) => (
                  <Cell key={d.action} fill={getActionColor(d.action)} />
                ))}
              </Pie>
              <Tooltip
                {...CHART_TOOLTIP}
                formatter={(value: number, _name, item) => {
                  const p = (item?.payload as { percent?: number })?.percent;
                  return [`${value} 条（${p ?? 0}%）`, '数量'];
                }}
              />
              <Legend wrapperStyle={{ color: '#9aa3b2' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="result-chart-panel">
        <div className="result-chart-panel-head">
          <Title level={5} style={{ margin: 0 }}>
            渠道动作趋势 · 折线
          </Title>
          <Text type="secondary">各渠道五种动作条数（最多 12 渠道）</Text>
        </div>
        <div className="result-chart-body">
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={channelSeries} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis
                dataKey="channel"
                tick={CHART_AXIS}
                interval={0}
                angle={-20}
                textAnchor="end"
                height={56}
                stroke="#5a6a7c"
              />
              <YAxis allowDecimals={false} tick={CHART_AXIS} stroke="#5a6a7c" />
              <Tooltip {...CHART_TOOLTIP} />
              <Legend wrapperStyle={{ color: '#9aa3b2' }} />
              {BOARD_ACTION_ORDER.map((code) => (
                <Line
                  key={code}
                  type="monotone"
                  dataKey={code}
                  name={
                    code === 'scale_up'
                      ? '加投'
                      : code === 'watch'
                        ? '观察'
                        : code === 'pause'
                          ? '停投'
                          : code === 'replace'
                            ? '换素材'
                            : '无法诊断'
                  }
                  stroke={getActionColor(code)}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="result-chart-panel">
        <div className="result-chart-panel-head">
          <Title level={5} style={{ margin: 0 }}>
            项目动作构成 · 堆叠条
          </Title>
          <Text type="secondary">按项目对比动作结构（最多 10 项目）</Text>
        </div>
        <div className="result-chart-body">
          <ResponsiveContainer width="100%" height={Math.max(220, projectStacks.length * 36)}>
            <BarChart
              layout="vertical"
              data={projectStacks}
              margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_GRID} />
              <XAxis type="number" allowDecimals={false} tick={CHART_AXIS} stroke="#5a6a7c" />
              <YAxis type="category" dataKey="project" width={88} tick={CHART_AXIS} stroke="#5a6a7c" />
              <Tooltip {...CHART_TOOLTIP} />
              <Legend wrapperStyle={{ color: '#9aa3b2' }} />
              {BOARD_ACTION_ORDER.map((code) => (
                <Bar
                  key={code}
                  dataKey={code}
                  stackId="a"
                  name={
                    code === 'scale_up'
                      ? '加投'
                      : code === 'watch'
                        ? '观察'
                        : code === 'pause'
                          ? '停投'
                          : code === 'replace'
                            ? '换素材'
                            : '无法诊断'
                  }
                  fill={getActionColor(code)}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="result-chart-panel result-chart-panel-wide">
        <div className="result-chart-panel-head">
          <Title level={5} style={{ margin: 0 }}>
            素材置信度 · 甘特泳道
          </Title>
          <Text type="secondary">条长=置信度 0–100；颜色=建议动作（置信最高 20 条）</Text>
        </div>
        <div className="result-chart-body result-gantt">
          {ganttLanes.map((lane) => (
            <div key={lane.id} className="result-gantt-row">
              <div className="result-gantt-label" title={`${lane.name} · ${lane.project}`}>
                <Text ellipsis style={{ maxWidth: '100%', fontSize: 12 }}>
                  {lane.name}
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {lane.actionLabel} · {lane.confidence}
                </Text>
              </div>
              <div className="result-gantt-track">
                <div
                  className="result-gantt-bar"
                  style={{
                    width: `${lane.end}%`,
                    background: getActionColor(lane.action),
                  }}
                  title={`${lane.actionLabel} 置信度 ${lane.confidence}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
