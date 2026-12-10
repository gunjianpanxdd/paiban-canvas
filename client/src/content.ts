/* ==========================================================================
   Versioned content schema. Renderer never reads literals — it reads this.
   Replacing this object (or a server payload) replaces the entire board.
   Migration is forward-only; each step returns a new schema version.
   Source: prompt.zh-CN.md lines 9, 24, 84-121 (exact ids/positions/copy).
   Demo content fully localized to Chinese; internal ids/keys stay stable.
   ========================================================================== */

export type PieceKind = 'photo' | 'note' | 'swatch' | 'line' | 'card' | 'emoji'
/** Internal tag keys stay stable (CSS vars / lookups depend on them). Custom
    categories added in the editor get a generated key, so allow arbitrary
    strings while keeping the five built-in names as autocomplete hints. */
export type TagName = 'Texture' | 'Light' | 'Objects' | 'Pattern' | 'Color' | (string & {})

export interface BoardDef {
  id: string
  number: string
  name: string
  x: number
  y: number
  w: number
  h: number
  /** 锁定后该分区的素材不可拖动/删除，分区本身不可删改名。 */
  locked?: boolean
}

/** Create the next board section, placed below everything already on the mat. */
export function makeBoard(boards: BoardDef[], name = '新分区'): BoardDef {
  const seq = boards.reduce((m, b) => Math.max(m, Number(b.number) || 0), 0) + 1
  const maxY = boards.reduce((m, b) => Math.max(m, b.y + b.h), 0)
  const minX = boards.length ? Math.min(...boards.map(b => b.x)) : 0
  const maxX = boards.length ? Math.max(...boards.map(b => b.x + b.w)) : 1080
  return {
    id: `b-${Date.now().toString(36)}`,
    number: String(seq).padStart(2, '0'),
    name,
    x: minX, y: maxY + 260,
    w: Math.max(900, maxX - minX), h: 760,
  }
}

export interface TagDef {
  id: string
  name: TagName   // internal key, never displayed
  label: string   // display name
  color: string
}

export interface PieceData {
  caption?: string
  src?: string
  alt?: string
  text?: string
  color?: string
  name?: string
  hex?: string
  author?: string
  from?: string
  to?: string
  fromAnchor?: string
  toAnchor?: string
  label?: string
  style?: 'solid' | 'dashed'
  /** emoji 贴纸：贴在画布上的表情标记。 */
  emoji?: string
}

/** Text label drawn at a line's midpoint. */
export interface LineLabel { id: string; text: string }

/** Dragged cluster-frame offsets, keyed by stable tag id. */
export interface ClusterOffset { x: number; y: number }

export interface Piece {
  id: string
  kind: PieceKind
  board: string
  tag: TagName
  x: number          // absolute world coordinates
  y: number
  w: number
  rotation: number   // degrees
  data: PieceData
  version: number
}

export interface Content {
  version: number
  brand: string
  project: string
  direction: string
  slogan: string
  meta: string
  boards: BoardDef[]
  tags: TagDef[]
  pieces: Piece[]
  /** 地板配色：预设 id（如 mat-green）或 #rrggbb 自选色。随画板保存，
     别人打开分享页时看到和作者同一块地板，而不是浏览器本地默认值。 */
  mat?: string
  /** 旧版聚类视图的位置数据；功能已移除，仅为兼容历史存档保留。 */
  clusterOffsets?: Record<string, ClusterOffset>
  credit?: { label: string; url: string }
}

/* --- Board geometry: exact world rects from the spec, gaps widened
       (原版 120/80 的间距在 36 素材下视觉上贴在一起) --- */
const boards: BoardDef[] = [
  { id: 'b1', number: '01', name: '气质参考', x: 0, y: 0, w: 1080, h: 960 },
  { id: 'b2', number: '02', name: '色彩材质', x: 1400, y: -40, w: 1070, h: 960 },
  { id: 'b3', number: '03', name: '备选参考', x: 2740, y: 20, w: 900, h: 930 },
  { id: 'b4', number: '04', name: '纹样', x: 160, y: 1260, w: 1320, h: 900 },
  { id: 'b5', number: '05', name: '应用', x: 1780, y: 1230, w: 1310, h: 900 },
]

