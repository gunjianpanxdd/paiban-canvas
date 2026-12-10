/**
 * 打开画板 · 手绘涂鸦小图（ink-doodle-svg）。
 * 主题：一张被图钉/夹子立起来的画布，等着被继续画 —— 对应右侧「打开画板」入口。
 * 幅面 400×116（窄条规范），色板 / 笔触遵循 ink-doodle-svg，check-style.mjs 零 FAIL。
 */
export function OpenBoardDoodle() {
  return (
    <svg viewBox="0 0 400 116" fill="none" className="open-board-doodle" aria-hidden="true">
      {/* 主角：立起来的画布，左倾 */}
      <g transform="rotate(-5 150 60)">
        <rect x="70" y="16" width="150" height="84" rx="10" fill="#ffffff" stroke="#1a1a1a" strokeWidth="3.5" />
        {/* 画布上的画：折线山景 + 太阳 */}
        <circle cx="180" cy="42" r="9" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="2.5" />
        <path d="M86 88l24-26 18 18 22-28 34 36" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* 底部画架横档 */}
        <path d="M70 100h150" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* 次要：铅笔，反向倾斜，压在画布右下 */}
      <g transform="rotate(34 244 78)">
        <rect x="236" y="52" width="16" height="52" rx="3" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="2.5" />
        <path d="M244 110l-5-6h10z" fill="#1a1a1a" />
        <path d="M236 58h16" stroke="#1a1a1a" strokeWidth="2" />
      </g>
      {/* 点缀：弧线 + 四角星 */}
      <path d="M300 76c4-6 9-9 15-10" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M306 92c5-3 10-4 15-3" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M350 30l4-8 4 8 8 3-8 3-4 8-4-8-8-3z" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="2" />
    </svg>
  )
}
