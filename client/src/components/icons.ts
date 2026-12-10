/* ==========================================================================
   全站唯一图标出口 — Phosphor Icons (MIT, @phosphor-icons/react)
   --------------------------------------------------------------------------
   页面保持原有语义名（Search / Plus / Trash2 ...）不变，本文件把它们映射到
   Phosphor 对应图形。历史调用点仍写 strokeWidth={1.75}：Phosphor 以 weight
   表达字重，这里统一吞掉该 prop，避免全站 99 处调用点改动。

   规则：
   - 新页面一律从 './icons'（或 '../components/icons'）导入，禁止直接 import
     第三方图标库，禁止生成式图标。
   - 尺寸沿用三档：16 / 18 / 20px，颜色继承 currentColor。
   - 品牌 logo 是手写 SVG（BrandMark.tsx），不在此列。
   ========================================================================== */
import { createElement, type ComponentType, type CSSProperties } from 'react'
import { ArrowClockwise as P_ArrowClockwise } from '@phosphor-icons/react/dist/icons/ArrowClockwise'
import { ArrowCounterClockwise as P_ArrowCounterClockwise } from '@phosphor-icons/react/dist/icons/ArrowCounterClockwise'
import { ArrowDown as P_ArrowDown } from '@phosphor-icons/react/dist/icons/ArrowDown'
import { ArrowElbowDownRight as P_ArrowElbowDownRight } from '@phosphor-icons/react/dist/icons/ArrowElbowDownRight'
import { ArrowLeft as P_ArrowLeft } from '@phosphor-icons/react/dist/icons/ArrowLeft'
import { ArrowSquareLeft as P_ArrowSquareLeft } from '@phosphor-icons/react/dist/icons/ArrowSquareLeft'
import { ArrowSquareOut as P_ArrowSquareOut } from '@phosphor-icons/react/dist/icons/ArrowSquareOut'
import { ArrowSquareRight as P_ArrowSquareRight } from '@phosphor-icons/react/dist/icons/ArrowSquareRight'
import { ArrowUp as P_ArrowUp } from '@phosphor-icons/react/dist/icons/ArrowUp'
import { ArrowUpRight as P_ArrowUpRight } from '@phosphor-icons/react/dist/icons/ArrowUpRight'
import { CalendarBlank as P_CalendarBlank } from '@phosphor-icons/react/dist/icons/CalendarBlank'
import { CaretDown as P_CaretDown } from '@phosphor-icons/react/dist/icons/CaretDown'
import { CaretRight as P_CaretRight } from '@phosphor-icons/react/dist/icons/CaretRight'
import { ChartBar as P_ChartBar } from '@phosphor-icons/react/dist/icons/ChartBar'
import { ChatCircle as P_ChatCircle } from '@phosphor-icons/react/dist/icons/ChatCircle'
import { Check as P_Check } from '@phosphor-icons/react/dist/icons/Check'
import { Circle as P_Circle } from '@phosphor-icons/react/dist/icons/Circle'
import { Clipboard as P_Clipboard } from '@phosphor-icons/react/dist/icons/Clipboard'
import { Clock as P_Clock } from '@phosphor-icons/react/dist/icons/Clock'
import { Columns as P_Columns } from '@phosphor-icons/react/dist/icons/Columns'
import { Copy as P_Copy } from '@phosphor-icons/react/dist/icons/Copy'
import { CornersOut as P_CornersOut } from '@phosphor-icons/react/dist/icons/CornersOut'
import { Crown as P_Crown } from '@phosphor-icons/react/dist/icons/Crown'
import { Cursor as P_Cursor } from '@phosphor-icons/react/dist/icons/Cursor'
import { DotsSixVertical as P_DotsSixVertical } from '@phosphor-icons/react/dist/icons/DotsSixVertical'
import { DotsThree as P_DotsThree } from '@phosphor-icons/react/dist/icons/DotsThree'
import { DownloadSimple as P_DownloadSimple } from '@phosphor-icons/react/dist/icons/DownloadSimple'
import { Envelope as P_Envelope } from '@phosphor-icons/react/dist/icons/Envelope'
import { Eye as P_Eye } from '@phosphor-icons/react/dist/icons/Eye'
import { Gear as P_Gear } from '@phosphor-icons/react/dist/icons/Gear'
import { Gift as P_Gift } from '@phosphor-icons/react/dist/icons/Gift'
import { ImageBroken as P_ImageBroken } from '@phosphor-icons/react/dist/icons/ImageBroken'
import { ImageSquare as P_ImageSquare } from '@phosphor-icons/react/dist/icons/ImageSquare'
import { Images as P_Images } from '@phosphor-icons/react/dist/icons/Images'
import { Lightbulb as P_Lightbulb } from '@phosphor-icons/react/dist/icons/Lightbulb'
import { Link as P_Link } from '@phosphor-icons/react/dist/icons/Link'
import { List as P_List } from '@phosphor-icons/react/dist/icons/List'
import { Lock as P_Lock } from '@phosphor-icons/react/dist/icons/Lock'
import { LockKey as P_LockKey } from '@phosphor-icons/react/dist/icons/LockKey'
import { LockKeyOpen as P_LockKeyOpen } from '@phosphor-icons/react/dist/icons/LockKeyOpen'
import { MagnifyingGlass as P_MagnifyingGlass } from '@phosphor-icons/react/dist/icons/MagnifyingGlass'
import { Minus as P_Minus } from '@phosphor-icons/react/dist/icons/Minus'
import { Note as P_Note } from '@phosphor-icons/react/dist/icons/Note'
import { Palette as P_Palette } from '@phosphor-icons/react/dist/icons/Palette'
import { Pause as P_Pause } from '@phosphor-icons/react/dist/icons/Pause'
import { PencilLine as P_PencilLine } from '@phosphor-icons/react/dist/icons/PencilLine'
import { PencilSimple as P_PencilSimple } from '@phosphor-icons/react/dist/icons/PencilSimple'
import { Play as P_Play } from '@phosphor-icons/react/dist/icons/Play'
import { Plus as P_Plus } from '@phosphor-icons/react/dist/icons/Plus'
import { Prohibit as P_Prohibit } from '@phosphor-icons/react/dist/icons/Prohibit'
import { Question as P_Question } from '@phosphor-icons/react/dist/icons/Question'
import { Shapes as P_Shapes } from '@phosphor-icons/react/dist/icons/Shapes'
import { ShareNetwork as P_ShareNetwork } from '@phosphor-icons/react/dist/icons/ShareNetwork'
import { ShieldCheck as P_ShieldCheck } from '@phosphor-icons/react/dist/icons/ShieldCheck'
import { SidebarSimple as P_SidebarSimple } from '@phosphor-icons/react/dist/icons/SidebarSimple'
import { SignOut as P_SignOut } from '@phosphor-icons/react/dist/icons/SignOut'
import { SkipForward as P_SkipForward } from '@phosphor-icons/react/dist/icons/SkipForward'
import { SlidersHorizontal as P_SlidersHorizontal } from '@phosphor-icons/react/dist/icons/SlidersHorizontal'
import { Sparkle as P_Sparkle } from '@phosphor-icons/react/dist/icons/Sparkle'
import { Square as P_Square } from '@phosphor-icons/react/dist/icons/Square'
import { SquaresFour as P_SquaresFour } from '@phosphor-icons/react/dist/icons/SquaresFour'
import { Sticker as P_Sticker } from '@phosphor-icons/react/dist/icons/Sticker'
import { Tag as P_Tag } from '@phosphor-icons/react/dist/icons/Tag'
import { TextT as P_TextT } from '@phosphor-icons/react/dist/icons/TextT'
import { Trash as P_Trash } from '@phosphor-icons/react/dist/icons/Trash'
import { TrendUp as P_TrendUp } from '@phosphor-icons/react/dist/icons/TrendUp'
import { UploadSimple as P_UploadSimple } from '@phosphor-icons/react/dist/icons/UploadSimple'
import { User as P_User } from '@phosphor-icons/react/dist/icons/User'
import { UserPlus as P_UserPlus } from '@phosphor-icons/react/dist/icons/UserPlus'
import { UsersThree as P_UsersThree } from '@phosphor-icons/react/dist/icons/UsersThree'
import { WarningCircle as P_WarningCircle } from '@phosphor-icons/react/dist/icons/WarningCircle'
import { X as P_X } from '@phosphor-icons/react/dist/icons/X'
import type { Icon, IconWeight } from '@phosphor-icons/react/lib'