const tags: TagDef[] = [
  { id: 't1', name: 'Texture', label: '材质', color: '#FFC21F' },
  { id: 't2', name: 'Light', label: '光线', color: '#86D2FF' },
  { id: 't3', name: 'Objects', label: '物件', color: '#FF4A1C' },
  { id: 't4', name: 'Pattern', label: '纹样', color: '#FF9CC7' },
  { id: 't5', name: 'Color', label: '色彩', color: '#FFF8E8' },
]

/** Push tag colors into CSS vars so every dot/label follows edits live. */
export function applyTagColors(tags: TagDef[]) {
  const root = document.documentElement
  tags.forEach(t => root.style.setProperty(`--tag-${t.name.toLowerCase()}`, t.color))
}

const IMG = '/images/'

/** Local piece spec: position relative to its board origin. */
type Seed = [id: string, kind: PieceKind, board: string, tag: TagName, x: number, y: number, w: number, rot: number, payload: string | PieceData]

const seeds: Seed[] = [
  ['p-marsh', 'photo', 'b1', 'Light', 0, 120, 660, -1.2, { src: IMG + 'marsh.webp', caption: '破晓的盐沼', alt: '黎明时分的盐沼，蓝色水道蜿蜒穿过绿色海蓬子滩，橙色的天空。' }],
  ['p-lobby', 'photo', 'b1', 'Texture', 620, 150, 440, 2, { src: IMG + 'lobby.webp', caption: '门厅灰泥与水磨石', alt: '咖啡店门厅：石灰洗墙面、贝壳碎水磨石地面，万寿菊色长椅沐浴在晨光里。' }],
  ['p-pourville', 'photo', 'b1', 'Light', 60, 500, 400, 1.4, { src: IMG + 'low-tide-pourville.jpg', caption: '《退潮的普维尔》 莫奈', alt: '油画：退潮后的滩涂，苍白的悬崖下，金色阳光洒在蓝色海面上。' }],
  ['n-1', 'note', 'b1', 'Light', 470, 510, 240, -2.5, { text: '开场定调：低光、退潮色，先让画面安静下来。', color: 'marigold', author: '设计' }],
  ['s-sand', 'swatch', 'b1', 'Color', 730, 520, 150, -4, { hex: '#0A5C4B', name: '绿垫' }],
  ['s-samphire', 'swatch', 'b1', 'Color', 860, 560, 150, 5, { hex: '#FFF8E8', name: '暖纸' }],
  ['n-2', 'note', 'b1', 'Texture', 720, 700, 240, 3, { text: '底色锁定：绿垫 #0A5C4B · 纸片 #FFF8E8 · 朱红只做点缀。', color: 'pink', author: '设计' }],

  ['p-room', 'photo', 'b2', 'Light', 0, 120, 360, -1.5, { src: IMG + 'room.webp', caption: '朝盐沼的客房', alt: '客房：靛蓝床头板、皱起的水洗白亚麻，高窗正对盐沼。' }],
  ['p-linen', 'photo', 'b2', 'Texture', 330, 140, 300, 2.2, { src: IMG + 'linen.webp', caption: '水洗亚麻，两色染', alt: '叠好的水洗亚麻布，靛蓝与万寿菊两色，俯拍在绿色桌面上。' }],
  ['p-smallwaves', 'photo', 'b2', 'Pattern', 610, 130, 460, -1, { src: IMG + 'small-waves.jpg', caption: '《小浪》 神坂雪佳', alt: '版画：层叠的低浪，沙色与淡灰色带。' }],
  ['p-teabowl', 'photo', 'b2', 'Objects', 360, 470, 320, -2, { src: IMG + 'tea-bowl.jpg', caption: '茶碗，桃山时代', alt: '一只粗陶褐釉茶碗，灰色底。' }],
  ['s-seaglass', 'swatch', 'b2', 'Color', 680, 480, 150, 3, { hex: '#8CC7B8', name: '海玻璃' }],
  ['s-kiln', 'swatch', 'b2', 'Color', 820, 500, 150, -3, { hex: '#B8AC93', name: '窑灰' }],
  ['n-3', 'note', 'b2', 'Color', 60, 640, 240, 2, { text: '主色用海玻璃与窑灰，两色比例 9 : 13。', color: 'sky', author: '主理' }],
  ['n-4', 'note', 'b2', 'Texture', 690, 700, 240, -3, { text: '材质统一走水洗亚麻，不加抛光。', color: 'marigold', author: '主理' }],

  ['p-bar', 'photo', 'b3', 'Light', 0, 120, 500, 1.2, { src: IMG + 'bar.webp', caption: '暮色中的潮汐吧', alt: '暮色下的小酒吧：锌皮吧台、绿釉砖、琥珀色玻璃吊灯。' }],
  ['p-nocturne', 'photo', 'b3', 'Light', 460, 160, 440, -2, { src: IMG + 'nocturne.jpg', caption: '《夜曲》 惠斯勒', alt: '灰色调版画：孤舟停在静水上，远处是一座昏暗的小镇。' }],
  ['p-marbled', 'photo', 'b3', 'Objects', 40, 540, 340, -1.5, { src: IMG + 'marbled-bowl.jpg', caption: '绞胎碗，北宋', alt: '一只绞胎碗，棕与米色的泥料漩涡纹理。' }],
  ['n-5', 'note', 'b3', 'Objects', 380, 500, 240, 2.5, { text: '锌皮台面旧照，气质对，两个方案都能借用。', color: 'pink', author: '研发' }],
  ['n-6', 'note', 'b3', 'Objects', 640, 540, 240, -2, { text: '粗陶餐具两版都想要，得二选一。', color: 'marigold', author: '设计' }],
  ['s-night', 'swatch', 'b3', 'Color', 360, 720, 150, -4, { hex: '#1F2A33', name: '炭夜' }],
  ['s-rope', 'swatch', 'b3', 'Color', 510, 740, 150, 4, { hex: '#B98B4E', name: '牛皮纸' }],

  ['p-rising', 'photo', 'b4', 'Pattern', 0, 120, 600, -1.4, { src: IMG + 'rising-waves.jpg', caption: '《升浪》 神坂雪佳', alt: '版画：奶白色的浪卷起一弯淡月，深藏青的底色。' }],
  ['p-hiroshige', 'photo', 'b4', 'Pattern', 560, 120, 440, 1.8, { src: IMG + 'shellfish-susaki.jpg', caption: '《洲崎拾贝》 歌川广重', alt: '版画：人们在潮滩上拾贝，桃色天空。' }],
  ['p-feathered', 'photo', 'b4', 'Texture', 520, 460, 560, -1, { src: IMG + 'feathered-panel.jpg', caption: '羽饰织物，秘鲁', alt: '织物面板：蓝与黄的羽毛组成大块棋盘格。' }],
  ['p-shawl', 'photo', 'b4', 'Pattern', 40, 590, 420, 2, { src: IMG + 'shawl-border.jpg', caption: '披肩缘饰，克什米尔', alt: '织金披肩缘饰：红与绿的金色锥形涡卷纹样。' }],
  ['s-yellow', 'swatch', 'b4', 'Color', 1000, 130, 150, 5, { hex: '#F2B90F', name: '羽黄' }],
  ['s-red', 'swatch', 'b4', 'Color', 1110, 290, 150, -3, { hex: '#B3341E', name: '氧化红' }],
  ['n-7', 'note', 'b4', 'Pattern', 1050, 520, 240, 3, { text: '主视觉裁进这道浪，去掉月亮，做成虚线。', color: 'sky', author: '设计' }],

  ['p-jacket', 'photo', 'b5', 'Objects', 0, 130, 340, -1.8, { src: IMG + 'jacket.webp', caption: '靛蓝工装夹克', alt: '靛蓝棉质工装夹克，铜扣，挂在石灰洗墙面上的木挂钩。' }],
  ['p-riga', 'photo', 'b5', 'Objects', 300, 120, 540, 1.5, { src: IMG + 'prestige-robe.jpg', caption: '礼仪长袍，尼日利亚', alt: '宽大的靛蓝长袍平铺，浅色刺绣镶板。' }],
  ['p-munisak', 'photo', 'b5', 'Pattern', 800, 130, 500, -1.2, { src: IMG + 'robe-bukhara.jpg', caption: '女子长袍，布哈拉', alt: '一件大胆的李子黄红伊卡特纹样长袍。' }],
  ['p-loom', 'photo', 'b5', 'Pattern', 360, 470, 320, -2.4, { src: IMG + 'leaf-loom.jpg', caption: '叶纹印花棉布，阿尔萨斯', alt: '深蓝印花棉布，浅色程式化的叶枝纹样。' }],
  ['s-indigo', 'swatch', 'b5', 'Color', 700, 470, 150, 3, { hex: '#17305E', name: '深海靛' }],
  ['s-zinc', 'swatch', 'b5', 'Color', 850, 520, 150, -4, { hex: '#FF4A1C', name: '朱红' }],
  ['n-8', 'note', 'b5', 'Color', 1040, 530, 240, 2.4, { text: '应用层：官网 hero 绿垫铺底，分享卡片带一角胶带。', color: 'pink', author: '运营' }],
]

