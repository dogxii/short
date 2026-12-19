<script lang="ts">
  import { page } from '$app/state'
</script>
<main class="room">
  <article class="letter">
    <h1>{page.status === 404 ? '页面未找到' : '页面暂时打不开'}</h1>
    <p>{page.status}</p>
    <a href="/">回到 short</a>
  </article>
</main>
