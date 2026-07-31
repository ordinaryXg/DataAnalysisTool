# UI 主题：Aether Glass

> 日期：2026-07-31  
> 视觉方向：深蓝黑科技感 · 半透明玻璃态 · 青蓝高光

## 设计工具产出

- 工作台视觉稿：`docs/assets/ui-mockup-workbench.png`
- 创意生成器视觉稿：`docs/assets/ui-mockup-creative-gen.png`

## 设计 Token（落地）

| Token | 值 |
|-------|-----|
| 深底 | `#050a14` |
| 玻璃面板 | `rgba(14,28,56,0.52)` + blur 12–18px |
| 描边 | `rgba(96,165,250,0.2)` |
| 强调色 | `#3b9eff` |
| 正文 | `#e8f1ff` / 次级 `#8ba3c7` |
| 展示字体 | Sora |
| 正文字体 | IBM Plex Sans |
| 等宽 | IBM Plex Mono |

## 实现入口

- `src/renderer/theme/aether-glass.ts` — Ant Design 暗色主题
- `src/renderer/app.css` — 全局玻璃态与氛围底
- `src/renderer/index.html` — 字体加载

## 动效

- 主内容区轻微 fade/slide 入场
- 导航选中态辉光与渐变描边
- 矩阵格 hover 抬升 + 选中发光
