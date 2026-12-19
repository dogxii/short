<script lang="ts">
  import type {Notify} from './clipboard'
  let {text,plain=false,notify,id,label}: {
    text:string, plain?:boolean, notify:Notify, id:string, label:string
  }=$props()
  let target:HTMLDivElement
  let source=$state(false)
  // A constrained preview is a keyboard scroll target only when it overflows.
  function updateTabStop() {
    if (target && target.scrollHeight > target.clientHeight + 1) target.tabIndex = 0
    else target?.removeAttribute('tabindex')
  }
  $effect(() => {
    const observer = new ResizeObserver(updateTabStop)
    observer.observe(target)
    return () => observer.disconnect()
  })
  $effect(()=>{
    let disposed=false
    const content=text
    const node=target
    node.replaceChildren()
    const asPlain=plain||content.length>100000
    source=asPlain
    if (asPlain||!content.trim()){
      node.textContent=content|| (id==='preview'?'还没有内容。':'')
      updateTabStop()
      return
    }
    import('./markdown').then(({render})=>{
      if(disposed)return
      node.replaceChildren(render(content,notify))
      updateTabStop()
    }).catch(()=>{
      if(disposed)return
      source=true; node.textContent=content
      updateTabStop()
      notify('排版暂不可用，已显示原文')
    })
    return ()=>{disposed=true}
  })
</script>
<div bind:this={target} class="formatted" class:plain={source} {id} aria-label={label} role="region"></div>
