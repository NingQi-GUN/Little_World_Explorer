// 翻页手册的 6 页内容（纸页 / 插画 / 文案）—— 纯数据组件
export const MANUAL_PAGES: string[] = [
    `<div class="manual-page__paper mp-cover">
      <span class="mp-cover__badge">🐾 小猫的秘密</span>
      <div class="mp-cover__orb">📖</div>
      <p class="mp-cover__kicker">小侦探的玩法手册 · 翻一翻</p>
      <h4 class="mp-cover__title">玩法小手册</h4>
      <p class="mp-cover__tag">带上好奇心，和小侦探一起出发。<br>学会三步，就能认识身边的小猫。</p>
      <span class="mp-cover__hint">轻轻翻页 · 小猫侦探出发</span>
    </div>`,
    `<div class="manual-page__paper">
      <div class="mp-head"><span>玩法小手册</span><span>01 / 05</span></div>
      <div class="mp-art" style="--c1:#b9e57f;--c2:#f1fadc"><span class="mp-art__emoji">📷</span><span class="mp-art__spark a">✦</span><span class="mp-art__spark b">✦</span></div>
      <span class="mp-step" style="background:#effad9;color:#3d6227">第一步 · 先拍一张照片</span>
      <h4 class="mp-title">先拍一张照片</h4>
      <p class="mp-desc">点「拍一张」「从相册选」或「随机示例照片」。AI 小侦探会先看它像不像猫：有把握就讲，没把握就说「我猜」。</p>
      <div class="mp-tags"><span>📷 拍一张</span><span>🖼️ 从相册选</span><span>🎲 示例照片</span></div>
    </div>`,
    `<div class="manual-page__paper">
      <div class="mp-head"><span>玩法小手册</span><span>02 / 05</span></div>
      <div class="mp-art" style="--c1:#f1c76e;--c2:#fff4d9"><span class="mp-art__emoji">📖</span><span class="mp-art__spark a">✦</span><span class="mp-art__spark b">✦</span></div>
      <span class="mp-step" style="background:#fff3d5;color:#77541d">第二步 · 听故事</span>
      <h4 class="mp-title">听一个带出处的小故事</h4>
      <p class="mp-desc">每个故事都来自《猫的小知识卡》。卡片下面写着这话是谁说的——点开知识卡还能看原文。</p>
      <div class="mp-tags"><span>📖 带出处</span><span>🗂️ 30 张知识卡</span></div>
    </div>`,
    `<div class="manual-page__paper">
      <div class="mp-head"><span>玩法小手册</span><span>03 / 05</span></div>
      <div class="mp-art" style="--c1:#a9d8ef;--c2:#eef9ff"><span class="mp-art__emoji">🔍</span><span class="mp-art__spark a">✦</span><span class="mp-art__spark b">✦</span></div>
      <span class="mp-step" style="background:#e6f4fc;color:#315b76">第三步 · 问一句为什么</span>
      <h4 class="mp-title">问一句「为什么」</h4>
      <p class="mp-desc">点问题小气泡，或者自己打字问。每问懂一个知识点，就会点亮一张知识卡，一共 30 张收集！</p>
      <div class="mp-tags"><span>🔍 问问题</span><span>✨ 点亮知识卡</span></div>
    </div>`,
    `<div class="manual-page__paper">
      <div class="mp-head"><span>玩法小手册</span><span>04 / 05</span></div>
      <h4 class="mp-title" style="margin-top:15px">出发前的小约定</h4>
      <p class="mp-desc">和小侦探一起，把好奇心和温柔都带上。</p>
      <ul class="mp-list">
        <li><span class="ico">👣</span><span><b>和大人一起出发</b>，慢慢走、仔细看。</span></li>
        <li><span class="ico">🤫</span><span><b>不追、不吓、不打扰</b>，只用镜头和眼睛记录。</span></li>
        <li><span class="ico">🐾</span><span>遇到陌生的小猫，<b>先保持距离</b>，不伸手去摸。</span></li>
      </ul>
    </div>`,
    `<div class="manual-page__paper">
      <div class="mp-head"><span>玩法小手册</span><span>05 / 05</span></div>
      <div class="mp-art" style="--c1:#a9df9a;--c2:#f0fae8;margin-top:13px"><span class="mp-art__emoji">🐱</span><span class="mp-art__spark a">✦</span><span class="mp-art__spark b">✦</span></div>
      <span class="mp-step" style="background:#e8f8df;color:#3d6231;align-self:center">准备好了吗？</span>
      <h4 class="mp-title" style="align-self:center;text-align:center">去向小猫打个招呼吧</h4>
      <p class="mp-desc" style="text-align:center">带上好奇心，和小侦探一起出发。<br>看见小猫，先安静地观察，再拍下它。</p>
      <button class="mp-start" type="button" data-manual-start>开始寻宝 →</button>
    </div>`
  ];
