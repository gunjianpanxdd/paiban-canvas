# AGENTS.md — 拍板（Paiban）

> AI Agent / 新开发者的入口文件（Claude Code 约定：开工前先读这份）。
> 本文件讲「项目是什么、什么事情去哪个目录、哪些规矩不能破」。

## 1. 项目是什么

**拍板** —— 给独立创意工作者的**提案级无限画布** SaaS。

- Slogan：**摊开参考，定下方向。** 首页即画布，不设独立落地页。
- 核心场景：把散落的参考图 / 便签 / 色卡 / 连线摊开成客户看得懂、点得动、签得了字的方向。
- 游客免注册可拖动画布，改动不落库（沙盒隔离）。
- 画板三态：`draft` 草稿 → `review` 验证 → `final` 定稿。**分享与状态彻底解耦**：分享只发链接，不改状态。
- 商业模式：邮箱 + 密码注册（无验证码）；注册送 3 块板，邀请成功双方各 +1；Pro ¥10/月买交付能力（无限板 / 密码保护 / 品牌署名 / 导出 / 签核记录）；管理员由 `.env` 的 `ADMIN_EMAILS` 白名单决定。

## 2. 技术栈与启动

| 项 | 值 |
|---|---|
| 前端 | Vite 5 + React 18 + TS + Tailwind 3 + GSAP，dev 端口 **8788** |
| 后端 | Express 4 + better-sqlite3 + JWT + multer（tsx watch），API 端口 **8787** |
| 图标 | **Phosphor Icons** `@phosphor-icons/react`，唯一出口 `client/src/components/icons.ts` |
| 字体 | Bricolage Grotesque / Instrument Sans / DM Mono（@fontsource）；工作台自托管子集 Bricolage + DM Sans 在 `client/public/fonts/` |
| 数据库 | SQLite；所有建表 / 迁移是 `server/src/db.ts` 里的幂等脚本，启动自动执行 |

- 启动：`npm run dev`（根目录 → `dev.mjs` 同时拉起 8787 + 8788，Ctrl+C 一起关）
- 验证：`cd client && npx tsc -b && npx vite build`；`cd server && npx tsc --noEmit`
- 前端登录态：localStorage key `huaban_token`

## 3. 目录地图 —— 什么事情去哪个目录

| 你要做的事 | 去这里 |
|---|---|
| 画布交互：拖拽 / 选中 / 连线 / 工具条 / 快捷键 / 贴纸投放 / 右键菜单 / 状态下拉 | `client/src/components/canvas/BoardCanvas.tsx` |
| 左侧索引面板、面板收起、工作台入口 chip | `client/src/components/canvas/Panels.tsx` |
| 画布单元渲染：照片 / 便签 / 色卡 / 连线 / emoji | `client/src/components/canvas/PieceView.tsx` |
| 小地图 | `client/src/components/canvas/Minimap.tsx` |
| 几何 / 相机纯函数 | `client/src/engine/`（camera / geometry / items） |
| 通用 UI 原语：Button / Modal / Drawer / Input / Toast / EmptyState | `client/src/components/ui.tsx`（新弹窗一律用这里） |
| 图标 | `client/src/components/icons.ts`（只加映射，页面不直接 import 第三方） |
| 品牌 logo（手写 SVG） | `client/src/components/BrandMark.tsx` |
| 反馈气泡（含附图上传） | `client/src/components/FeedbackBubble.tsx` |
| 工作台四页：看板 / 日历 / 素材库 / 洞察 | `client/src/pages/workspace/`（Kanban / Calendar / Media / Insights） |
| 工作台外壳与左侧导航 | `client/src/components/PlannerShell.tsx` |
| 登录 / 注册 | `client/src/pages/Auth.tsx` |
| 画板页：新建 / 分享弹窗 / 工具栏接线 | `client/src/pages/Board.tsx` |
| 账户设置 | `client/src/pages/Account.tsx` |
| 邀请页 / 分享页 | `client/src/pages/Invite.tsx` / `Share.tsx` |
| 管理后台 | `client/src/pages/Admin.tsx` |
| 路由 / 应用装配 | `client/src/router.ts` / `App.tsx` |
| 所有后端请求封装 | `client/src/api.ts` |
| 认证上下文 | `client/src/auth.tsx` |
| 全局 token：颜色 / 字号 / 圆角 / 阴影 / 动效 | `client/src/styles/tokens.css`（新值先加 token） |
| **配色规范（唯一可信来源）** | `client/src/styles/tokens.css`（两套 surface / 控件规则 / 朱红纪律） |
| 画布 + 通用组件 + 弹窗原语样式 | `client/src/styles/app.css` |
| 工作台 / 账户 / 媒体页样式 | `client/src/styles/workspace.css` |
| 后端接口 | `server/src/routes/`（boards / auth / account / admin / share / media / uploads / feedback / insights） |
| 表结构 / 数据迁移 | `server/src/db.ts`（加幂等迁移，不手写 SQL 改库） |
| 后端入口 / JWT / 配置 | `server/src/index.ts` / `auth.ts` / `config.ts` |
| 上传文件落盘 | `server/src/data/uploads/`（multer，≤5MB，jpg/png/webp/gif） |
| 画布示例图片素材 | `client/public/images/` |
| 字体文件 | `client/public/fonts/` |
| 画布风格来源 | 参考模板 `infinite-canvas-moodboard` 的 `DESIGN.md` / `prompt`（外部私有模板，不随本仓库分发；落地规范见 `client/src/styles/tokens.css`） |
| 工作台风格来源 | 参考模板 `social-media-content-calendar` 的 `DESIGN.md` / `prompt`（同上） |
| 账户页视觉参考 | 参考模板 `therapist-private-practice-website`（米色 + 鼠尾草绿 + 编辑风，外部私有模板） |