function makePieces(): Piece[] {
  const byId = new Map(boards.map(b => [b.id, b]))
  return seeds.map(([id, kind, board, tag, rx, ry, w, rotation, payload]) => {
    const b = byId.get(board)!
    const data: PieceData = typeof payload === 'string' ? { text: payload } : payload
    return { id, kind, board, tag, x: b.x + rx, y: b.y + ry, w, rotation, data, version: 1 }
  })
}

export const DEFAULT_CONTENT: Content = {
  version: 2,
  brand: '拍板',
  project: '拍板 · 品牌视觉提案',
  direction: '给拍板自己定调：绿垫、纸片、朱红，再加一点海的凉意。',
  slogan: '摊开参考，定下方向',
  meta: '第 2 轮提案 · 36 个素材 · 5 个分区',
  boards,
  tags,
  pieces: makePieces(),
}

/** 新建画板 = 一张真正的空白桌：一个空分区 + 分类骨架，不带任何示例素材。
    brand/project/direction 来自创建弹窗，不再写死「未命名」。 */
export function makeBlankContent(project = '未命名画板', direction = ''): Content {
  return {
    version: 2,
    brand: '拍板',
    project,
    direction,
    slogan: '摊开参考，定下方向',
    meta: '1 个分区 · 0 个素材',
    boards: [{ id: 'b-1', number: '01', name: '分区一', x: 0, y: 0, w: 1080, h: 960 }],
    tags: structuredClone(DEFAULT_CONTENT.tags),
    pieces: [],
  }
}

