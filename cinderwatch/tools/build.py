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


def game(inline_thumbnails=True):
    parts = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'src', '*.js'))):
        parts.append(open(path, encoding='utf-8').read())
    code = "(function(){\n'use strict';\n" + '\n'.join(parts) + '\n})();'
    thumbnails = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'media', 'map-thumbnails', '*.webp'))):
        key = os.path.splitext(os.path.basename(path))[0]
        if inline_thumbnails:
            with open(path, 'rb') as image:
                thumbnails[key] = 'data:image/webp;base64,' + base64.b64encode(image.read()).decode('ascii')
        else:
            thumbnails[key] = 'media/map-thumbnails/' + os.path.basename(path)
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

    # The hosted page keeps boot assets independently cacheable and loads map images on demand.
    online_game = game(inline_thumbnails=False)
    online_entry = '''<script type="module">
try {
  globalThis.THREE = await import('./vendor/three.module.min.js');
  await import('./game.js');
} catch (error) {
  console.error(error);
  const tip = document.querySelector('#load small');
  if (tip) tip.textContent = '游戏资源加载失败，请刷新重试。';
}
</script>'''
    online = (shell.replace('</head>', '<link rel="modulepreload" href="./vendor/three.module.min.js">\n'
                                         '<link rel="modulepreload" href="./game.js">\n</head>')
                   .replace('data:font/woff2;base64,/*__CJK_FONT__*/', './vendor/noto-sans-sc-600-subset.woff2')
                   .replace('__FONT_LICENSE__', '\nNoto Sans SC\n' + license_text + '\n')
                   .replace('<script>/*__THREE__*/</script>\n<script>/*__GAME__*/</script>', online_entry))
    for name, value in [('play.html', online), ('game.js', online_game)]:
        with open(os.path.join(ROOT, name), 'w', encoding='utf-8') as f:
            f.write(value)
        print('已构建 %d 字节 → %s' % (len(value.encode('utf-8')), name))


if __name__ == '__main__':
    main()
