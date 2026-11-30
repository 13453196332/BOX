#!/usr/bin/env python3
"""中文文案变更后，更新随游戏打包的简体中文字体子集。"""
import re
from pathlib import Path
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent


def fetch(url, limit):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"})
    with urlopen(request, timeout=30) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("下载内容超出大小限制")
    return data


def main():
    files = list((ROOT / "src").glob("*.js")) + [ROOT / "src" / "shell.html"]
    chars = sorted({c for path in files for c in path.read_text(encoding="utf-8")
                    if re.fullmatch(r"[\u2e80-\u9fff\uff01-\uff60…]", c)})
    query = urlencode({"family": "Noto Sans SC:wght@600", "text": "".join(chars)})
    css = fetch("https://fonts.googleapis.com/css2?" + query, 16384).decode()
    source = re.search(r"url\(([^)]+)\)\s*format\(['\"]woff2['\"]\)", css)
    if not source or urlparse(source[1]).netloc != "fonts.gstatic.com":
        raise ValueError("未找到 Google Fonts 的 WOFF2 下载地址")
    font = fetch(source[1], 200000)
    if not font.startswith(b"wOF2"):
        raise ValueError("下载内容不是 WOFF2 字体文件")
    (ROOT / "vendor" / "noto-sans-sc-600-subset.woff2").write_bytes(font)
    print(f"已打包 {len(chars)} 个字符，字体大小为 {len(font):,} 字节")


if __name__ == "__main__":
    main()
