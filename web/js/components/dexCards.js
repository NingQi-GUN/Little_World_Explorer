// 知识卡网格的卡片组件
export function dexCardHTML(c, on, esc){
  return '<div class="dex-card ' + (on ? 'lit' : '') + '" data-id="' + esc(c.id) + '">' +
    '<div class="id">' + esc(c.id) + '</div>' +
    '<div class="t">' + esc(c.topic) + '</div>' +
    '<div class="s">' + (on ? '已点亮' : '还没点亮') + '</div></div>';
}
