# dsh-codex-model-effort-ui

> 适用于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）的 Codex 桌面版风格「模型 + 推理强度」选择器：
> 把输入框上那枚紧凑的模型席按钮，换成 Codex 风格的弹层 —— 一个入口，两块面板。
>
> **基于** [ABING1111/dsh-codex-model-effort-selector](https://github.com/ABING1111/dsh-codex-model-effort-selector)（原项目以 **MIT 许可证**发布）
> 并在此基础上进行了较大幅度的修复与修改。

---

## 目录

- [这是什么](#这是什么)
- [快速开始](#快速开始)
- [功能](#功能)
  - [推理强度面板](#推理强度面板)
  - [模型面板](#模型面板)
- [使用](#使用)
- [实现要点](#实现要点)
- [兼容性与已知限制](#兼容性与已知限制)
- [开发](#开发)
- [文件结构](#文件结构)

---

## 这是什么

DSH 输入框上原本只有一枚很小的模型按钮。本插件用 `priority: -1` **接管** `conversation.input.model` 座位，点开是一个 Codex 风格的弹层，里面是两块面板：

| 面板 | 内容 |
|---|---|
| **推理强度** | 逐像素复刻的 Codex 推理滑条：七档等距、每档一色、Ultra 亮起紫罗兰星尘 |
| **模型列表** | 按提供方分组的两级列表（provider → 模型 + 搜索），行右侧带「N 档」徽标 |

一个入口同时管两件事，和 Codex 桌面版一致。

---

## 快速开始

```bash
dsh plugin --profile web add dsh-codex-model-effort-ui     			# NPM 源
dsh plugin --profile web add github:zxclf/dsh-codex-model-effort-ui	# GitHub 源
```

> [!NOTE]
> **DSH Desktop 需在应用内手动安装**，且安装后需**重启 DSH Desktop** 才生效（客户端 bundle 在启动时注入）。
> 安装后，输入框右侧的模型按钮会变成 Codex 风格的收起态按钮（见 [使用](#使用)）。

---

## 功能

### 推理强度面板

- **档位等距排列**：按模型**实际公布**的档位重排，模型有几档就显示几档。Codex 阶梯最多 7 档：`关闭 → 极低 → 轻度 → 中 → 高 → 极高 → Ultra`
- **键盘**：`←/→` 或 `↑/↓` 移动一档，`Home`/`End` 到两端
- **Ultra 档**：轨道切换为紫罗兰流动渐变 + 22 颗星尘粒子，并显示「更快消耗使用额度」警示（1.8 秒）
- **抵达最右端 · 粒子绽放**：滑条落到右端那一档的瞬间，旋钮炸开一圈粒子（柔光环 + 18 颗光点），0.6–0.9 秒扩散淡出。凡是「从别的档位落到右端」都会触发；打开弹层时本来就停在右端则不会
- **Fast 开关**：仅视觉效果，**不改变**实际速度或用量
- **重置**按钮：恢复模型默认档位（同时关闭 Fast）。

### 模型面板

| 层级 | 内容 |
|---|---|
| **第一级** | provider 列表；**当前模型所在组在行右侧带一个蓝色小圆点**，每行只有 provider 名 + 蓝点 + 末尾一个右向雪弗龙 |
| **第二级** | 点 provider 后横向滑入：返回按钮 + provider 标题 + 搜索框 + 该 provider 的模型列表 |

- 每个模型行右侧带 **「N 档」徽标**；不支持推理的模型显示「不支持」并灰化，当前模型显示勾选标记
- **搜索**：大小写不敏感，支持**不连续字符按序匹配**（官方同款规则）
- **换模型落在中间档**：`floor(n/2)`，4 档 → 第 3 档；无档位的模型**整个不发** `reasoningEffort` 键（缺席 = 「对档位没意见」，与显式 `null` 不同）
- **provider 加载失败会如实列出**：接管官方席之后，官方那份逐 provider 的失败提示也归本插件负责，失败行显示「{name} 加载失败：{message}」，而不是一片空白
- `Escape` **逐层退避**：第二级 → 第一级 → 强度面板 → 关闭

---

## 使用

**收起态**（输入框右侧，就一颗按钮，同样带档位色）：

```
[ ⚡ DeepSeek-V4.1-Pro-Expe…  高  ⌄ ]
```

> 名字过长时**只省略模型名**，档位标签始终完整显示（Fast 打开多占一个 ⚡ 也一样）。

**点开**后：

| 操作 | 结果 |
|---|---|
| 拖滑条 / 点轨道 | 改档位；拖动期间连续跟手，松手吸附到最近档 |
| `←/→` `↑/↓` / `Home` `End` | 键盘改档 |
| 点中间的档位标题 | 翻到模型列表第一级 |
| 点 provider 行 | 横向滑入该 provider 的模型列表（带搜索框） |
| 点某个模型 | 切换模型并回到强度面板，档位落在**中间档** |
| `Esc` | 逐层退避：第二级 → 第一级 → 强度面板 → 关闭 |
| ⚡ | Fast 视觉开关（仅视觉效果） |
| ↻ | 重置为模型默认档位 |

---

## 实现要点

几个值得知道的实现决策（便于二次开发 / 排查）：

- **浮层 portal 到 `document.body`**：宿主给输入区座位 `.composerSeat` 写了 `will-change: transform`，按规范这会让 seat 成为每个 `position: fixed` 后代的包含块，导致弹层整体平移并被 `z-index: 9` 层叠上下文压住。弹层与 tooltip 一并 portal 到 body 后，`fixed` 重新相对视口解析，`z-index` 在根上下文生效。DSH 自家浮层（StatsPills / TurnUsagePanel 等）采用同一做法。
- **强度领域纯函数独立成块**：阶梯归类、调色板、混色、滑轨指针映射、星尘/绽放生成都在 `client.effort.js`，不依赖 React/DOM，可用 Node 直接单测。
- **调色板过三道 WCAG 底线**并由测试守护：填充色 vs 未填充滑轨 `≥ 2.5`、圆钮 vs 填充色 `≥ 2.2`、标题墨色 vs 卡片 `≥ 4.5`（深浅两主题分别验证）。
- **星尘 / 绽放确定性生成**：相位用低差异序列、其余用哈希，不用 `Math.random`，重新渲染不会重新洗牌。
- **fail-open 约定**：localStorage、懒加载分块、`remote.agentTeams` 注入等全部有保护，失败只损失对应增强功能，绝不影响输入框。
- **焦点陷阱**：弹层 `role="dialog"`，打开期间拦下 `Tab` 在首/末可聚焦元素处循环，焦点始终圈在弹层内。
- **命名与体量下限**：`eslint.config.mjs` 启用了 `id-length`（除回调短参外一律要求 ≥2 字符）与 `max-lines-per-function`（阈值 1000 行），配合 `react-hooks/rules-of-hooks` 与 `exhaustive-deps`，让"上帝组件"和"单字母黑话"在 CI 上就会亮灯。文件头部还维护了一张模块索引，说明各 chunk 的职责与加载关系。

---

## 兼容性与已知限制

| 项 | 说明 |
|---|---|
| DSH | 已在 **DSH Desktop 0.2.1-rc.2（Windows）** 实机验证；`0.2.0-rc.2` 仍可用（依赖 `conversation.input.model` slot 契约，官方若改动该形状则本插件静默退回、不破坏官方界面） |
| 主题 | 跟随 DSH 主题令牌（`--dsw-*`），令牌缺失时回退到中性灰 + `#4d93f8` 蓝 |

### 已知限制

- **需要重启** DSH Desktop 才生效（客户端 bundle 在启动时注入）
- **依赖官方 slot 契约**：官方若改动 `conversation.input.model` 的形状，本插件会**静默退回**「什么都不做」，不会破坏官方界面
- **档位由模型决定**：滑条只显示当前模型实际公布的推理强度；模型没有推理元数据时显示「此模型未提供推理强度」
- **Ultra 命名**：`max` 档在 Codex 里叫 Ultra，本插件沿用该命名；若某模型把最高档命名为别的 id，则显示模型自己的名字

---

## 开发

依赖与脚本统一使用 [pnpm](https://pnpm.io/)（`pnpm-lock.yaml` 随仓库提交）：

```bash
pnpm install     # 安装开发依赖
pnpm check       # 运行 lint + 测试
```

| 命令 | 作用 |
|---|---|
| `pnpm install` | 首次安装 ESLint 等开发依赖 |
| `pnpm lint` | ESLint（含 react-hooks 规则） |
| `pnpm test` | node:test，纯函数与 i18n 回归（11 个用例） |
| `pnpm check` | lint + test |

`pnpm-workspace.yaml` 关闭了 peer 自动安装：`@deepseek-ai/dsh` 是宿主提供的运行时依赖。

---

## 文件结构

| 文件 | 职责 |
| --- | --- |
| `client.js` | 插件入口、组件装配与 SelectorImpl（状态声明+派生+渲染装配）。文件头保留模块索引；关键 Hook 与 `SelectorImpl` 都有 JSDoc `@param` / `@returns` 标注 |
| `client.hooks.js` | 7 个通用 Hook（定位/布局/Fast持久化/提交串行化/团队开关/滑轨/意图层控制器）。通过 `hooksApi` 传给 SelectorImpl 调用 |
| `client.effort.js` | 强度阶梯、调色板、混色、滑轨映射、星尘/绽放生成（纯函数，可脱离 React 单测） |
| `client.styles.js` | CSS 按逻辑拆成 11 个 `cssXxx` 函数（cssRoot / cssTrigger / cssTip / cssPopover / cssPane / cssEffort / cssRail / cssBloom / cssTeam / cssModelPage / cssDark），由 `css(P, metrics)` 聚合；`METRICS` 随本分块导出供 JS 端读取 |
| `client.views.js` | 模型页（`renderModelsView`）与强度面板（`renderEffortView`）的渲染函数；无状态，接收一个"渲染上下文"对象 |
| `index.js` | 插件入口（`apply` 空实现） |

测试位于 `test/`：`effort.test.mjs` 覆盖强度领域函数与调色板对比度底线，`locale.test.mjs` 覆盖词典键集、占位符一致性和硬编码文案检查，`loader.mjs` 提供最小 `window.__ModuleLoader__` 沙箱。

### 代码可读性约定

- **模块索引**：`client.js` 顶部列出了本文件内的分层（常量/工具/组件装配/SelectorImpl/apply）；大 Hook 迁至 `client.hooks.js`，视图迁至 `client.views.js`，跳读时先看这张表
- **命名**：不再使用 `M` / `U` 这类单字母参数；`metrics` = 布局度量表，`effortApi` = 强度领域模块，`viewsApi` = 视图渲染函数模块。CSS 变量前缀仍保留短名 `P`（模板串高频出现）
- **JSDoc**：所有 Hook 与主要组件都有 `@param` / `@returns`，两个大表（`EffortApi`、`Metrics`）用 `@typedef` 声明
- **视图与状态分离**：`SelectorImpl` 只保留状态声明 + 派生状态 + 渲染装配；模型页 / 强度面板的 JSX 已迁至 `client.views.js`，通过 `viewsApi.renderModelsView(ctx)` / `renderEffortView(ctx)` 调用
- **意图层与状态声明分离**：3 个内部 Hook（`useSelectionCommit` / `useTeamToggle` / `useRailDrag`）、意图层函数（`chooseEffort` / `resetToDefault` / `chooseModel` / `close` / `handleEscape` / …）以及 tooltip / 峰值定时器副作用都集中在 `useEffortController` 里；`SelectorImpl` 一行 `useEffortController({...})` 接入，拿到 `controller` 解构后只做渲染
- **CI 底线**：`pnpm lint` 启用 `id-length`（除回调短参）、`max-lines-per-function`（阈值 1000）与 react-hooks 规则，防止再次出现单函数 600+ 行的历史问题

### 已知遗留

`SelectorImpl` 已缩到 306 行（状态声明 + 派生状态 + 渲染装配）；`useEffortController` 268 行（3 个内部 Hook + 意图层函数 + tooltip / 峰值定时器副作用）；两者相加与原 686 行的 `SelectorImpl` 大体持平，但职责单一、边界清晰。若后续想再压缩，`useEffortController` 里可进一步抽 `usePopoverTooltip`（管理三个 tooltip 的 `useAnchoredTip` + 生命周期 effect）、`useRailEffects`（最新一次提交的 latest ref + 峰值 / 绽放定时器）等细粒度 hook。

---

## 许可证

[MIT](LICENSE)
