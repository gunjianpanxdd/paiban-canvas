import React from 'react'

/**
 * 拍板品牌标记：手绘墨线风的「折起纸片 + 朱红印章」。
 * 技法来自 ink-doodle-svg（画实体物件、粗墨线、圆角、微倾斜），
 * 色板用产品品牌 token（--ink #1A1A2E / 暖纸 #FFF8E8 / 朱红 #FF4A1C）。
 * 24px 下保留：双页折纸 + 折痕 + 印章点三个元素，再少就认不出是"纸"了。
 */
export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flex: `0 0 ${size}px` }}>
      {/* 背页：暖纸色，微微右旋，制造折起的手绘层次 */}
      <g transform="rotate(5 26 26)">
        <rect x="14" y="12" width="23" height="29" rx="3.5"
          fill="#FFF8E8" stroke="#1A1A2E" strokeWidth="2.6" strokeLinejoin="round" />
      </g>
      {/* 前页：白纸，微微左旋 */}
      <g transform="rotate(-4 22 22)">
        <rect x="10" y="8" width="24" height="30" rx="3.5"
          fill="#fff" stroke="#1A1A2E" strokeWidth="2.8" strokeLinejoin="round" />
        {/* 折痕：手绘微弯竖线 */}
        <path d="M17 9.6 C16.5 18 16.5 28.5 17 36.3"
          fill="none" stroke="#1A1A2E" strokeWidth="1.7" strokeLinecap="round" opacity=".4" />
        {/* 朱红印章：拍板定案的落印 */}
        <circle cx="28.5" cy="30.5" r="5.2" fill="#FF4A1C" stroke="#1A1A2E" strokeWidth="2.2" />
        <circle cx="26.7" cy="28.7" r="1.3" fill="#fff" opacity=".8" />
      </g>
    </svg>
  )
}
