<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { afterNavigate, goto } from '$app/navigation'
  import { codeFrom, date, expiry, HISTORY_KEY, historyItems, recordTitle, saveHistory,
    shareBase, THEME_KEY, watchExpiry, type HistoryItem, type Notify } from '$lib/clipboard'
  import Composer from '$lib/Composer.svelte'
  import Reader from '$lib/Reader.svelte'
  import Icon from '$lib/Icon.svelte'

  let code = $state(codeFrom(new URL(location.href)))
  let draftCopy = $state('')
  let historyDialog: HTMLDialogElement
  let confirmId = $state<string|null>(null)
  let records = $state.raw<HistoryItem[]>([])
  let historyError = $state('')
  let now = $state(Date.now())
  let dialogOpen = $state(false)
  let dark = $state(document.documentElement.dataset.theme === 'dark')
  let message = $state('')
  let undo = $state<(()=>void)|undefined>()
  let timer: ReturnType<typeof setTimeout>

  function dismiss() {
    clearTimeout(timer)
    message = ''
    undo = undefined
  }
  const notify: Notify = (text, action) => {
    dismiss()
    message = text
    undo = action
    timer = setTimeout(dismiss, action ? 8000 : 2800)
  }

  function route() {
    const next = codeFrom(new URL(location.href))
    if (next !== code) {
      dismiss()
      if (historyDialog?.open) historyDialog.close()
      code = next
      if (next !== null) draftCopy = ''
    }
  }
  afterNavigate(route)
  onDestroy(dismiss)

  async function editCopy(text: string) {
    draftCopy = text
    await goto('/')
  }

  function switchTheme() {
    dark = !dark
    const theme = dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem(THEME_KEY, theme) }
    catch { notify('未能保存外观设置，仅本次生效') }
  }

  function load() {
    try {
      records = historyItems()
      historyError = ''
    } catch {
      records = []
      historyError = '无法读取本机历史，请检查存储权限或记录格式。'
    }
    now = Date.now()
    confirmId = null
  }
  load()
  function synchronize(event: StorageEvent) {
    if (event.key === HISTORY_KEY || event.key === null) load()
    if (event.key === THEME_KEY && (event.newValue === 'dark' || event.newValue === 'light')) {
      dark = event.newValue === 'dark'
      document.documentElement.dataset.theme = event.newValue
    }
  }
  $effect(() => {
    if (!dialogOpen) return
    const due = Math.min(...records.map(item => expiry(item.encoded)).filter(at => at > now))
    if (Number.isFinite(due)) return watchExpiry(due, () => now = Date.now())
  })

  function toggle(item: HistoryItem) {
    try {
      let added = false
      const current = historyItems()
      if (current.length >= 50 && !current.some(x => x.encoded === item.encoded)) {
        notify('最多保存 50 条，请先移除旧记录')
        return
      }
      records = saveHistory(list => {
        added = !list.some(x => x.encoded === item.encoded)
        return added ? [item, ...list] : list.filter(x => x.encoded !== item.encoded)
      })
      notify(added ? '已保存到本机历史' : '已从本机历史移除')
    } catch { notify('无法写入本机历史，请直接复制链接') }
  }
  async function remove(item?: HistoryItem) {
    const id = item ? 'item/' + item.id : 'all'
    if (confirmId !== id) { confirmId = id; return }
    try {
      const visible = new Set(records.map(entry => entry.id))
      records = saveHistory(list => list.filter(x => item ? x.id !== item.id : !visible.has(x.id)))
      confirmId = null
      await tick()
      historyDialog.querySelector<HTMLElement>('.record a, .history-close')?.focus()
    } catch { historyError = '无法更新本机历史，请检查浏览器的存储权限。' }
  }
</script>

<svelte:head>
  <title>{code === null ? 'short · 把文字装进链接' : 'short · 阅读分享'}</title>
  {#if code !== null}<meta name="robots" content="noindex,nofollow" />{/if}
</svelte:head>
<svelte:window onhashchange={route} onpopstate={route} onstorage={synchronize} onpageshow={() => { route(); load() }}/>
<header class="header">
  <a href="/" class="logo" aria-label="short 新写一条"><img src="/favicon.svg" width="29" height="29" alt="" />short</a>
  <nav aria-label="全局操作">
    <button id="records" class="icon" aria-label="本机历史" title="本机历史" aria-haspopup="dialog"
      onclick={() => {load(); dialogOpen = true; historyDialog.showModal()}}><Icon name="history"/></button>
    <button id="theme" class="icon" aria-label="切换外观" title={dark ? '浅色' : '深色'} onclick={switchTheme}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
    <a class="icon" aria-label="在 GitHub 查看源项目" title="GitHub" href="https://github.com/dogxii/short" rel="noopener noreferrer" target="_blank"><Icon name="github" /></a>
  </nav>
</header>

<main class="room" id="workbench">
  <h1 class="sr">{code === null ? '把文字装进链接' : '阅读分享'}</h1>
  {#if code === null}
    <Composer {records} {toggle} {notify} initial={draftCopy} cancelUndo={() => {if (undo) dismiss()}} />
  {:else}
    {#key code}<Reader {code} {notify} {editCopy}/>{/key}
  {/if}
</main>

<dialog id="history-panel" bind:this={historyDialog} aria-labelledby="history-title" onclose={() => {dialogOpen=false;confirmId=null}}>
  <header>
    <h2 id="history-title">本机历史</h2>
    <button class="icon history-close" aria-label="关闭" onclick={() => historyDialog.close()}><Icon name="close"/></button>
  </header>
  <div id="saved">
    {#if historyError}
      <p role="alert">{historyError}</p>
    {:else if !records.length}
      <p>还没有记录。生成链接后，点书签即可保存在这台设备上。</p>
    {:else}
      {#each records as item, i}
        {@const until = expiry(item.encoded)}
        {@const removing = confirmId === 'item/' + item.id}
        <div class="record">
          <a href={shareBase()+item.encoded} target="_blank" rel="noopener noreferrer">
            <strong>{recordTitle(item,now)}</strong>
            <small>{date(item.timestamp)}{until ? '　·　'+date(until)+' 到期' : ''}</small>
          </a>
          <button class="icon" aria-label={removing ? '确认移除' : '移除第 '+(i+1)+' 条记录'} onclick={() => remove(item)}>
            {#if removing}确认{:else}<Icon name="remove"/>{/if}
          </button>
        </div>
      {/each}
      <button class="remove-all" onclick={() => remove()}>{confirmId === 'all' ? '确认清空本页记录' : '清空记录'}</button>
    {/if}
  </div>
</dialog>
<div id="toast" role="status" hidden={!message}><span>{message}</span><button id="restore" hidden={!undo} onclick={() => {const fn=undo; dismiss(); fn?.()}}>恢复</button></div>
