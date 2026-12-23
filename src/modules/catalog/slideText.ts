/**
 * Chizilgan slayd matnidagi ikki kamchilikni tuzatadi:
 * 1. abzasning yashirin 16 px qatori mayda yozuv qatorlarini keragidan ortiq ochib yuborishi;
 * 2. uslub almashgan joyda bo‘shliq yo‘qolishi (“Xulosa:soliq” → “Xulosa: soliq”).
 */
export function repairSlideText(svg: string) {
  return svg
    .replace(/<\/span> <span/g, ' </span><span')
    .replace(/([:.!?;,–—])<\/span><span/g, '$1 </span><span')
    .replace(/(<p data-pagus-p-idx="\d+" style=")(?=[^>]*>\s*<span)/g, '$1font-size:0;');
}
