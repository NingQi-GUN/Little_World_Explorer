// 来源卡片组件：故事下方「这些话是从哪儿听来的」
import type { SourceRef, CardLike, EscFn } from '../types';

export function sourceBlockHTML(sources: SourceRef[] | null | undefined, cardById: (id: string) => CardLike | null, esc: EscFn): string {
  if (!sources || !sources.length) return '';
  return '<div class="src-block"><span class="lab">这些话是从哪儿听来的（点开知识卡可看原文）：</span><div class="row">' +
    sources.map(function(s: SourceRef){
      var c: CardLike = cardById(s.id) || { id: s.id };
      var title = s.topic || c.topic || s.id;
      var org = s.source || c.source || '';
      return '<span class="src"><b>《' + esc(title) + '》</b><small>' + esc(org) + '</small></span>';
    }).join('') + '</div></div>';
}
