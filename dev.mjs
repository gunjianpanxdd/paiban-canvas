#!/usr/bin/env node
/**
 * 拍板本地开发一键启动：后端 (:8787) + 前端 (:8788)。
 * 用法：node dev.mjs    或    npm run dev（根目录）
 * Ctrl+C 同时关闭两个服务。
 *
 * 直接用 node 拉起 tsx / vite 的 CLI，而不是 npm run dev —— 避开 Windows
 * 上 npm.cmd 经 shell 转发时 Ctrl+C 杀不掉子进程的问题。
 */
import { spawn } from 'node:child_process'
import { existsSync, copyFileSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SERVER = path.join(ROOT, 'server')
const CLIENT = path.join(ROOT, 'client')
const NODE = process.execPath
const API_PORT = 8787
const WEB_PORT = 8788

const C = { reset: '\x1b[0m', green: '\x1b[32m', cyan: '\x1b[36m', yellow: '\x1b[33m', red: '\x1b[31m' }
const log = (tag, msg, color = '') => process.stdout.write(`${color}[${tag}]${C.reset} ${msg}\n`)
const die = (msg) => { log('启动失败', msg, C.red); process.exit(1) }

// 1) 依赖检查
for (const [name, dir] of [['后端', SERVER], ['前端', CLIENT]]) {
  if (!existsSync(path.join(dir, 'node_modules'))) {
    die(`${name}依赖未安装，请先执行：cd ${dir} && npm install`)
  }
}

// 2) 配置检查：缺 .env 时自动从 example 复制
const envFile = path.join(SERVER, '.env')
const envExample = path.join(SERVER, '.env.example')
if (!existsSync(envFile)) {
  if (existsSync(envExample)) {
    copyFileSync(envExample, envFile)
    log('配置', '已由 .env.example 生成 server/.env（管理员邮箱等按需修改）', C.yellow)
  } else {
    die('server/.env 缺失且找不到 .env.example')
  }
}

// 3) 端口检查
function portFree(port) {
  return new Promise(resolve => {
    const s = net.createServer()
    s.once('error', () => resolve(false))
    s.once('listening', () => s.close(() => resolve(true)))
    s.listen(port, '127.0.0.1')
  })
}

const [apiFree, webFree] = await Promise.all([portFree(API_PORT), portFree(WEB_PORT)])
if (!apiFree) die(`端口 ${API_PORT} 已被占用（后端），请先关闭占用它的程序`)
if (!webFree) die(`端口 ${WEB_PORT} 已被占用（前端），请先关闭占用它的程序`)

// 4) 启动子进程
const children = []
let closing = false

function start(tag, cwd, args, color) {
  const child = spawn(NODE, args, {
    cwd,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const pipe = (stream) => stream.on('data', buf => {
    const text = buf.toString().replace(/\s+$/, '')
    for (const line of text.split('\n')) {
      if (line.trim()) process.stdout.write(`${color}[${tag}]${C.reset} ${line}\n`)
    }
  })
  pipe(child.stdout)
  pipe(child.stderr)
  child.on('exit', (code, sig) => {
    if (closing) return
    log(tag, `进程退出（${sig || code}），正在关闭另一个服务…`, C.yellow)
    shutdown(code || 1)
  })
  child.on('error', err => log(tag, `启动出错：${err.message}`, C.red))
  children.push(child)
}

function shutdown(code = 0) {
  if (closing) return
  closing = true
  for (const c of children) {
    if (!c.killed) { try { c.kill() } catch { /* already gone */ } }
  }
  // 兜底：Windows 上个别子进程可能不响应 SIGTERM，给 600ms 后强杀。
  setTimeout(() => {
    for (const c of children) {
      if (!c.killed) { try { c.kill('SIGKILL') } catch { /* already gone */ } }
    }
    process.exit(code)
  }, 600).unref()
}

process.on('SIGINT', () => { log('系统', '收到 Ctrl+C，正在关闭…', C.yellow); shutdown(0) })
process.on('SIGTERM', () => shutdown(0))

start('后端', SERVER, [path.join(SERVER, 'node_modules/tsx/dist/cli.mjs'), 'watch', 'src/index.ts'], C.green)
start('前端', CLIENT, [path.join(CLIENT, 'node_modules/vite/bin/vite.js')], C.cyan)

log('就绪', `后端 http://localhost:${API_PORT}   前端 http://localhost:${WEB_PORT}`, C.green)
log('提示', '按 Ctrl+C 同时关闭两个服务；改动源码会自动热更新')
