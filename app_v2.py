from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
from ultralytics import YOLO
from pathlib import Path
import os, re, json, uuid, requests
from dotenv import load_dotenv
from rag import search

load_dotenv()

BASE_DIR = Path(__file__).parent
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR") or (BASE_DIR / "uploads"))
UPLOAD_DIR.mkdir(exist_ok=True)

app = Flask(__name__)
app.json.ensure_ascii = False
CORS(app, resources={r"/api/*": {"origins": "*"}})
model = YOLO("yolov8n.pt")

KID_WHITELIST = {
    'bird': '小鸟', 'cat': '小猫', 'dog': '小狗', 'horse': '马', 'sheep': '绵羊',
    'cow': '奶牛', 'elephant': '大象', 'bear': '熊', 'zebra': '斑马', 'giraffe': '长颈鹿',
    'person': '人物', 'bicycle': '自行车', 'car': '汽车', 'motorcycle': '摩托车',
    'airplane': '飞机', 'bus': '公交车', 'train': '火车', 'truck': '卡车', 'boat': '船',
    'traffic light': '红绿灯', 'fire hydrant': '消防栓', 'stop sign': '停车标志',
    'parking meter': '停车计时器', 'bench': '长椅', 'backpack': '背包', 'umbrella': '雨伞',
    'handbag': '手提包', 'tie': '领带', 'suitcase': '行李箱', 'frisbee': '飞盘',
    'skis': '滑雪板', 'snowboard': '单板滑雪板', 'sports ball': '运动球', 'kite': '风筝',
    'baseball bat': '棒球棒', 'baseball glove': '棒球手套', 'skateboard': '滑板',
    'surfboard': '冲浪板', 'tennis racket': '网球拍', 'bottle': '瓶子', 'wine glass': '酒杯',
    'cup': '杯子', 'fork': '叉子', 'knife': '刀', 'spoon': '勺子', 'bowl': '碗',
    'banana': '香蕉', 'apple': '苹果', 'sandwich': '三明治', 'orange': '橙子',
    'broccoli': '西兰花', 'carrot': '胡萝卜', 'hot dog': '热狗', 'pizza': '披萨',
    'donut': '甜甜圈', 'cake': '蛋糕', 'chair': '椅子', 'couch': '沙发',
    'potted plant': '盆栽', 'bed': '床', 'dining table': '餐桌', 'toilet': '马桶',
    'tv': '电视', 'laptop': '笔记本电脑', 'mouse': '鼠标', 'remote': '遥控器',
    'keyboard': '键盘', 'cell phone': '手机', 'microwave': '微波炉', 'oven': '烤箱',
    'toaster': '烤面包机', 'sink': '水槽', 'refrigerator': '冰箱', 'book': '书本',
    'clock': '时钟', 'vase': '花瓶', 'scissors': '剪刀', 'teddy bear': '泰迪熊',
    'hair drier': '吹风机', 'toothbrush': '牙刷'
}

ALL_CN_LABELS = sorted(set(KID_WHITELIST.values()))
LAST_USAGE = {}


def _post_json(url, headers, payload, timeout=10, tries=2):
    """带重试的 POST：网络抖动重试一次，仍失败就抛出去交给上层兜底。"""
    last = None
    for _ in range(tries):
        try:
            r = requests.post(url, headers=headers, json=payload, timeout=timeout)
            r.raise_for_status()
            return r
        except Exception as e:
            last = e
    raise last


