<script lang="ts">
  import { tick } from 'svelte'
  import { duration } from './clipboard'
  import Icon from './Icon.svelte'

  let {pass, ttl, apply}: {
    pass:string, ttl:number, apply:(password:string,seconds:number)=>void
  } = $props()
  const presets = [0,600,3600,86400,604800]
  let panel: HTMLDialogElement
  let passwordField = $state<HTMLInputElement>()
  let kind = $state<'lock'|'timer'>('lock')
  let password = $state('')
  let confirm = $state('')
  let error = $state('')
  let reveal = $state(false)
  let durationChoice = $state<number|'custom'>(0)
  let amount = $state<number|undefined>(3)
  let units = $state(60)

  function reset() {
    password = confirm = error = ''
    reveal = false
  }
  export async function open(type:'lock'|'timer') {
    reset()
    kind = type
    durationChoice = presets.includes(ttl) ? ttl : 'custom'
    units = ttl && ttl%86400===0 ? 86400 : ttl && ttl%3600===0 ? 3600 : 60
    amount = durationChoice === 'custom' ? ttl/units : 3
    await tick()
    panel.showModal()
    if (kind === 'lock') passwordField?.focus()
    else panel.querySelector<HTMLInputElement>('input:checked')?.focus()
  }

  function savePassword(event: SubmitEvent) {
    event.preventDefault()
    if (Array.from(password).length < 4) {error='密码至少需要 4 个字符。'; return}
    if (password !== confirm) {error='两次输入的密码不一致。'; return}
    apply(password,ttl)
    panel.close()
  }

  function saveTime(event: SubmitEvent) {
    event.preventDefault()
    if (durationChoice === 'custom' && (!amount || !Number.isInteger(amount) || amount<1 || amount>365)) return
    apply(pass,durationChoice==='custom' ? (amount ?? 0)*units : durationChoice)
    panel.close()
  }
</script>

<dialog id="panel" bind:this={panel} onclose={reset} aria-labelledby="panel-title">
  <header>
    <h2 id="panel-title">{kind === 'timer' ? '有效期' : pass ? '更改密码' : '密码加密'}</h2>
    <button type="button" id="close" class="icon" aria-label="关闭" onclick={() => panel.close()}><Icon name="close"/></button>
  </header>
  {#if kind === 'lock'}
    <form id="protect" autocomplete="off" onsubmit={savePassword}>
      <label for="password">打开链接所需的密码</label>
      <div class="field">
        <input bind:this={passwordField} id="password" type={reveal?'text':'password'} bind:value={password}
          aria-describedby="pass-error" placeholder="至少 4 个字符" autocomplete="new-password" required />
        <button class="icon" aria-label="显示密码" aria-pressed={reveal} id="reveal" type="button"
          onclick={() => reveal = !reveal}><Icon name="eye"/></button>
      </div>
      <label for="confirm">再次输入</label>
      <input type={reveal?'text':'password'} id="confirm" bind:value={confirm} autocomplete="new-password" required />
      <p class="error" id="pass-error" role="alert">{error}</p>
      <div class="foot">
        <button id="remove-lock" type="button" onclick={() => {if(pass) apply('',ttl);panel.close()}}>
          {pass ? '取消加密' : '取消'}
        </button>
        <button class="black" type="submit">完成</button>
      </div>
    </form>
  {:else}
    <form id="limit" onsubmit={saveTime}>
      <fieldset>
        <legend class="sr">链接有效期</legend>
        {#each presets as seconds}
          <label><input type="radio" name="life" value={seconds} bind:group={durationChoice} />{duration(seconds)}</label>
        {/each}
        <label><input type="radio" name="life" value="custom" bind:group={durationChoice} />自定</label>
      </fieldset>
      {#if durationChoice === 'custom'}
        <div id="custom" class="entry">
          <input id="amount" type="number" step="1" min="1" max="365" required bind:value={amount} aria-label="时长" inputmode="numeric"/>
          <select id="units" aria-label="时间单位" bind:value={units}>
            <option value={60}>分钟</option><option value={3600}>小时</option><option value={86400}>天</option>
          </select>
        </div>
      {/if}
      <p>从生成时算起，到期后本页将停止显示正文。链接本身仍包含数据。</p>
      <div class="foot">
        <button id="cancel-time" type="button" onclick={() => panel.close()}>取消</button>
        <button class="black" type="submit">完成</button>
      </div>
    </form>
  {/if}
</dialog>
