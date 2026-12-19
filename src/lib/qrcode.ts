import { create } from 'qrcode'

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H'
type ViewOptions = { size?:number; margin?:number; darkColor?:string; lightColor?:string }
type Options = ViewOptions & { ecLevel?:ErrorCorrectionLevel }

/** The QR generator runs in the browser, without sending the URL to a service. */
export function generateQRCode(data:string, ecLevel:ErrorCorrectionLevel='M'): boolean[][]|null {
  if (!data) return null
  try {
    const { modules }=create(data,{errorCorrectionLevel:ecLevel})
    return Array.from({ length: modules.size },(_,row)=>
      Array.from({ length: modules.size },(_,col)=>Boolean(modules.get(row,col))))
  } catch (error) {
    if (error instanceof Error && error.message.includes('too big')) return null
    throw error
  }
}

function color(c:string, fallback:string) {
  return /^(?:#[\da-f]{3,8}|[a-z]+)$/i.test(c) ? c : fallback
}
export function qrToSvg(matrix:boolean[][],options:ViewOptions={}):string {
  const { size=256,margin=4,darkColor='#000',lightColor='#fff' }=options
  const n=matrix.length, side=n+2*margin
  const paths:string[]=[]
  for (let row=0;row<n;row++) {
    for (let col=0;col<n;) {
      if (!matrix[row][col]) { col++; continue }
      const start=col
      while(col<n && matrix[row][col]) col++
      paths.push(`M${start+margin} ${row+margin}h${col-start}v1H${start+margin}Z`)
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${color(lightColor,'white')}"/><path fill="${color(darkColor,'black')}" d="${paths.join('')}"/></svg>`
}
export function qrToDataUrl(matrix:boolean[][],options:ViewOptions={}) {
  return 'data:image/svg+xml;base64,'+btoa(qrToSvg(matrix,options))
}
export function generateQRCodeSvg(data:string,options:Options={}) {
  const m=generateQRCode(data,options.ecLevel)
  return m ? qrToSvg(m,options) : null
}
export function generateQRCodeDataUrl(data:string,options:Options={}) {
  const m=generateQRCode(data,options.ecLevel)
  return m ? qrToDataUrl(m,options) : null
}
export default {generateQRCode,qrToSvg,qrToDataUrl,generateQRCodeSvg,generateQRCodeDataUrl}