def get_glm_story(label_cn, category_cn=None, question=None):
    cards = search(question or (label_cn + " " + (category_cn or "")))
    if not cards:
        return {
            "title": "我还不知道",
            "paragraphs": ["这个我还没学到。等我查过资料，再讲给你听，好不好？"],
            "funFacts": [],
            "sources": []
        }
    fallback = {
        "title": "找到了" + label_cn + "！",
        "paragraphs": ["你找到了" + label_cn + "，真棒！"],
        "funFacts": [],
        "sources": [{"id": c["id"], "topic": c["topic"], "source": c["source"]} for c in cards]
    }
    api_key = os.getenv("GLM_API_KEY")
    if not api_key or api_key == "先空着":
        fallback["paragraphs"] = ["你找到了" + label_cn + "，真棒！（提示：请在 .env 填入 GLM_API_KEY）"]
        return fallback

    url = "https://open.bigmodel.cn/api/paas/v4/chat/completions"
    headers = {"Authorization": "Bearer " + api_key, "Content-Type": "application/json"}
    refs = "\n".join("- 【" + c["id"] + "】" + c["fact"] for c in cards)
    unknown_json = '{"title":"我还不知道","paragraphs":["这个我还没学到。等我查过资料，再讲给你听，好不好？"],"funFacts":[]}'
    prompt = (
        "你是温柔亲切的少儿自然科普向导。今天小朋友的寻宝任务是【" + label_cn + "】"
        "（属于" + (category_cn or "物品") + "类）。\n"
        "小朋友的问题是：【" + (question or ("给我讲讲" + label_cn)) + "】\n"
        "【参考资料】以下是你唯一可以使用的知识，不许使用资料以外的内容：\n" + refs + "\n"
        "请对4-8岁小朋友说一段话：先用惊喜语气回应，再用资料里的知识讲故事般介绍，"
        "最后问一个互动小问题。资料没写到的一律不许编。\n"
        "【重要】先自问：问题里提到的具体事物（例如「冰箱」）在参考资料里出现过吗？"
        "如果没出现，就说明资料答不了这个问题，不要硬答，只输出下面这一行 JSON：\n"
        + unknown_json + "\n"
        "否则严格只输出JSON（不要markdown、不要任何解释文字），格式如下：\n"
        '{"title":"简短标题不超过12字","paragraphs":["第一段不超过60字","第二段不超过60字"],'
        '"funFacts":["趣味小知识1","趣味小知识2"],"used":["C00","C14"]}\n'
        "所有字段必填，总字数不超过150字。\n"
        "【used 字段】只列你在故事里**实际用到**的卡片编号；资料里没用到的卡片不许列；"
        "一张都没用就写 []。"
    )
    payload = {
        "model": "glm-4-flash",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.8
    }
    try:
        resp = _post_json(url, headers, payload, timeout=10, tries=2)
        body = resp.json()
        LAST_USAGE.update(body.get("usage") or {})
        content = body["choices"][0]["message"]["content"].strip()
        content = re.sub(r"^```(?:json)?\s*", "", content)
        content = re.sub(r"\s*```$", "", content)
        story = json.loads(content)
        if not isinstance(story, dict):
            raise ValueError("glm returned non-dict")
        story.setdefault("title", "找到了" + label_cn + "！")
        story.setdefault("paragraphs", [])
        story.setdefault("funFacts", [])
        if not isinstance(story["paragraphs"], list) or not story["paragraphs"]:
            story["paragraphs"] = ["你找到了" + label_cn + "。"]
        if not isinstance(story["funFacts"], list):
            story["funFacts"] = []
        used = story.get("used")
        picked = cards
        if isinstance(used, list):
            used_ids = [str(x).strip().upper() for x in used if isinstance(x, str)]
            picked = [c for c in cards if c["id"] in used_ids] or cards
        story_text = " ".join(
            [str(story.get("title", ""))]
            + [str(x) for x in story.get("paragraphs", [])]
            + [str(x) for x in story.get("funFacts", [])]
        )
        relevant = [c for c in picked if any(k in story_text for k in c["keywords"])]
        if relevant:
            picked = relevant
        if story.get("title", "").strip() == "我还不知道":
            story["sources"] = []
        else:
            story["sources"] = [{"id": c["id"], "topic": c["topic"], "source": c["source"]} for c in picked]
        return story
    except Exception as e:
        app.logger.warning("GLM 失败或解析失败: " + str(e))
        fallback["paragraphs"] = ["这是" + label_cn + "。（AI 解说暂时不可用，请检查 API Key 或网络）"]
        fallback["sources"] = []
        return fallback


