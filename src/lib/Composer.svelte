<script lang="ts">
  import {onDestroy, tick, untrack} from 'svelte'
  import {encode, encodeAsync} from './spack'
  import {duration, expiry, LIMIT, shareBase, watchExpiry, type HistoryItem, type Notify} from './clipboard'
  import Icon from './Icon.svelte'
  import Message from './Message.svelte'
  import Receipt from './Receipt.svelte'
  import Settings from './Settings.svelte'

  let {initial, records, toggle, notify, cancelUndo}:{
    initial:string
    records:HistoryItem[]
    toggle:(item:HistoryItem)=>void
    notify:Notify
    cancelUndo:()=>void
  }=$props()

  const sample = '# 周末散步计划\n\n出门时带上相机，给这卷胶片拍完最后 **三张**。\n\n- 六点半去江边等日落\n- 拐进巷口的旧书店\n- 回家路上买一束洋桔梗\n\n> 路上看到的东西，都算今天的收获。'
  const format = (n:number) => n.toLocaleString('zh-CN')
  const base = shareBase()
  let editor:HTMLTextAreaElement
  let settings:Settings
  let text=$state(untrack(() => initial))
  let pass=$state('')
  let ttl=$state(0)
  let preview=$state(false)
  let pending=$state(false)
  let failure=$state('')
  let receipt=$state.raw<HistoryItem|null>(null)
  let finalLength=$state(0)
  let revision=0

  let chars=$derived(Array.from(text).length)
  let bytes=$derived(new TextEncoder().encode(text).length)
  let estimate=$derived.by(() => {
    if (!text.trim()) return {size:0}
    if (chars>200000) return {size:0,error:'内容超出 20 万个字符，请缩短正文。'}
    try {
      return {size:base.length+encode(text,{ttlSeconds:ttl||undefined}).length}
    } catch {
      return {size:0,error:'暂时无法计算链接长度，请检查正文。'}
    }
  })
  let size=$derived(finalLength || estimate.size)
  let approximate=$derived(!!pass && !!size && !finalLength && size<=LIMIT)
  let notice=$derived(failure || estimate.error || (size>LIMIT ? '链接超出 '+format(size-LIMIT)+' 个字符，请缩短正文。':''))
  let unavailable=$derived(!size || size>LIMIT || pending)
  let until=$derived(receipt ? expiry(receipt.encoded) : 0)
  let saved=$derived(!!receipt && records.some(x=>x.encoded===receipt?.encoded))

  $effect(() => {
    if (!until) return
    return watchExpiry(until, () => {
      receipt=null
      finalLength=0
      failure='这条链接已到期。可以重新生成。'
    })
  })

  function reset() {
    revision++
    receipt=null
    finalLength=0
    failure=''
    pending=false
    cancelUndo()
  }
  onDestroy(() => { revision++ })

  function apply(password:string, seconds:number) {
    if (password===pass && ttl===seconds) return
    reset()
    pass=password
    ttl=seconds
  }
  async function write() {
    preview=false
    await tick()
    editor.focus()
  }
  async function replace(value:string, start=0, end=start) {
    reset()
    text=value
    await write()
    editor.scrollTop=0
    editor.setSelectionRange(start,end)
  }
  function clear() {
    const old = {text,pass,ttl,start:editor.selectionStart,end:editor.selectionEnd}
    pass=''
    ttl=0
    void replace('')
    const at=revision
    notify('已清空草稿', () => {
      if (revision!==at || text) return
      pass=old.pass
      ttl=old.ttl
      void replace(old.text,old.start,old.end)
    })
  }
  async function paste() {
    const at=revision
    try {
      const content=await navigator.clipboard.readText()
      if (revision!==at || text) return
      if (!content) {notify('剪贴板里没有文字');return}
      await replace(content,content.length)
    } catch {
      if (revision!==at) return
      void write()
      notify('请在编辑区长按粘贴，或按 ⌘ / Ctrl + V')
    }
  }

  async function generate() {
    if (unavailable) return
    const at=++revision
    pending=true
    failure=''
    receipt=null
    try {
      const encoded=await encodeAsync(text,{password:pass||undefined,ttlSeconds:ttl||undefined})
      if (at!==revision) return
      finalLength=base.length+encoded.length
      if (finalLength>LIMIT) return
      receipt={
        id:Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('-'),
        content:pass?'已加密的文字':ttl?'限时文字':Array.from(text.trim()).slice(0,48).join(''),
        timestamp:Date.now(),encoded,hasTtl:ttl>0,isEncrypted:!!pass
      }
    } catch {
      if (at!==revision) return
      failure=pass?'加密失败，请在支持 Web Crypto 的安全环境重试。':'未能生成链接，请检查正文并重试。'
    } finally {
      if (at===revision) pending=false
    }
  }
  function shortcut(event:KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key==='Enter' && !event.isComposing &&
        !event.repeat && !document.querySelector('dialog[open]')) {
      event.preventDefault()
      void generate()
    }
  }
