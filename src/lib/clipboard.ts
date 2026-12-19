import { getTtlInfo, isEncrypted } from './spack'

export const LIMIT = 8000
export const HISTORY_KEY = 'short_history'
export const THEME_KEY = 'short_theme'
export const shareBase = () => new URL('/', location.origin).href + '#t='
export const codeFrom = (url: URL) =>
  url.hash.startsWith('#t=') ? url.hash.slice(3) : url.searchParams.get('t')
export const expiry = (code:string) => (getTtlInfo(code)?.expiresAt ?? 0)*1000
export const date = (at:number) => new Intl.DateTimeFormat('zh-CN',{
  month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false
}).format(at)

export type Notify = (message:string, restore?:()=>void)=>void

export function duration(s:number) {
  if (!s) return '不限时'
  if (!(s%86400)) return s/86400+' 天'
  if (!(s%3600)) return s/3600+' 小时'
  return Math.ceil(s/60)+' 分钟'
}

// Keep reading the previous array and its extra fields. Never overwrite an unknown format.
export interface HistoryItem {
  id: string
  content: string
  encoded: string
  timestamp: number
  hasTtl: boolean
  isEncrypted: boolean
}

export function historyItems():HistoryItem[] {
  const list:unknown=JSON.parse(localStorage.getItem(HISTORY_KEY)??'[]')
  if (!Array.isArray(list) || list.some(item=>!item || typeof item.id!=='string' ||
      typeof item.content!=='string'||typeof item.encoded!=='string'||
      item.encoded.length>LIMIT || !Number.isFinite(item.timestamp) || !Number.isFinite(new Date(item.timestamp).getTime()) ||
      typeof item.hasTtl!=='boolean'||typeof item.isEncrypted!=='boolean')) {
    throw new TypeError('无法识别历史记录格式')
  }
  return list
}

export function recordTitle(item:HistoryItem,now:number) {
  const until=expiry(item.encoded)
  if (until && now>=until) return '已到期'
  if (item.isEncrypted||isEncrypted(item.encoded)) return '已加密的文字'
  if (item.hasTtl||until) return '限时文字'
  return item.content || '文字链接'
}

export function saveHistory(change:(items:HistoryItem[])=>HistoryItem[]) {
  const list=change(historyItems())
  localStorage.setItem(HISTORY_KEY,JSON.stringify(list))
  return list
}

export function watchExpiry(at:number, expired:()=>void) {
  let timer:ReturnType<typeof setTimeout> | undefined
  let active=true
  function stop() {
    clearTimeout(timer)
    active=false
    document.removeEventListener('visibilitychange',check)
    window.removeEventListener('pageshow',check)
  }
  function check() {
    if (!active) return
    clearTimeout(timer)
    const ms=at-Date.now()
    if(ms>0) timer=setTimeout(check,Math.min(ms+15,2_147_483_000))
    else {stop(); expired()}
  }
  document.addEventListener('visibilitychange',check)
  window.addEventListener('pageshow',check)
  check()
  return stop
}

export function selectText(node:HTMLElement) {
  if (node instanceof HTMLInputElement) { node.focus();node.select();return }
  const range=document.createRange()
  range.selectNodeContents(node)
  const selection=getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

export async function copy(text:string,target:HTMLElement|(()=>Promise<HTMLElement|null>),notify:Notify) {
  try {
    await navigator.clipboard.writeText(text)
    notify('已复制')
  } catch {
    const node=typeof target==='function' ? await target() : target
    if(!node?.isConnected)return
    selectText(node)
    notify('已选中，请手动复制')
  }
}