@app.route("/api/recognize", methods=["POST"])
@app.route("/predict", methods=["POST"])
def recognize():
    target_name = (request.form.get("targetName") or "").strip()
    target_id = (request.form.get("targetId") or "").strip()
    category_name = (request.form.get("categoryName") or "").strip()

    file = None
    for k in ("image", "file"):
        if k in request.files:
            file = request.files[k]
            break
    if not file or not file.filename:
        return jsonify({
            "success": False, "matched": False,
            "error": "没有收到图片字段", "message": "没有收到图片字段"
        }), 400

    save_path = UPLOAD_DIR / (uuid.uuid4().hex + ".jpg")
    try:
        file.save(str(save_path))

        try:
            results = model(str(save_path), conf=0.15)
            try:
                # 12.24 双尺度：640 认不出的猫，1280 往往能认出来（修复"猫认成狗"）
                results_hi = model(str(save_path), conf=0.15, imgsz=1280)
            except Exception:
                results_hi = None
        except Exception as e:
            app.logger.error("YOLO 推理失败: " + str(e))
            return jsonify({
                "success": False, "matched": False,
                "error": "图像识别服务异常", "message": "图像识别服务异常"
            }), 500

        objects = []
        labels_in_order = []
        _best = {}
        for _r in ([results[0]] + ([results_hi[0]] if results_hi is not None else [])):
            for box in _r.boxes:
                raw = model.names[int(box.cls)]
                if raw in KID_WHITELIST:
                    cn = KID_WHITELIST[raw]
                    c = float(box.conf)
                    if c > _best.get(cn, -1.0):
                        _best[cn] = c
        for cn, c in sorted(_best.items(), key=lambda kv: -kv[1]):
            labels_in_order.append(cn)
            objects.append({"label": cn, "confidence": round(c, 3)})

        unique_objects = []
        seen_labels = set()
        for obj in objects:
            if obj["label"] not in seen_labels:
                unique_objects.append(obj)
                seen_labels.add(obj["label"])

        max_conf = max((o["confidence"] for o in unique_objects), default=0.0)

        matched = bool(target_name) and (target_name in seen_labels)
        if matched:
            detected_label = target_name
            confidence = next(
                (o["confidence"] for o in unique_objects if o["label"] == target_name),
                0.0
            )
        else:
            if unique_objects:
                detected_label = unique_objects[0]["label"]
                confidence = unique_objects[0]["confidence"]
            else:
                detected_label = "神秘的东西"
                confidence = 0.0

        # 分级只看"小猫"自己的置信度（非目标时看最高分对象）。
        # 以前取全场最高分：人像照片里人物 0.9 分，会把只有 0.2 分的猫抬成"确定找到"。
        tier_conf = confidence if matched else max_conf
        if tier_conf >= 0.80:
            tier = "sure"
        elif tier_conf >= 0.40:
            tier = "guess"
        else:
            tier = "unsure"

        if tier == "unsure":
            story = None
            comment = "我有点看不清，能再拍一张吗？"
        elif matched:
            story = get_glm_story(target_name, category_name)
            comment = story["title"] + "。" + "".join(story["paragraphs"])
        else:
            story = None
            if target_name:
                comment = "你看见了" + detected_label + "，不是这次要找的" + target_name + "哦，再试一次吧！"
            else:
                comment = "你看见了" + detected_label + "。"

        if tier == "guess" and story:
            comment = "我猜——" + comment
            paras = story.get("paragraphs") or []
            if paras:
                story["paragraphs"] = ["我猜——" + paras[0]] + paras[1:]

        return jsonify({
            "success": True,
            "objects": unique_objects,
            "comment": comment,
            "matched": matched,
            "detectedLabel": detected_label,
            "confidence": round(confidence, 3),
            "maxConf": round(max_conf, 3),
            "tier": tier,
            "story": story,
            "sources": (story or {}).get("sources", []),
            "narrationUrl": None
        })

    finally:
        try:
            save_path.unlink(missing_ok=True)
        except Exception:
            pass


@app.route("/api/explore", methods=["POST"])
def explore_api():
    question = (request.form.get("question") or "").strip()
    file = None
    for k in ("image", "file"):
        if k in request.files:
            file = request.files[k]
            break
    if not file or not file.filename:
        return jsonify({"success": False, "error": "没有收到图片字段"}), 400

    save_path = UPLOAD_DIR / (uuid.uuid4().hex + ".jpg")
    try:
        file.save(str(save_path))
        from explore import explore_steps
        out = explore_steps(str(save_path), question or None)
        out["success"] = True
        return jsonify(out)
    finally:
        try:
            save_path.unlink(missing_ok=True)
        except Exception:
            pass


