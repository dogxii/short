import { Marked, Renderer } from 'marked'
import purify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import bash from 'highlight.js/lib/languages/bash'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
import python from 'highlight.js/lib/languages/python'
import json from 'highlight.js/lib/languages/json'
import { copy,type Notify } from './clipboard'

for (const [name,fn] of Object.entries({javascript,typescript,bash,css,xml,python,json})) hljs.registerLanguage(name,fn)
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const renderer=new Renderer()
renderer.html=({text})=>escape(text)
renderer.image=({text})=>'〔'+escape(text||'图片')+'〕'
const md=new Marked({gfm:true,breaks:true,renderer})

export function render(text:string,notify:Notify) {
  const html=md.parse(text,{async:false})
  const fragment=purify.sanitize(html,{
    ALLOWED_TAGS:['p','br','h1','h2','h3','h4','h5','h6','code','pre','em','del','strong','a','hr','ul','ol','li','table','thead','tr','th','td','tbody','blockquote'],
    ALLOWED_ATTR:['href','title','start','class'],ALLOW_DATA_ATTR:false,
    ALLOWED_URI_REGEXP:/^https?:\/\//i,RETURN_DOM_FRAGMENT:true
  })
  if(!fragment) throw new Error('无法加载 Markdown')
  for (const link of fragment.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    link.target='_blank';link.rel='noopener noreferrer'
  }
  for (const code of fragment.querySelectorAll<HTMLElement>('pre code')) {
    const lang=code.className.replace(/^language-/,'')
    const src=code.textContent||''
    if (lang&&hljs.getLanguage(lang)&&src.length<22000) hljs.highlightElement(code)
    const button=document.createElement('button')
    button.className='copy-code'
    button.type='button'
    button.textContent='复制'
    button.setAttribute('aria-label','复制代码')
    button.onclick=()=>void copy(src,code,notify)
    code.parentElement?.prepend(button)
  }
  return fragment
}
