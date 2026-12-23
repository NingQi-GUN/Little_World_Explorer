// Agent 五步的展示组件：把 /api/explore 的 steps 渲染成 ①–⑤ 主步骤 + 缩进子行
import type { EscFn } from '../types';

export function agentStepLine(s: string, esc: EscFn): string {
  var raw = String(s).replace(/\s+/g, ' ').trim();
  var ISMAIN = /^[①②③④⑤]/.test(raw);
  var mark = ISMAIN ? raw.charAt(0) : '';
  var x = ISMAIN ? raw.slice(1).trim() : raw;
  x = x.replace(/\[([^\]]*)\]/g, function(m: string, inner: string){ return inner.replace(/['"\s]/g, '').replace(/,/g, '、'); });
  x = x.replace('cat 最高置信度', '小猫最高置信度');
  x = x.replace(/^拍照：[^ ]*(?:\s|$)/, '拍照：收到你刚才拍的照片 ');
  if (x.indexOf('工具：') === 0) {
    var nm = x.slice(3).split(' ')[0];
    var zh = nm === 'make_report' ? '写下了一份探索报告（reports/explore-…md）' : (nm === 'add_to_dex' ? '点亮了图鉴里的小猫' : (nm === 'search_kb' ? '又查了一次知识库' : '执行了工具'));
    x = '工具：模型自己决定调用 ' + nm + ' → ' + zh;
  }
  return '<div class="agent-line ' + (ISMAIN ? 'main' : 'sub') + '">' + esc(ISMAIN ? mark + ' ' + x : x) + '</div>';
}