def _send_cat_html():
    """新猫页也走 gzip（浏览器自动解压）。cat.html 一改，下一次请求自动重压。"""
    import gzip as _gzip
    src = BASE_DIR / "cat.html"
    gz = BASE_DIR / "cat.html.gz"
    try:
        if (not gz.exists()) or gz.stat().st_mtime < src.stat().st_mtime:
            gz.write_bytes(_gzip.compress(src.read_bytes(), 9))
        if "gzip" in (request.headers.get("Accept-Encoding") or "") and gz.exists():
            resp = send_file(str(gz), mimetype="text/html")
            resp.headers["Content-Encoding"] = "gzip"
            resp.headers["Vary"] = "Accept-Encoding"
            return resp
    except Exception:
        pass
    return send_file(str(src))


@app.route("/web/")
@app.route("/web/<path:filename>")
def web_page(filename="index.html"):
    """组件化新版前端（web/ 目录：index.html + css + js 模块 + assets）。文本文件开 gzip。"""
    import gzip as _gzip
    import mimetypes
    root = (BASE_DIR / "web").resolve()
    fp = (root / filename).resolve()
    try:
        fp.relative_to(root)
    except Exception:
        return ("", 404)
    if not fp.is_file():
        return ("", 404)
    if "gzip" in (request.headers.get("Accept-Encoding") or "") and fp.suffix in (".html", ".css", ".js", ".svg", ".json"):
        gz = fp.with_name(fp.name + ".gz")
        try:
            if (not gz.exists()) or gz.stat().st_mtime < fp.stat().st_mtime:
                gz.write_bytes(_gzip.compress(fp.read_bytes(), 9))
            resp = send_file(str(gz), mimetype=mimetypes.guess_type(filename)[0] or "application/octet-stream")
            resp.headers["Content-Encoding"] = "gzip"
            resp.headers["Vary"] = "Accept-Encoding"
            return resp
        except Exception:
            pass
    return send_from_directory(str(root), filename)


@app.route("/cat.html")
def cat_page():
    return _send_cat_html()


@app.route("/api/cards")
def api_cards():
    from rag import CARDS
    return jsonify({"cards": [
        {"id": c["id"], "topic": c["topic"], "kid": c["kid"], "fact": c["fact"],
         "source": c["source"], "confidence": c["confidence"]}
        for c in CARDS
    ]})


@app.route("/api/sample")
def api_sample():
    import random
    files = sorted((BASE_DIR / "eval" / "images").glob("cat_*.jpg"))
    if not files:
        return jsonify({"error": "no sample"}), 404
    return send_file(str(random.choice(files)), mimetype="image/jpeg")


@app.route("/api/ask", methods=["POST"])
def api_ask():
    data = request.get_json(silent=True) or {}
    q = (data.get("question") or request.form.get("question") or "").strip()
    if not q:
        return jsonify({"success": False, "error": "缺少 question"}), 400
    story = get_glm_story("小猫", "动物", question=q)
    unknown = str(story.get("title", "")).strip() == "我还不知道"
    return jsonify({
        "success": True,
        "unknown": unknown,
        "title": story.get("title", ""),
        "paragraphs": story.get("paragraphs", []),
        "funFacts": story.get("funFacts", []),
        "sources": story.get("sources", []),
    })


@app.route("/api/health", methods=["GET"])
def health():
    key = os.getenv("GLM_API_KEY")
    return jsonify({
        "ok": True,
        "model": "yolov8n.pt",
        "glm_ready": bool(key) and key != "先空着",
        "targets_count": len(ALL_CN_LABELS)
    })


@app.route("/api/targets", methods=["GET"])
def list_targets():
    return jsonify({"targets": ALL_CN_LABELS})

@app.route("/")
def index():
    # 12.23 起默认：组件化 TypeScript 版 web/（/web/ 路径与 <base href> 匹配）。
    # 回滚：设环境变量 USE_CAT=1，或直接访问 /cat.html（已验证的单文件构建）。
    if os.getenv("USE_CAT") == "1":
        return _send_cat_html()
    if (BASE_DIR / "web" / "index.html").exists():
        return send_from_directory(str(BASE_DIR / "web"), "index.html")
    return _send_cat_html()


@app.route("/old.html")
def old_index():
    gz = BASE_DIR / "index.html.gz"
    if "gzip" in (request.headers.get("Accept-Encoding") or "") and gz.exists():
        resp = send_file(str(gz), mimetype="text/html")
        resp.headers["Content-Encoding"] = "gzip"
        resp.headers["Vary"] = "Accept-Encoding"
        return resp
    return send_file(str(BASE_DIR / "index.html"))

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)