## 4. 硬约束（违反必翻车）

1. **整体页面风格**唯一来源是两份参考模板的 `DESIGN.md` / `prompt`（路径见上表），从 token 层延展。**禁止**调用页面风格类 skill（oil-ui / draw-ui / doodle-card-ui / oil-frontend）强加整体视觉。所有配色取值以 `client/src/styles/tokens.css` 为准：画布绿垫 / 工作台暖纸两套 surface 不混用，朱红只用于单一主动作。
2. **组件级设计**（下拉 / 弹窗 / 菜单 / tooltip 等）：先调组件设计 skill 拿规范，再结合项目 token 落地，不要裸写样式。
3. **图标**只用 Phosphor，只从 `icons.ts` 取；禁止生成式图标 skill（oil-icon 已删除）。品牌 logo 是手写 SVG，不算图标库图标。
4. **截图纪律**：非视觉任务不截图；只有 UI 验收（用户要看效果 / 改样式需对照基准）才用浏览器截图。
5. **状态值**只有 `draft | review | final`，不要再引入 `shared` / `protected`；分享链接不改状态。
6. **新建画板 = 真空白**，不带示例内容。
7. **emoji 贴纸**：`kind='emoji'` 透明底，拖到哪个分区就归属哪个分区；锁定分区拒绝投放。
8. **弹窗互斥**：素材 / 贴纸 / 连线工具条同时只开一个；`.panel` / `.overlay` 必须排除画布 pan 指针捕获，否则 click 被重定向、按钮失灵。
9. **改后端表结构**就在 `db.ts` 加幂等迁移，不要直接改线上库。

## 5. Skill 使用纪律（画什么用什么）

| 需求 | 用哪个 | 产出 | 禁止 |
|---|---|---|---|
| **品牌 logo / 装饰插画 / 空状态配图** | 用户自带的 **`ink-doodle-svg`** | 手绘涂鸦风**内联 SVG 代码**（实体物件 + 粗墨线 + 圆角端点 + 微倾斜 + 弧线 + 四角星）；写完跑 `scripts/check-style.mjs` 零 FAIL | 不用 AI 生图；不拿它画整套图标、不做整页风格 |
| **下拉 / 弹窗 / 菜单 / 表单等控件设计** | **`oil-ui`** | 组件规范参考，再结合项目 token 落地 | 不裸写控件样式 |
| **全站功能图标** | 开源库 **Phosphor**（`icons.ts` 单一出口） | 矢量图标，`currentColor` | 不用生成式图标 skill（`oil-icon` 已删除）；不混用其他库 |
| **整体页面风格 / 卡片配色 / 版式** | **不调任何页面风格类 skill**（oil-ui / draw-ui / doodle-card-ui / oil-frontend 等） | 唯一来源是两份参考模板的 `DESIGN.md` / `prompt`，从 token 层延展 | 不用生成式风格覆盖模板风格 |

**本项目对 `ink-doodle-svg` 的既有偏离（有意为之，不要「纠正」回去）**：
- 该 skill 的标准色板是 `#1a1a1a / #fff / #ffe28a / #f9f0d8`，项目 logo 的 accent 用品牌朱红 `var(--vermilion)` 与 `var(--butter)`，遵循「绿垫 + 纸片 + 朱红」的产品 DNA。
- 品牌形象有两套：`BrandMark.tsx` = 小尺寸方形图形标（画布索引卡 / 登录页 24–36px）；`BrandWordmark.tsx` = 工作台左轨的手绘字标（纸片 + 印章 + 手绘笔画「拍板」）。两处都用 skill 技法手绘，**不引入字体渲染的「拍板」文字**。

## 6. 常见操作速查

- **加图标**：在 `icons.ts` 加一行 `export const Xxx = adapt(Phosphor.Yyy)`，页面按语义名导入；不要改页面 import 路径。
- **改字号 / 圆角 / 颜色**：先在 `tokens.css` 加 token 再引用，不在组件里裸写 px / hex。
- **加 API**：`client/src/api.ts` 加方法 → `server/src/routes/xxx.ts` 加路由 →（如需）`db.ts` 加迁移。
- **按钮点不动**：先查是否命中画布 root 的指针捕获；外层容器是否带 `.panel` / `.overlay`。
- **样式不生效**：查 CSS 特异性（历史坑：`.planner-shell button { color: inherit }` 曾压过 `.btn-ink` 的白字）。
