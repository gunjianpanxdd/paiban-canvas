import React from 'react'
import { AuthProvider } from './auth'
import { AskHost, ToastHost } from './components/ui'
import { FeedbackBubble } from './components/FeedbackBubble'
import { usePath } from './router'
import { BoardPage } from './pages/Board'
import { AuthPage } from './pages/Auth'
import { SharePage } from './pages/Share'
import { InvitePage } from './pages/Invite'
import { AccountPage } from './pages/Account'
import { AdminPage } from './pages/Admin'
import { WorkspacePage } from './pages/Workspace'

export default function App() {
  const path = usePath()
  let page: React.ReactNode
  if (path.startsWith('/auth')) page = <AuthPage />
  else if (path.startsWith('/s/')) page = <SharePage token={path.slice(3)} />
  else if (path.startsWith('/i/')) page = <InvitePage code={path.slice(3)} />
  else if (path === '/calendar') page = <WorkspacePage view="calendar" />
  else if (path === '/board') page = <WorkspacePage view="board" />
  else if (path === '/media') page = <WorkspacePage view="media" />
  else if (path === '/insights') page = <WorkspacePage view="insights" />
  else if (path === '/account') page = <AccountPage />
  else if (path === '/admin') page = <AdminPage />
  else page = <BoardPage />

  return <ToastHost><AskHost><AuthProvider><FeedbackBubble>{page}</FeedbackBubble></AuthProvider></AskHost></ToastHost>
}
