# short

在浏览器里把一段文字装进链接。支持 Markdown 预览、纯文本、密码、有效期和二维码。

[打开 short](https://s.dogxi.me/) · [反馈问题](https://github.com/dogxii/short/issues)

## 发送与阅读

1. 输入文字或点「试试示例」，用「预览」查看排版。
2. 如果需要，在生成前设置密码和有效期。密码至少 4 个字符。
3. 点「生成链接」，或按 ⌘ / Ctrl + Enter。可以复制地址、新开页面、展示二维码，或点书签存入本机历史。
4. 阅读页可以切换排版与原文。复制正文会复制原始内容。普通、未限时的文字还可直接编辑副本。

地址长度上限为 8,000 个字符，包含站点地址。开启密码时，生成前按加密前的长度估计，生成后显示实际长度。超出二维码容量时，请直接复制链接。

## 数据与兼容性

- 正文由浏览器编码进 `#t=` 后面的地址片段。旧版 `?t=` 地址仍可阅读。旧版参数会随打开页面的请求发送，新生成的地址不再使用这种形式。
- 未设密码时，得到完整链接的人就能读到正文。设置有效期后，阅读页会在到期时停止展示，已经发出的链接和收件人已复制的内容仍然存在。
- 只有点书签才会在本机保存记录。继续读取 `short_history`，未知格式会提示错误并保留原值。新增的加密或限时记录不保存明文摘要。清空本机记录不会让已分享的链接失效。
- 文字、Markdown 和二维码均在浏览器处理。页面不自动加载正文里的远程图片，链接由读者主动打开。
- 仍用 `src/lib/spack.ts` 中的序列化和读取逻辑。排版按需载入 Marked、DOMPurify 与 highlight.js。二维码按需载入 qrcode。

## 开发

```sh
git clone https://github.com/dogxii/short.git
cd short
bun install
bun run dev
```

```sh
bun run check
bun run build
bun run preview
```

使用 Svelte 5、SvelteKit、TypeScript 和 Vite。保持 Vercel 适配器，预期部署在域名根路径。密码和系统剪贴板功能需要浏览器提供相应能力。

[MIT 许可](LICENSE) · [Dogxi](https://dogxi.me/)
