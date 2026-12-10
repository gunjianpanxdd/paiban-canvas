import React from 'react'

/**
 * 拍板字标（wordmark）— ink-doodle-svg 技法的手绘 SVG。
 *
 * 与 BrandMark 的分工：
 * - BrandMark  = 小尺寸方形图形标（画布索引卡 / 登录页），24–36px。
 * - BrandWordmark = 工作台左轨的字标，图形 + 手绘笔画的「拍板」两字，不用字体渲染。
 *
 * 技法来自 ink-doodle-svg：实体物件优先、粗墨线圆角端点、微倾斜、弧线 + 四角星点缀。
 * 色板有意偏离 skill 的荧光黄：accent 用项目朱红 var(--vermilion)，星用 var(--butter)，
 * 遵循项目「绿垫 + 纸片 + 朱红」的视觉 DNA（见 client/src/styles/tokens.css）。
 */
export function BrandWordmark({ width = 150, label = '拍板' }: { width?: number; label?: string }) {
  return (
    <svg
      width={width}
      height={width * 116 / 400}
      viewBox="0 0 400 116"
      role="img"
      aria-label={label}
      style={{ display: 'block', flex: '0 0 auto' }}
    >
      <g transform="rotate(-3 200 58)">
        {/* 背页：奶油纸片，右旋制造折起层次 */}
        <g transform="rotate(6 58 58)">
          <rect x="30" y="26" width="58" height="66" rx="8"
            fill="#f9f0d8" stroke="#1a1a1a" strokeWidth="3" strokeLinejoin="round" />
        </g>
        {/* 前页：白纸 + 折痕 + 朱红落印 */}
        <g transform="rotate(-5 50 52)">
          <rect x="22" y="20" width="58" height="66" rx="8"
            fill="#ffffff" stroke="#1a1a1a" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M38 24c-2 16-2 42 0 58"
            fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" opacity=".42" />
          <circle cx="64" cy="68" r="9.5" fill="var(--vermilion)" stroke="#1a1a1a" strokeWidth="2.4" />
          <circle cx="61" cy="65" r="2.2" fill="#ffffff" opacity=".85" />
        </g>

        {/* 手绘笔画「拍板」——不用字体，全部是墨线 path */}
        <g fill="none" stroke="#1a1a1a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          {/* 拍 · 扌 */}
          <path d="M146 45l26-2" />
          <path d="M160 33v44c0 6-4 9-10 8" />
          <path d="M144 70l26-11" />
          {/* 拍 · 白 */}
          <path d="M196 31l-9 11" />
          <path d="M187 42v41" />
          <path d="M187 42l31-1v42" />
          <path d="M187 56l31-1" />
          <path d="M187 70l31-1" />
          <path d="M187 83l31-1" />
          {/* 板 · 木 */}
          <path d="M238 45l31-1" />
          <path d="M253 33v51" />
          <path d="M253 57l-17 21" />
          <path d="M253 57l17 21" />
          {/* 板 · 反（厂 + 又） */}
          <path d="M282 39l37-2" />
          <path d="M282 39l-9 43" />
          <path d="M294 55l24-1-11 13" />
          <path d="M299 57l16 24" />
        </g>

        {/* 涂鸦点缀：右上弧线 + 四角星 */}
        <path d="M344 40c3-6 7-9 12-10"
          fill="none" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M350 56c4-3 8-4 12-3"
          fill="none" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M366 30l4-8 4 8 8 3-8 3-4 8-4-8-8-3z"
          fill="var(--butter)" stroke="#1a1a1a" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