/* --- Migration: add fields / normalize without touching component code. --- */
export function migrate(raw: Partial<Content> | null | undefined): Content {
  if (!raw) return structuredClone(DEFAULT_CONTENT)
  let c: Content = { ...structuredClone(DEFAULT_CONTENT), ...raw } as Content

  if (!c.version || c.version < 1) {
    c = { ...c, version: 1, pieces: (c.pieces || []).map(p => ({ ...p, version: p.version || 1 })) }
  }
  // v2: add slogan + line/card kinds support and normalize tag colors.
  if (c.version < 2) {
    c = {
      ...c,
      version: 2,
      slogan: c.slogan || DEFAULT_CONTENT.slogan,
      pieces: (c.pieces || []).map(p => ({ ...p, data: p.data || {}, version: 2 })),
    }
  }
  // Empty arrays fall back to the default frame so a thin payload still renders.
  if (!c.boards?.length) c.boards = structuredClone(DEFAULT_CONTENT.boards)
  if (!c.tags?.length) c.tags = structuredClone(DEFAULT_CONTENT.tags)
  c.tags = c.tags.map(t => {
    const fallback = DEFAULT_CONTENT.tags.find(x => x.name === t.name)
    const color = (t.color && !t.color.startsWith('var(')) ? t.color : (fallback?.color || '#FFC21F')
    return { ...t, label: t.label || fallback?.label || t.name, color }
  })
  if (!c.clusterOffsets || typeof c.clusterOffsets !== 'object') c.clusterOffsets = {}
  c.pieces = (c.pieces || []).map(p => ({ ...p, rotation: p.rotation || 0, w: p.w || 240 }))
  return c
}

/** Material count used everywhere in the UI. Connection lines are stored as
    pieces for persistence but are NOT materials — counting them made board 1
    look one higher for every line drawn. */
export const countMaterial = (pieces: Piece[]) => pieces.filter(p => p.kind !== 'line').length

/** Validate a server/JSON payload shape before adopting it. */
export function isContent(value: unknown): value is Content {
  if (!value || typeof value !== 'object') return false
  const c = value as Partial<Content>
  return Array.isArray(c.boards) && Array.isArray(c.tags) && Array.isArray(c.pieces)
}
