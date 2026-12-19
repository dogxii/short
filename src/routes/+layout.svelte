<script lang="ts">
  import '../app.css'
  let { children } = $props()
</script>

<svelte:head>
  <title>short · 把文字装进链接</title>
</svelte:head>

{@render children()}
