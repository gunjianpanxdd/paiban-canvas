# 拍板 · Paiban Canvas

> **摊开参考，定下方向。**

给独立创意工作者的「提案级无限画布」——把散落的参考图、便签、色卡和连线摊在绿色切割垫上，发一条链接，客户无需注册就能看懂方向、在素材旁锚定留言。首页即画布，不设营销落地页。

**语言 / Language:** [English](./README.md) · **简体中文**


---

## 它解决什么

自由职业者大量时间花在「解释创意」而非「产生创意」：客户只看到成品图，看不到思考过程，反馈永远是「感觉不太对」，于是反复改稿。拍板把「创意决策的沟通」本身产品化——方向摊开，客户在画布上锚定评论，创作者用 `草稿 → 验证 → 定稿` 三态推进。

- **游客沙盒**：访客可拖动查看画布，所有操作只写内存，原提案不会被改动。
- **分享与状态解耦**：分享链接永不改变画板状态。
- **两套表面**：画布页是沉浸绿垫，工作台页是暖纸表单，共享同一套设计 token。

## 快速开始（Docker，约 30 秒）

```bash
git clone https://github.com/gunjianpanxdd/paiban-canvas.git
cd paiban-canvas
cp server/.env.example server/.env
# 编辑 server/.env：把 JWT_SECRET 设成一长串随机值（openssl rand -hex 32）
docker compose up -d --build
```

打开 <http://localhost:8790>。首个注册的账号自动成为管理员。整套服务只暴露一个端口：nginx 托管 SPA 并把 `/api`、`/uploads` 反代到后端，SQLite 与上传文件放在同一个命名卷里。


### 本地开发

```bash
npm run dev                                  # 同时拉起 API(8787) + Web(8788)
cd client && npx tsc -b && npx vite build     # 前端验证
cd server && npx tsc --noEmit                 # 后端验证
```

生产环境必须配置 `server/.env`——`NODE_ENV=production` 且缺少 `JWT_SECRET` 时服务会拒绝启动。

## 当前功能

| 能力 | 状态 |
|---|---|
| 无限画布：拖拽 / 缩放 / 惯性 / 小地图 / 快捷键 | ✅ 可用 |
| 素材：照片 / 便签 / 色卡 / 连线 / emoji 贴纸 / 嵌图卡 | ✅ 可用 |
| 画板 CRUD、自动保存、版本号、三态切换 | ✅ 可用 |
| 邮箱密码注册登录、邀请码双方各 +1 板 | ✅ 可用 |
| 分享：链接 / 二维码 / 密码保护 / 收回 | ✅ 可用 |
| 访客锚定留言（含附图）、作者侧已读 | ✅ 可用 |
| 工作台：日历 / 看板 / 素材库 / 洞察 | ✅ 可用 |
| 管理后台、排期 CSV 导出 | ✅ 可用 |

## 技术架构

```
client/  Vite 5 + React 18 + TS + Tailwind 3 + GSAP   （开发端口 8788）
server/  Express 4 + better-sqlite3 + JWT + multer     （开发端口 8787）
engine/  camera / geometry / items —— 纯几何与相机函数
```

配色以 `client/src/styles/tokens.css` 为准；图标统一走 Phosphor（单一出口 `icons.ts`）。

## 参与贡献

见 [`CONTRIBUTING.md`](./CONTRIBUTING.md)。先读 [`AGENTS.md`](./AGENTS.md)：目录地图、硬约束（图标只从 `icons.ts` 取、禁用 `window.confirm` / 原生 `<select>`、颜色先加 token）都在那里。

## 开源许可

MIT —— 见 [`LICENSE`](./LICENSE)。字体为 OFL-1.1，素材来源见 [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) 与 [`client/ASSETS.md`](./client/ASSETS.md)。

> 本项目是从一块「无限画布参考模板」演化而来的产品化实践。产品中文名仍叫「拍板」，仓库与包名用 `paiban-canvas`。
