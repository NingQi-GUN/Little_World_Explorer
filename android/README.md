# 小小探索家 · 星瞳AI（Android 版）

把传智杯参赛作品「小小探索家」从浏览器搬进安卓 App：**同一套前端、同一套 Flask 后端**，
外面加了一层原生壳，让手机能用真正的相机、相册和中文语音播报。

---

## 1. 这个 App 做了什么

| 能力 | 实现方式 |
| --- | --- |
| 3D 森林 / 图鉴 / 任务界面 | 直接内嵌 Web 版 `index.html`（2.9 MB，含 three.js），用 `WebViewAssetLoader` 以 `https://appassets.androidplatform.net` 加载，外观与网页版完全一致 |
| 拍照识物 | 页面里的 `getUserMedia` 走 WebView 原生相机，App 负责相机权限与 `onPermissionRequest` 授权 |
| 相册选图 | 原生 `ACTION_GET_CONTENT`（`onShowFileChooser`） |
| 语音播报 | Android WebView **不支持** Web Speech API，这里把 `window.speechSynthesis` 换成系统 TTS（`TtsEngine` + `native-bridge.js`） |
| 识别 / 生成故事 | 仍然请求电脑上的 Flask：YOLOv8n 推理 + 智谱 GLM |
| 服务器地址 | App 内齿轮按钮 → 填电脑局域网地址；留空 = 前端自带的「演示模式」 |
| 收集进度 | 前端 `localStorage`，落在 App 自己的 WebView 数据里，卸载才会清空 |

包名 `com.chuanzhibei.explorer`，最低 Android 7.0（API 24），竖屏。

## 2. 目录结构

```
android/
├── app/src/main/
│   ├── assets/
│   │   ├── index.html          # 由 Web 版同步而来（见 tools/sync_web_assets.py）
│   │   └── native-bridge.js    # 注入的原生桥：服务器地址 / TTS / 日志
│   ├── java/com/chuanzhibei/explorer/
│   │   ├── MainActivity.kt     # WebView 容器、权限、文件选择、设置页
│   │   ├── JsBridge.kt         # window.AndroidBridge 的 Java 侧
│   │   ├── TtsEngine.kt        # 系统 TTS 封装
│   │   └── AppPrefs.kt         # 服务器地址配置
│   ├── res/                    # 启动页、图标、主题、设置弹窗
│   └── AndroidManifest.xml
├── tools/
│   ├── sync_web_assets.py      # 从 Web 版同步 index.html 并注入改动
│   └── make_icons.py           # 生成启动图标
├── keystore/demo-release.jks   # 演示签名（口令均 chuanzhibei）
└── gradlew / gradlew.bat
```

## 3. 构建

### 方式 A：Android Studio（推荐给你自己改）

1. Android Studio ≥ Koala，打开 `android/` 目录；
2. 首次会自动下载 Gradle 8.7 / AGP 8.5.2 / Kotlin 1.9.24；
3. Run ▶ 即可装到手机。

### 方式 B：命令行

```bash
cd android
# 需要 JDK 17，并把 SDK 路径写进 local.properties（或用 ANDROID_HOME）
./gradlew assembleDebug        # 产物 app/build/outputs/apk/debug/app-debug.apk
./gradlew assembleRelease      # 已用 keystore/demo-release.jks 签名
```

Windows 上就是 `gradlew.bat assembleDebug`。

## 4. 手机上怎么用

1. **电脑端**先启动后端：

   ```bash
   cd D:\chuanzhibei
   python app_v2.py          # 监听 0.0.0.0:5000
   ```

   确认 `.env` 里 `GLM_API_KEY` 已填好。

2. 手机和电脑连**同一个 Wi-Fi**，在电脑上查局域网 IP（`ipconfig`，一般是 `192.168.x.x`）。

3. 打开 App，点右上角**小齿轮**（第一次启动会自动弹出）：

   - 填 `192.168.1.5:5000`（不用写 `http://`，会自动补）；
   - 点「测试连接」，看到 `✅ 已连接 · 可识别 80 种目标 · GLM 已就绪` 就成功了；
   - 点「保存并重载」。

4. 回到首页 → 选任务 → 点「拍照」→ 允许相机权限 → 拍下目标物 → 等故事和语音。

> 电脑防火墙如果拦了 5000 端口，手机就会「连不上」：Windows 防火墙放行 Python 或 5000 端口即可。

### 演示模式（没有服务器也能讲）

设置里点「演示模式」，或把地址留空。前端会自动用内置示例照片走完整个
「识别 → 童话 → 语音 → 点亮图鉴」流程，适合现场网络不通时救场。

## 5. 改前端之后怎么同步

Web 版改的是 `D:\chuanzhibei\index.html`，App 里用的是它的副本。同步命令：

```bash
python tools/sync_web_assets.py            # 默认读 D:\chuanzhibei\index.html
python tools/sync_web_assets.py 其他路径\index.html
```

脚本会做两件事，并且会校验（改版导致匹配不到会直接报错，不会静默出错）：

1. `const pv="http://127.0.0.1:5000"...` → 改成读 `window.__SERVER_BASE__`（App 设置里的地址，空 = 演示模式）；
2. 在 `<head>` 最前面插入 `<script src="native-bridge.js"></script>`。

## 6. 已知边界

- **相机必须走 HTTPS 源**：所以用 `WebViewAssetLoader` 的 `https://appassets...` 而不是 `file://`。
- **局域网 HTTP 属于混合内容**：已在 `AndroidManifest` + `network_security_config` + `MIXED_CONTENT_ALWAYS_ALLOW` 三处放行，仅用于比赛演示，正式上线应换 HTTPS。
- **TTS 依赖系统语音包**：部分国行 ROM 没装中文语音包时播报会失败，页面会显示「朗读没有成功」，装一个「讯飞/Google 语音服务」即可。App 不申请联网 TTS。
- **3D 场景需要 WebGL**：极老的低端机可能显示「3D 森林休息了一下」，其余功能不受影响。
- **`localStorage` 属于 WebView**：清除 App 数据 = 图鉴清零。
- 演示签名只用于比赛分发，正式发布请换自己的 keystore。

## 7. 与 Web 版的关系

```
D:\chuanzhibei\index.html  ──sync_web_assets.py──▶  android/app/src/main/assets/index.html
D:\chuanzhibei\app_v2.py   ────────── 手机通过 Wi-Fi 直接调用 ──────────▶  手机 App
```

后端一行没改：`/api/recognize`、`/api/health`、`/api/targets` 全部复用。
