# 🐾 小小探索家 · 星瞳AI

**孩子的第一本会说话的动物图鉴——答案有出处，不知道就说不知道。**

传智杯 AI Web 赛道项目：拍照 → YOLOv8 识别 → 检索知识卡 → 智谱 GLM-4-flash 讲童话 → 语音播报 → 图鉴点亮。
**本版范围只做"猫"（COCO 的 cat）**；其它类别一律回答"我还不知道"——这是设计，不是缺陷。

## ✨ 核心能力

- 📸 **拍照识别**：YOLOv8n（COCO）本地检测，`conf=0.15`，判据是"画面里有没有小猫"。
- 🎚️ **分级表达不确定性**（数据标定，非拍脑袋）：
  - `≥0.80` → 肯定语气讲故事，并点亮图鉴
  - `0.40–0.80` → 故事前加"**我猜——**"，**不点亮图鉴**
  - `<0.40` → "我有点看不清，能再拍一张吗？"，不生成故事
- 📚 **RAG 检索增强**：`kb/facts.json` 30 张猫知识卡；`rag.py` 关键词 + 二字组合检索，**宁少勿滥**（查不到返回 0 条 → 直接说不知道）。
- 🔗 **答案有出处**：故事下方以「来源卡片」显示《卡名》+ 来源机构（如《猫为什么怕水》· 康奈尔大学猫科健康中心），接口返回 sources 数组；说“不知道”时不挂出处。
- 🤖 **Agent 五步 + 两个决策点**（`explore.py`）：
  ① 拍照 ② 识别（<0.40 决策A：请再拍） ③ 检索（0 条 决策B：承认不知道） ④ 生成故事 ⑤ 工具调用
- 🛠️ **模型自主调用工具**（`tools.py`）：模型输出 `{"tools":[{"name":…}]}`，代码 dispatch 执行
  `search_kb` / `add_to_dex`（点亮图鉴，写 `dex.json`） / `make_report`（写 `reports/*.md`）。
- 🛡️ **失败兜底**：GLM 与工具决策各重试 1 次；断网返回兜底文案，进程不崩（`eval/test_offline.py`）。

## 🛠️ 技术栈

| 层 | 选型 |
|---|---|
| 检测 | Ultralytics YOLOv8n（COCO 80 类，本版只用 cat） |
| 生成 | 智谱 GLM-4-flash（免费额度） |
| 检索 | 自写关键词 + 二字组合打分（30 张卡规模下 BM25/向量收益很低） |
| 后端 | Flask 3 + flask-cors |
| 前端 | **组件化新版 `web/`（TypeScript + ES Modules）**：毛玻璃首页 + 站酷快乐体标题、四季主色、6 只豆包 AI 卡通猫吉祥物（点击 / 回首页换一只）、翻页手册、彩色螺旋启动动画、三种上传方式、识别动画、故事+来源、追问、语音、30 张知识卡图鉴 |
| 安卓 | WebView 壳，复用同一份前端与后端（见 [android/README.md](android/README.md)） |

## 🚀 快速开始

```bash
git clone https://github.com/NingQi-GUN/Little_World_Explorer.git
cd Little_World_Explorer
pip install -r requirements.txt
# 复制 .env.example 为 .env，填入 GLM_API_KEY
python app_v2.py
# 浏览器打开 http://127.0.0.1:5000/ （不要直接双击 index.html）
```

`.env` 只有一项：`GLM_API_KEY=你的智谱 API Key`。仓库中没有密钥，`.env` 已在 `.gitignore` 中。

## 📊 评测结果（2026-12，均在 `eval/` 下可复现）

| 数字 | 值 | 口径 |
|---|---|---|
| 准确率 | **98.3%**（58/59） | 正样本"画面里有小猫"比例，`conf=0.15`，640+1280 双尺度，73 张评测集 |
| 合格率 | **96.7%**（29/30） | 30 条故事人工评分，合格线 ≥4 分，平均 4.73 |
| 延迟 | **5.8 s** | 端到端均值（识别 0.1–0.2 s，故事 5.0 s） |
| 成本 | **0 元/次** | glm-4-flash 免费；435 tokens/次 |

其他证据：
- RAG A/B 对比：库外问题硬答 **4/4 → 1/4**（`eval/rag_ab.md`）
- 阈值标定：0.60 时正样本 69.5%/负样本误认 36.4%；0.80 时 50.8%/0% → 改为三级表达（`eval/conf_scan.csv`）
- 性能：gzip 后首屏 FCP **16.1 s → 10.3 s**（`eval/baseline.md`）

## 📁 目录结构

```
app_v2.py          Flask 服务（/api/recognize /api/explore /api/ask /api/cards /api/sample /api/health /api/targets）
rag.py             检索（关键词 + 二字组合）
kb/facts.json      30 张猫知识卡（id/topic/fact/kid/keywords/source/confidence）
tools.py           三个工具 + 模型决策 + dispatch
explore.py         五步骨架 + 两个决策点（CLI 与 /api/explore 共用）
web/               新版前端（TypeScript 源码 web/src，编译产物 web/js）
                   index.html + css/app.css + assets/（场景/吉祥物/字体）+ vendor/（three.js）
cat.html / index.html   旧版，已移到 备份/（不在运行路径）
eval/              评测集、标签、基线与全部评测脚本
docs/              方案文档（docx/md）、大纲、答辩 PPT、视频脚本
android/           WebView 壳工程
reports/           探索报告样例（工具产出）
dex.json           图鉴计数（工具产出）
```

## 📱 安卓版

`android/` 目录是 WebView 壳 + 原生相机/相册/系统语音播报，业务与 Web 版共用。
注意：安卓 assets/index.html 由 `scripts/make_android_html.py` 从 web/ 生成（内联 CSS/JS/字体/图片 + 注入 native-bridge.js）；改 web/src/*.ts 后先 `node web/_tools/build.mjs`，再运行该脚本，最后 `gradlew assembleDebug`。

## 📱 不想装 APK？

平板/手机浏览器也可以：电脑上 `python app_v2.py`，手机连同一个 Wi-Fi，访问 `http://<电脑IP>:5000`。
（http 下浏览器不允许实时摄像头，「拍一张」会自动退回系统相机/相册；「随机示例照片」、语音、追问都正常。）
详见 [android/README.md](android/README.md)。

## ⚠️ 边界与声明

- **只做猫**：知识库只有猫，拍狗、拍杯子会得到"我还不知道"。
- **模型限制**：YOLOv8n 仅 COCO 80 类；毛绒猫玩偶、猫形蛋糕、白绒小狗背影可能被误认（误认率 45.5%，已用"我猜"档与不点亮图鉴兜底）。
- **样本局限**：正样本 59 张、3 只猫，泛化能力有限；负样本 11 张。
- **隐私**：上传照片识别后立即删除，不留存。
