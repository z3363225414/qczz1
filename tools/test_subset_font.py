#!/usr/bin/env python3
"""tools/subset_font.py 的测试：python3 tools/test_subset_font.py（嵌套目录 src/**/*.js 里的字也要扫到）"""
import os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from subset_font import used_chars  # noqa: E402

def test_scans_nested_scene_and_level_files():
    with tempfile.TemporaryDirectory() as d:
        os.makedirs(os.path.join(d, 'src', 'scenes'))
        open(os.path.join(d, 'src', 'scenes', 'x.js'), 'w', encoding='utf-8').write("const a = '床被拆了';")
        chars = used_chars(d)
        for c in '床被拆了':
            assert c in chars, c

if __name__ == '__main__':
    test_scans_nested_scene_and_level_files(); print('OK (1 test)')
