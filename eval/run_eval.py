import time
from pathlib import Path
import requests

API = "http://127.0.0.1:5000/api/recognize"
CAT = "\u5c0f\u732b"      # "小猫"，用 unicode 写法避免中文编码问题
files = sorted(Path("eval/images").glob("*.jpg"))

ok = 0
t0 = time.time()
for f in files:
    with open(f, "rb") as fp:
        r = requests.post(API, files={"image": (f.name, fp, "image/jpeg")})
    d = r.json()
    label = d.get("detectedLabel", "?")
    good = (label == CAT)
    ok += good
    print(f.name, "->", label, "OK" if good else "MISS")

n = len(files)
print("total", n, "correct", ok, "acc", round(ok / max(n, 1) * 100, 1), "%")
print("avg", round((time.time() - t0) / max(n, 1), 2), "s/img")