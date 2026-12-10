/**
 * 最近画板 · 手绘涂鸦徽记（ink-doodle-svg）。
 * 主题：排期本上被图钉定住「最近」那一格 —— 对应 feature band 的「最近画板」。
 * 幅面 360×240（主体撑满，作标题行内徽记），色板 / 笔触遵循 ink-doodle-svg，check-style.mjs 零 FAIL。
 */
export function RecentBoardDoodle() {
  return (
    <svg viewBox="0 0 360 240" fill="none" className="recent-display" aria-hidden="true">
      {/* 主角：日历本，撑满主体，左倾 */}
      <g transform="rotate(-5 175 125)">
        <rect x="40" y="30" width="250" height="178" rx="16" fill="#ffffff" stroke="#1a1a1a" strokeWidth="3.5" />
        {/* 顶部装订条 + 三个环 */}
        <rect x="40" y="30" width="250" height="30" rx="14" fill="#f9f0d8" stroke="#1a1a1a" strokeWidth="2.5" />
        <circle cx="90" cy="26" r="5" fill="#ffffff" stroke="#1a1a1a" strokeWidth="2" />
        <circle cx="165" cy="26" r="5" fill="#ffffff" stroke="#1a1a1a" strokeWidth="2" />
        <circle cx="240" cy="26" r="5" fill="#ffffff" stroke="#1a1a1a" strokeWidth="2" />
        {/* 日历格网 3×2 */}
        <path d="M40 92h250M40 150h250M123 60v148M207 60v148" stroke="#e3e1da" strokeWidth="2" />
        {/* 最近那一格：荧光黄高亮 */}
        <rect x="126" y="94" width="79" height="54" rx="7" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="2.5" />
        {/* 格内的小画板照片：白照片 + 折线山景 */}
        <rect x="146" y="102" width="40" height="38" rx="5" fill="#ffffff" stroke="#1a1a1a" strokeWidth="2" />
        <path d="M150 130l10-11 9 8 11-13 8 10" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* 次要：图钉，反向倾斜，压在高亮格右上 */}
      <g transform="rotate(14 258 66)">
        <path d="M258 28v26" stroke="#1a1a1a" strokeWidth="3" strokeLinecap="round" />
        <circle cx="258" cy="24" r="11" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="3" />
        <path d="M258 52l-5 7h10z" fill="#1a1a1a" />
      </g>

      {/* 点缀：对角空白的弧线 + 四角星 */}
      <path d="M304 168c4-7 9-11 15-13" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M312 192c6-4 11-5 17-4" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M298 198c1-6 4-10 8-13" stroke="#1a1a1a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M324 40l4-8 4 8 8 3-8 3-4 8-4-8-8-3z" fill="#ffe28a" stroke="#1a1a1a" strokeWidth="2" />
    </svg>
  )
}
