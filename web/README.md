# web/ —— 组件化后的前端

- `index.html`：页面骨架（无内联样式/脚本）
- `css/app.css`：样式表
- `js/main.js`：主逻辑（ES Module）
- `js/components/manualPages.js`：翻页手册 6 页数据
- `js/components/agentSteps.js`：Agent 五步步骤渲染
- `js/components/sourceCards.js`：来源卡片
- `js/components/dexCards.js`：知识卡网格
- `assets/`：四季背景图（webp）与叶子 svg

## TypeScript 构建
- 源码：`src/*.ts`（main.ts + components/*.ts + types.ts）
- 编译：`node _tools/build.mjs`（使用 `_tools/typescript.js` 的 `ts.transpileModule`，TypeScript 6.0.3）
- 产物：`js/*.js`（页面直接加载）
- 说明：上下载的单个 typescript.js 不带 lib.*.d.ts，故用 transpile-only 模式；组件导出函数与共享接口（types.ts）有显式类型。

## 3D 小猫
- `src/cat3d.ts` → `js/cat3d.js`：three.js r170 + GLTFLoader 渲染 `assets/cat/animal_cat.glb`（开源 CC0 模型，Vuena/free-low-poly-animals-cc0，见 `assets/cat/ATTRIBUTION.md`）
- 入口：首页「🧊 3D 小猫」按钮 → 覆盖层；拖拽旋转 / 转一圈 / 打个招呼（call 动画 + TTS）
- **按需动态 import**（点开才加载 three.js 1.3MB 与 glb 0.94MB），不影响首屏 Lighthouse
