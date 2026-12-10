/** 分享海报：用 Canvas 现场绘制，二维码由调用方按实际访问地址生成后传入。
    竖版 720×1000，适合直接发到微信 / 小红书。 */

type PosterOpts = {
  title: string
  direction: string
  coverSrc?: string | null
  url: string
  qrDataUrl: string
  creator?: string
  /** 'board' 分享画板（默认）；'invite' 邀请好友，换一套文案。 */
  kind?: 'board' | 'invite'
}

const W = 720
const H = 1000
const INK = '#1a1a2e'
const MAT = '#0A5C4B'
const PAPER = '#FFF8E8'
const VERMILION = '#FF4A1C'
const DISPLAY = "'Bricolage Grotesque', 'PingFang SC', 'Microsoft YaHei', sans-serif"
const UI = "'DM Sans', 'PingFang SC', 'Microsoft YaHei', sans-serif"

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** 按最大宽度折行，返回实际行数。 */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const ch of text.replace(/\s+/g, ' ').trim()) {
    const next = line + ch
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = ch
      if (lines.length === maxLines) break
    } else line = next
  }
  if (line && lines.length < maxLines) lines.push(line)
  return lines
}

export async function generateSharePoster(opts: PosterOpts): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // 纸面底 + 顶部墨绿标题区
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = MAT
  ctx.fillRect(0, 0, W, 210)
  ctx.fillStyle = VERMILION
  ctx.fillRect(48, 46, 56, 8)

  ctx.fillStyle = PAPER
  const invite = opts.kind === 'invite'
  ctx.font = `700 20px ${UI}`
  ctx.fillText(invite ? '拍板 · 好友邀请' : '拍板 · 方向提案', 48, 96)
  ctx.font = `800 44px ${DISPLAY}`
  const titleLines = wrapText(ctx, invite ? (opts.title || '一起摊开参考') : (opts.title || '未命名画板'), W - 96, 2)
  titleLines.forEach((ln, i) => ctx.fillText(ln, 48, 156 + i * 52))

  // 封面图：真实比例裁切进固定窗口；邀请场景画一张纸片示意，加载失败退化为墨绿留白
  const box = { x: 48, y: 246, w: W - 96, h: 330 }
  ctx.fillStyle = '#E9E2CE'
  ctx.fillRect(box.x, box.y, box.w, box.h)
  if (invite) {
    // 邀请封面直接用真实画板的语言画一张示意：绿垫 + 网点 + 分区裁切角 +
    // 大写分区名 + 暖白纸片（照片 + caption + tag 色点）。不再用彩头小卡。
    ctx.save()
    ctx.beginPath()
    ctx.rect(box.x, box.y, box.w, box.h)
    ctx.clip()
    ctx.fillStyle = MAT
    ctx.fillRect(box.x, box.y, box.w, box.h)
    ctx.fillStyle = 'rgba(255,248,232,.26)'
    for (let y = box.y + 22; y < box.y + box.h - 10; y += 26) {
      for (let x = box.x + 20; x < box.x + box.w - 10; x += 26) {
        ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill()
      }
    }
    // 分区裁切角（与画布 CropMarks 一致：44 长 / 3 粗 / 70% 不透明）
    ctx.strokeStyle = 'rgba(255,248,232,.7)'
    ctx.lineWidth = 3
    ;[[box.x + 16, box.y + 16, 1, 1], [box.x + box.w - 16, box.y + 16, -1, 1],
      [box.x + 16, box.y + box.h - 16, 1, -1], [box.x + box.w - 16, box.y + box.h - 16, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath()
      ctx.moveTo(cx, cy + 30 * sy); ctx.lineTo(cx, cy); ctx.lineTo(cx + 30 * sx, cy)
      ctx.stroke()
    })
    // 分区标题：画布上就是 64px 展示字 + 高亮块
    ctx.fillStyle = PAPER
    ctx.font = `800 40px ${DISPLAY}`
    ctx.fillText('01  参考方向', box.x + 56, box.y + 78)
    ctx.fillStyle = '#FFC21F'
    ctx.fillRect(box.x + 56, box.y + 92, 118, 9)
    // 三张真实纸片：暖白底 + 图片窗 + caption + tag 色点（各自微旋转）
    const cards = [
      { x: box.x + 48, y: box.y + 126, rot: -0.07, photo: '#D9A55F', tag: '#FFC21F' },
      { x: box.x + 238, y: box.y + 112, rot: 0.05, photo: '#4F7D92', tag: '#86D2FF' },
      { x: box.x + 428, y: box.y + 138, rot: 0.11, photo: '#9C6B7E', tag: '#FF9CC7' },
    ]
    const cw = 162, ch = 164
    cards.forEach(c => {
      ctx.save()
      ctx.translate(c.x + cw / 2, c.y + ch / 2)
      ctx.rotate(c.rot)
      ctx.fillStyle = 'rgba(0,0,0,.28)'
      ctx.fillRect(-cw / 2 + 5, -ch / 2 + 8, cw, ch)
      ctx.fillStyle = PAPER
      ctx.fillRect(-cw / 2, -ch / 2, cw, ch)
      // 胶带
      ctx.fillStyle = 'rgba(255,194,31,.7)'
      ctx.fillRect(-22, -ch / 2 - 5, 44, 13)
      // 图片窗（色块 + 一条地平线，读作照片而非纯色卡）
      ctx.fillStyle = c.photo
      ctx.fillRect(-cw / 2 + 9, -ch / 2 + 12, cw - 18, 104)
      ctx.fillStyle = 'rgba(255,248,232,.35)'
      ctx.fillRect(-cw / 2 + 9, -ch / 2 + 78, cw - 18, 38)
      // caption + tag 色点
      ctx.fillStyle = 'rgba(16,35,30,.55)'
      ctx.fillRect(-cw / 2 + 10, -ch / 2 + 128, cw - 44, 5)
      ctx.fillRect(-cw / 2 + 10, -ch / 2 + 141, cw - 74, 4)
      ctx.fillStyle = c.tag
      ctx.beginPath(); ctx.arc(cw / 2 - 16, -ch / 2 + 136, 5, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    })
    ctx.restore()
  } else if (opts.coverSrc) {
    const img = await loadImage(opts.coverSrc)
    if (img) {
      const scale = Math.max(box.w / img.width, box.h / img.height)
      const dw = img.width * scale
      const dh = img.height * scale
      ctx.save()
      ctx.beginPath()
      ctx.rect(box.x, box.y, box.w, box.h)
      ctx.clip()
      ctx.drawImage(img, box.x + (box.w - dw) / 2, box.y + (box.h - dh) / 2, dw, dh)
      ctx.restore()
    }
  }
  ctx.strokeStyle = 'rgba(26,35,46,.18)'
  ctx.lineWidth = 1
  ctx.strokeRect(box.x, box.y, box.w, box.h)

  // 方向说明（邀请场景换成利益点）
  ctx.fillStyle = INK
  ctx.font = `400 22px ${UI}`
  const dir = invite
    ? (opts.direction?.trim() || '好友通过海报里的二维码注册，你俩各得一块画板，一起摊开参考、定下方向。')
    : (opts.direction?.trim() || '摊开参考，定下方向。')
  wrapText(ctx, dir, W - 96, 3).forEach((ln, i) => ctx.fillText(ln, 48, 626 + i * 34))

  // 底部二维码区
  const footY = 762
  ctx.fillStyle = '#F2ECD9'
  ctx.fillRect(0, footY, W, H - footY)
  ctx.fillStyle = INK
  ctx.fillRect(0, footY, W, 3)

  const qr = await loadImage(opts.qrDataUrl)
  const qrSize = 150
  const qrX = 48, qrY = footY + 34
  ctx.fillStyle = '#fff'
  ctx.fillRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16)
  if (qr) ctx.drawImage(qr, qrX, qrY, qrSize, qrSize)

  ctx.fillStyle = INK
  ctx.font = `800 28px ${DISPLAY}`
  ctx.fillText(invite ? '扫码领你的画板' : '扫码看看这个方向', qrX + qrSize + 34, qrY + 40)
  ctx.fillStyle = '#4A5C55'
  ctx.font = `400 18px ${UI}`
  const host = (() => { try { return new URL(opts.url).host } catch { return '拍板' } })()
  wrapText(ctx, host, 330, 2).forEach((ln, i) => ctx.fillText(ln, qrX + qrSize + 34, qrY + 78 + i * 26))
  ctx.fillStyle = MAT
  ctx.font = `700 17px ${UI}`
  ctx.fillText(invite
    ? (opts.creator ? `${opts.creator} 邀请你一起用` : '好友邀请 · 双方各得 1 块')
    : (opts.creator ? `${opts.creator} 邀请你看看` : '访客可免注册看板留言'), qrX + qrSize + 34, qrY + 136)

  return canvas.toDataURL('image/png')
}

/** 从画板内容里挑第一张有图片的素材作为封面。 */
export function pickCover(content: { pieces?: { data?: { src?: string; image?: string; url?: string } }[] } | null): string | null {
  if (!content?.pieces) return null
  for (const p of content.pieces) {
    const d = p?.data
    const src = d?.src || d?.image || d?.url
    if (src && /^(https?:|data:|\/)/.test(src)) return src
  }
  return null
}