export interface AppIconProps {
  size?: number | string
  weight?: IconWeight
  color?: string
  className?: string
  style?: CSSProperties
  mirrored?: boolean
  'aria-hidden'?: boolean | 'true' | 'false'
  'aria-label'?: string
  /** 兼容历史调用；Phosphor 用 weight 控制字重，此值被忽略。 */
  strokeWidth?: number
  [key: string]: unknown
}

export type AppIcon = ComponentType<AppIconProps>

/** 把 Phosphor 图标适配成历史调用签名（吞掉 strokeWidth，统一 regular 字重）。 */
function adapt(Comp: Icon): AppIcon {
  const Wrapped: AppIcon = (props) => {
    const { strokeWidth: _ignored, weight, ...rest } = props
    void _ignored
    return createElement(Comp, { ...rest, weight: weight ?? 'regular' } as never)
  }
  return Wrapped
}

/* --- 画布 ---------------------------------------------------------------- */
export const Search = adapt(P_MagnifyingGlass)
export const PanelLeft = adapt(P_SidebarSimple)
export const PanelLeftClose = adapt(P_ArrowSquareLeft)
export const PanelLeftOpen = adapt(P_ArrowSquareRight)
export const Shapes = adapt(P_Shapes)
export const Undo2 = adapt(P_ArrowCounterClockwise)
export const Redo2 = adapt(P_ArrowClockwise)
export const Minus = adapt(P_Minus)
export const Plus = adapt(P_Plus)
export const Maximize = adapt(P_CornersOut)
export const X = adapt(P_X)
export const Link2 = adapt(P_Link)
export const ImagePlus = adapt(P_ImageSquare)
export const Copy = adapt(P_Copy)
export const MousePointer2 = adapt(P_Cursor)
export const Trash2 = adapt(P_Trash)
export const Pencil = adapt(P_PencilSimple)
export const Check = adapt(P_Check)
export const StickyNote = adapt(P_Note)
export const Palette = adapt(P_Palette)
export const Circle = adapt(P_Circle)
export const Square = adapt(P_Square)
export const PencilLine = adapt(P_PencilLine)
export const ArrowUp = adapt(P_ArrowUp)
export const ArrowDown = adapt(P_ArrowDown)
export const GripVertical = adapt(P_DotsSixVertical)
export const Tag = adapt(P_Tag)
export const Type = adapt(P_TextT)
export const CornerDownRight = adapt(P_ArrowElbowDownRight)
export const Sticker = adapt(P_Sticker)
export const ImageOff = adapt(P_ImageBroken)
export const PenLine = adapt(P_PencilLine)
export const ClipboardPaste = adapt(P_Clipboard)
export const CircleHelp = adapt(P_Question)

