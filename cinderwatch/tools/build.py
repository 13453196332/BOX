#!/usr/bin/env python3
import base64
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def three_classic():
    src = open(os.path.join(ROOT, 'vendor', 'three.module.min.js'), encoding='utf-8').read()
    i = src.rfind('export{')
    j = src.rfind('}')
    body, names = src[:i], src[i + 7:j]
    pairs = []
    for item in names.split(','):
        item = item.strip()
        if not item:
            continue
        if ' as ' in item:
            local, public = item.split(' as ')
            pairs.append('%s:%s' % (public.strip(), local.strip()))
        else:
            pairs.append('%s:%s' % (item, item))
    out = 'var THREE=(function(){' + body + '\nreturn {' + ','.join(pairs) + '};})();'
    assert '</script' not in out
    return out


def game():
    parts = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js'))):
        parts.append(open(path, encoding='utf-8').read())
    code = "(function(){\n'use strict';\n" + '\n'.join(parts) + '\n})();'
    thumbnails = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'media', 'map-thumbnails', '*.webp'))):
        key = os.path.splitext(os.path.basename(path))[0]
        with open(path, 'rb') as image:
            thumbnails[key] = 'data:image/webp;base64,' + base64.b64encode(image.read()).decode('ascii')
    code = code.replace('/*__MAP_THUMBNAILS__*/ {}', json.dumps(thumbnails))
    assert '</script' not in code
    return code


def main():
    shell = open(os.path.join(ROOT, 'src', 'shell.html'), encoding='utf-8').read()
    vendor = os.path.join(ROOT, 'vendor')
    with open(os.path.join(vendor, 'noto-sans-sc-600-subset.woff2'), 'rb') as f:
        font = base64.b64encode(f.read()).decode('ascii')
    with open(os.path.join(vendor, 'LICENSE-noto-sans-sc.txt'), encoding='utf-8') as f:
        license_text = f.read().rstrip()
    html = (shell.replace('/*__CJK_FONT__*/', font)
                 .replace('__FONT_LICENSE__', '\nNoto Sans SC\n' + license_text + '\n')
                 .replace('/*__THREE__*/', three_classic()).replace('/*__GAME__*/', game()))
    outs = [os.path.join(ROOT, 'index.html')] + sys.argv[1:]
    for out in outs:
        with open(out, 'w', encoding='utf-8') as f:
            f.write(html)
    print('已构建 %d 字节 → %s' % (len(html.encode('utf-8')), ', '.join(outs)))


if __name__ == '__main__':
    main()
