#!/usr/bin/env python3
"""配音前的稿子检查：按 FEEDBACK.md 的避雷清单扫一遍 script.json，有错误就退出码 1。

用法：python3 tools/lintscript.py ep07-rpgmaps

错误（必须改）：
  nofacts     这句没挂 facts 编号（过场 / 转场句要写 "nofact": true）
  translated  翻译过的外国平台名（避雷 #14：红迪网、油管……直接用原名）
  de          副词后面的“地”，TTS 可能念成 dì（EP04）：写 say_qwen，把“地”换成“得”
  long        一句超过 38 个字（避雷 #9：太长容易吞字、句尾杂音）
  clauses     一句超过 4 个分句（同上）
警告（看一眼）：
  english     英文名前后都不挨标点（避雷 #4：模型会在英文名前后迟疑）
"""
import json
import os
import re
import sys

TRANSLATED = ['红迪网', '油管', '推特网', '脸书网']
# “地”前面是这些字时，多半是副词用法（一格一格地、慢慢地、悄悄地……）
ADV_BEFORE_DE = set('然样般格步点渐静默悄狠猛轻快稳断续慢速紧松乖好着劲力命直细')
PUNCT = '，。、；：！？——…“”‘’（）《》·,.;:!?()"\' '
MAX_CHARS = 38
MAX_CLAUSES = 4
ERRORS = {'nofacts', 'translated', 'de', 'long', 'clauses'}


def lint_line(line):
    """返回这句的问题列表：[{kind, msg}]。"""
    sub = line['sub']
    out = []
    if not line.get('facts') and not line.get('nofact'):
        out.append({'kind': 'nofacts', 'msg': '没挂 facts 编号（过场句写 "nofact": true）'})
    for w in TRANSLATED:
        if w in sub:
            out.append({'kind': 'translated', 'msg': f'“{w}”是翻译过的平台名，用原名'})
    if 'say_qwen' not in line:
        for m in re.finditer('地', sub):
            i = m.start()
            redup = re.search(r'(一[一-鿿]{1,2})\1$', sub[:i])   # 一道门一道门地、一格一格地
            if i > 0 and (sub[i - 1] in ADV_BEFORE_DE or redup) and i + 1 < len(sub) and '一' <= sub[i + 1] <= '鿿':
                out.append({'kind': 'de', 'msg': f'“{sub[max(0, i - 3):i + 3]}”的“地”可能念成 dì：加 say_qwen 把它写成“得”'})
    n = len([c for c in sub if c not in PUNCT])
    if n > MAX_CHARS:
        out.append({'kind': 'long', 'msg': f'{n} 个字（上限 {MAX_CHARS}），拆成两句'})
    clauses = [c for c in re.split(r'[，；：。！？]', sub) if c.strip()]
    if len(clauses) > MAX_CLAUSES:
        out.append({'kind': 'clauses', 'msg': f'{len(clauses)} 个分句（上限 {MAX_CLAUSES}），拆成两句'})
    for m in re.finditer(r"[A-Za-z][A-Za-z0-9'.]*(?:[ :][A-Za-z0-9][A-Za-z0-9'.]*)*", sub):
        a, b = m.start(), m.end()
        before = sub[:a].rstrip(' ')
        after = sub[b:].lstrip(' ')
        ok_before = not before or before[-1] in PUNCT
        ok_after = not after or after[0] in PUNCT
        if not ok_before and not ok_after:
            out.append({'kind': 'english', 'msg': f'“{m.group(0)}”前后都不挨标点'})
    return out


def main(ep):
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    s = json.load(open(os.path.join(root, ep, 'script.json'), encoding='utf-8'))
    errors = warnings = 0
    for sc in s['scenes']:
        for ln in sc['lines']:
            for p in lint_line(ln):
                bad = p['kind'] in ERRORS
                errors += bad
                warnings += not bad
                print(f"{'ERROR' if bad else 'warn '} {ln['id']} [{p['kind']}] {p['msg']}")
    print(f'{errors} errors, {warnings} warnings')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