/* --- 导航 / 页面 ---------------------------------------------------------- */
export const LayoutDashboard = adapt(P_SquaresFour)
export const CalendarDays = adapt(P_CalendarBlank)
export const Columns3 = adapt(P_Columns)
export const Images = adapt(P_Images)
export const BarChart3 = adapt(P_ChartBar)
export const Settings = adapt(P_Gear)
export const LogOut = adapt(P_SignOut)
export const Menu = adapt(P_List)
export const ArrowLeft = adapt(P_ArrowLeft)
export const ArrowUpRight = adapt(P_ArrowUpRight)
export const ChevronDown = adapt(P_CaretDown)
export const ChevronRight = adapt(P_CaretRight)
export const ExternalLink = adapt(P_ArrowSquareOut)
export const Sparkles = adapt(P_Sparkle)
export const Share2 = adapt(P_ShareNetwork)
export const RotateCcw = adapt(P_ArrowCounterClockwise)
export const Upload = adapt(P_UploadSimple)
export const Lightbulb = adapt(P_Lightbulb)
export const Clock3 = adapt(P_Clock)
export const MoreHorizontal = adapt(P_DotsThree)

/* --- 账户 / 认证 / 分享 / Admin ------------------------------------------- */
export const Mail = adapt(P_Envelope)
export const Lock = adapt(P_Lock)
export const LockOpen = adapt(P_LockKeyOpen)
export const LockKeyhole = adapt(P_LockKey)
export const User = adapt(P_User)
export const UserPlus = adapt(P_UserPlus)
export const Gift = adapt(P_Gift)
export const Crown = adapt(P_Crown)
export const AlertCircle = adapt(P_WarningCircle)
export const Play = adapt(P_Play)
export const Pause = adapt(P_Pause)
export const SkipForward = adapt(P_SkipForward)
export const MessageSquare = adapt(P_ChatCircle)
export const ArrowBigUp = adapt(P_ArrowUp)
export const Eye = adapt(P_Eye)
export const Users = adapt(P_UsersThree)
export const SlidersHorizontal = adapt(P_SlidersHorizontal)
export const Ban = adapt(P_Prohibit)
export const ShieldCheck = adapt(P_ShieldCheck)
export const TrendingUp = adapt(P_TrendUp)
export const Download = adapt(P_DownloadSimple)