</script>

<svelte:window onkeydown={shortcut}/>
<section id="composer">
  <div class="unit">
    <div class="paper">
      <div class="paper-controls">
        <div class="modes" role="group" aria-label="书写模式">
          <button type="button" id="write" aria-pressed={!preview} onclick={write}><Icon name="pen"/>编辑</button>
          <button type="button" id="peek" aria-pressed={preview} onclick={() => preview=true}><Icon name="eye"/>预览</button>
        </div>
        <div class="quick">
          <button type="button" id="paste" title="从剪贴板粘贴" hidden={!!text} onclick={paste}><Icon name="paste"/>粘贴</button>
          <button type="button" id="clear" title="清空草稿" hidden={!text} onclick={clear}><Icon name="remove"/>清空</button>
        </div>
      </div>
      <div class="content">
        <textarea bind:this={editor} bind:value={text} id="draft" hidden={preview} oninput={reset}
          spellcheck="false" autocorrect="off" autocomplete="off" aria-label="分享的文字"
          placeholder="写下或粘贴文字，把它装进链接里。" wrap="soft"></textarea>
        {#if preview}<Message {text} {notify} id="preview" label="Markdown 预览" />{/if}
      </div>
      <div class="count">
        <button type="button" id="template" hidden={!!text} onclick={() => replace(sample)}><Icon name="example"/><span>试试示例</span></button>
        <span id="kind" hidden={!text}><Icon name="markdown"/> Markdown</span>
        <span id="count">{format(chars)} 字符 · {format(bytes)} 字节</span>
      </div>
    </div>
    <div class="deck">
      <div class="mouth" aria-hidden="true"></div>
      <div class="keys">
        <div class="setup">
          <button type="button" id="lock" aria-label="密码加密" aria-pressed={!!pass} aria-haspopup="dialog"
            onclick={() => settings.open('lock')}><Icon name="lock"/><span>{pass ? '已加密' : '加密'}</span></button>
          <button type="button" id="timer" aria-pressed={!!ttl} aria-haspopup="dialog"
            onclick={() => settings.open('timer')}><Icon name="clock"/><span>{duration(ttl)}</span><Icon name="down"/></button>
        </div>
        <div class="right">
          <div class="display" class:bad={size>LIMIT} id="meter" role="meter" aria-label="链接长度" aria-valuemin="0" aria-valuemax={LIMIT}
             aria-valuenow={Math.min(size,LIMIT)} aria-valuetext={approximate ? '加密前 '+size+' 个字符' : size+' / '+LIMIT+' 个字符'} title="链接长度上限 8,000 个字符">
            <div id="ticks" aria-hidden="true" style:--level={(size ? Math.min(100,Math.max(5,100*size/LIMIT)):0)+'%'}></div>
            <span class="lcd" aria-hidden="true"><b id="size" class:long={size>=10000 || approximate}>{approximate ? '~'+size : size>99999 ? '>99k' : String(size).padStart(4,'0')}</b><span> / 8000</span></span>
          </div>
          <button type="button" id="print" class="black" aria-describedby="notice" title="生成链接 ⌘ / Ctrl + Enter"
            disabled={unavailable} onclick={generate}><Icon name="chain"/><span>{pending ? '生成中…' : '生成链接'}</span></button>
        </div>
      </div>
    </div>
    <div class="outlet" aria-hidden="true"></div>
  </div>
  <div class="tray">
    <p id="notice" role="status">{notice}</p>
    <Receipt {receipt} {until} {saved} {toggle} {notify}/>
  </div>
</section>
<Settings bind:this={settings} {ttl} {pass} {apply} />
