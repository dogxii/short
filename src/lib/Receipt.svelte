<script lang="ts">
  import {tick} from 'svelte'
  import {copy, date, shareBase, type HistoryItem, type Notify} from './clipboard'
  import Icon from './Icon.svelte'

  let {receipt, until, saved, toggle, notify}: {
    receipt:HistoryItem|null
    until:number
    saved:boolean
    toggle:(item: HistoryItem)=>void
    notify:Notify
  } = $props()

  let ticket: HTMLDivElement
  let linkField: HTMLInputElement
  let copyButton: HTMLButtonElement
  let qr: HTMLDialogElement
  let qrUrl = $state<string|null>(null)
  let qrError = $state('')
  let link = $derived(receipt ? shareBase()+receipt.encoded : '')
  let bookmark = $derived(saved ? '从本机历史移除' : '保存到本机历史')

  $effect(() => {
    if (!link) {
      if (qr.open) qr.close()
      return
    }
    if (document.querySelector('dialog[open]')) return
    if (ticket.getBoundingClientRect().bottom > innerHeight-18) {
      ticket.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'center'})
    }
    copyButton.focus({preventScroll:true})
  })

  async function displayQr() {
    const source = link
    if(!source) return
    qrUrl = qrError = ''
    qr.showModal()
    await tick()
    try {
      const { generateQRCodeDataUrl } = await import('./qrcode')
      if (!qr.open || source!==link) return
      qrUrl = generateQRCodeDataUrl(source,{size:1024})
      if (!qrUrl) qrError = '链接过长，无法生成二维码。请直接复制链接。'
    } catch {
      if (source === link) qrError = '二维码生成失败，请直接复制链接。'
    }
  }
</script>

<div class="ticket" id="ticket" bind:this={ticket} hidden={!link}>
  <div class="output">
    <div class="details">
      <label for="link">分享链接</label>
      <span id="timeleft">{receipt?.isEncrypted ? '已加密　' : ''}{until ? date(until)+' 到期' : ''}</span>
    </div>
    <input id="link" type="url" bind:this={linkField} value={link} readonly autocomplete="off" spellcheck="false" aria-label="生成的链接"/>
  </div>
  <div class="receipt-actions">
    <button class="icon" type="button" id="bookmark" aria-label={bookmark} title={bookmark} aria-pressed={saved}
      onclick={() => receipt && toggle(receipt)}><Icon name="bookmark"/></button>
    <button class="icon" type="button" id="qr" aria-label="显示二维码" title="显示二维码" aria-haspopup="dialog"
      onclick={displayQr}><Icon name="qr"/></button>
    <a class="icon" id="open" href={link||'/'} title="在新标签页打开" target="_blank" rel="noopener noreferrer" aria-label="在新标签页打开链接"><Icon name="external"/></a>
    <button type="button" id="copy" class="copy" bind:this={copyButton}
      onclick={() => copy(link,linkField,notify)}><Icon name="copy"/><span>复制链接</span></button>
  </div>
</div>

<dialog id="qr-panel" bind:this={qr} aria-labelledby="qr-title" onclose={() => qrUrl=null}>
  <header>
    <h2 id="qr-title">二维码</h2>
    <button class="icon" aria-label="关闭" onclick={() => qr.close()}><Icon name="close"/></button>
  </header>
  {#if qrUrl}
    <img src={qrUrl} alt="生成链接的二维码" width="1024" height="1024"/>
  {:else}
    <p role="status">{qrError || '正在生成…'}</p>
  {/if}
</dialog>
