/** Abzasning yashirin 16 px qatori mayda yozuv qatorlarini keragidan ortiq ochib yubormasligi uchun. */
export function repairSlideText(svg: string) {
  return svg.replace(/(<p data-pagus-p-idx="\d+" style=")(?=[^>]*>\s*<span)/g, '$1font-size:0;');
}
