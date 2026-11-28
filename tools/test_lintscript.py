#!/usr/bin/env python3
"""tools/lintscript.py 的测试：python3 tools/test_lintscript.py（全部通过打印 OK）。"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lintscript import lint_line  # noqa: E402


def kinds(line):
    return sorted({p['kind'] for p in lint_line(line)})


def test_clean_line_passes():
    assert kinds({'id': 'M01', 'sub': '这张地图叫：Herobrine\'s Mansion。', 'facts': [1]}) == []


def test_missing_facts_is_error():
    assert 'nofacts' in kinds({'id': 'M02', 'sub': '大宅里一共有六场 Boss 战。', 'facts': []})


def test_nofact_flag_allows_empty_facts():
    assert kinds({'id': 'O01', 'sub': '走吧。', 'facts': [], 'nofact': True}) == []


def test_translated_platform_name_is_error():
    assert 'translated' in kinds({'id': 'X01', 'sub': '这张图在油管上很火。', 'facts': [1]})


def test_adverb_de_needs_say_qwen():
    assert 'de' in kinds({'id': 'C01', 'sub': '他一格一格地挖下去。', 'facts': [9]})


def test_adverb_de_ok_when_say_qwen_given():
    assert kinds({'id': 'C01', 'sub': '他一格一格地挖下去。', 'say_qwen': '他一格一格得挖下去。', 'facts': [9]}) == []


def test_place_noun_de_is_fine():
    assert 'de' not in kinds({'id': 'C02', 'sub': '羊毛藏在最危险的地方。', 'facts': [10]})
    assert 'de' not in kinds({'id': 'C03', 'sub': '大地在震动。', 'facts': [10]})


def test_english_word_not_next_to_punctuation_warns():
    assert 'english' in kinds({'id': 'D01', 'sub': '这张图叫 Drehmal 是一座岛。', 'facts': [23]})


def test_english_word_next_to_punctuation_ok():
    assert 'english' not in kinds({'id': 'D01', 'sub': '这张图叫：Drehmal，是一座岛。', 'facts': [23]})


def test_too_long_line_is_error():
    assert 'long' in kinds({'id': 'U01', 'sub': '一' * 39 + '。', 'facts': [17]})


def test_too_many_clauses_is_error():
    assert 'clauses' in kinds({'id': 'U02', 'sub': '一，二，三，四，五。', 'facts': [17]})


def test_reduplicated_adverb_de_needs_say_qwen():
    assert 'de' in kinds({'id': 'H02', 'sub': '一道门一道门地走进去。', 'facts': [], 'nofact': True})


def test_enumeration_commas_are_not_clauses():
    assert 'clauses' not in kinds({'id': 'X03', 'sub': '种族有人、仙、妖、神，还有战神族。', 'facts': [13]})


if __name__ == '__main__':
    n = 0
    for name, fn in list(globals().items()):
        if name.startswith('test_'):
            fn()
            n += 1
    print(f'OK ({n} tests)')
