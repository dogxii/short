<script lang="ts">
  import { onMount, tick } from 'svelte'
  import { decodeAsync, isEncrypted } from './spack'
  import { copy, date, expiry, watchExpiry, type Notify } from './clipboard'
  import Icon from './Icon.svelte'
  import Message from './Message.svelte'

  let { code, notify, editCopy }: {
    code: string
    notify: Notify
    editCopy: (text:string) => void
  } = $props()
  let until = $derived(expiry(code))
  let protectedText = $derived(isEncrypted(code))
  let body = $state('')
  let phrase = $state('')
  let problem = $state('')
  let wrong = $state('')
  let working = $state(false)
  let plain = $state(false)
  let closed = false
  let field: HTMLInputElement

  function expired() {
    closed = true
    problem = '这条链接已到期，本页已停止显示正文。'
    working = false
    body = phrase = wrong = ''
  }

  async function read(event?:SubmitEvent) {
    event?.preventDefault()
    if (working || closed) return
    if (!code) {problem='链接不完整，请检查是否复制了完整地址。';return}
    wrong = ''
    working = true
    try {
      const text = await decodeAsync(code,{password:phrase || undefined})
      if (closed) return
      if (until && Date.now() >= until) {expired();return}
      if (!text) {problem='链接不完整，请检查是否复制了完整地址。';return}
      body = text
      phrase = ''
    } catch {
      if (closed) return
      if (until && Date.now() >= until) {expired();return}
      if (protectedText) {
        wrong = window.crypto?.subtle ? '密码不正确或链接不完整，请重试。' : '当前环境不支持解密，请使用 HTTPS 或本机地址。'
        field.select()
      } else problem = '链接不完整或无法识别，请检查地址。'
    } finally { working = false }
  }

  async function copyBody() {
    const current = body
    await copy(current, async () => {
      if (closed || !current || current !== body) return null
      plain = true
      await tick()
      return closed ? null : document.getElementById('message')
    }, notify)
  }
  onMount(() => {
    const stop = until ? watchExpiry(until, expired) : undefined
    if (!protectedText) void read()
    return () => { closed = true; stop?.() }
  })
</script>
<section id="reader">
  <article class="letter">
    <header>
      <small id="read-info">{problem ? '无法阅读' : working ? '打开中…' : until ? date(until)+' 到期' : protectedText ? '加密文字' : '收到的文字'}</small>
      <button type="button" id="plain" hidden={!body} aria-pressed={plain} onclick={() => plain = !plain}>
        <Icon name="text"/><span>{plain ? '查看排版' : '查看原文'}</span>
      </button>
    </header>
    <Message text={body} {plain} {notify} id="message" label="收到的文字" />
    <form id="unlock-form" hidden={!protectedText || !!body || !!problem} onsubmit={read}>
      <h2>输入密码</h2>
      <div class="entry">
        <input id="phrase" aria-label="密码" bind:this={field} bind:value={phrase} autocomplete="off" type="password" required />
        <button class="black" type="submit" disabled={working}>{working ? '打开中…' : '打开'}</button>
      </div>
      <p class="error" id="unlock-error" role="alert">{wrong}</p>
    </form>
    <div id="invalid" role="alert" hidden={!problem}>{problem}</div>
    <footer>
      <a href="/"><Icon name="pen"/>新写一条</a>
      {#if body && !protectedText && !until}
        <button type="button" id="edit-copy" onclick={() => editCopy(body)}>编辑副本</button>
      {/if}
      <button type="button" class="copy" id="copy-text" hidden={!body}
        onclick={copyBody}><Icon name="copy"/><span>复制正文</span></button>
    </footer>
  </article>
</section>
