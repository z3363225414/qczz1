#!/usr/bin/env python3
"""给按章节切好的成片换上"无缝"的音轨，再给每一段配一份自己的字幕。

问题（EP07 用户拼接时发现）：以前每段的声音是各自重新编码的 AAC，每段开头都带编码器的预滚、结尾补齐到整帧。
单独播放没问题，但把几段首尾直接拼起来（剪辑软件、ffmpeg concat），这些多出来的几十毫秒会一段一段累积：
EP07 拼到第 5 段时声音比画面晚了 0.16 秒，字幕（烧在画面里）和旁白就对不上了。
另外 out/ 里只有一份按整条算时间的 subtitles.srt，播放器给第 2–5 段自动加载它时整段错位。

做法：
  1. 声音：整条混音（mix.m4a，只编码过一次）按切点"原样"切开（-c:a copy，切在 AAC 帧边界上），
     每段换上自己那一截。拼起来就是原来那一整条，接缝处 0 毫秒；单独播放每段最多差半帧 AAC（≤ 11 毫秒）。画面不重新编码。
  2. 字幕：每段一份 <成片文件名>.srt，时间从这一段的 0 秒算起（播放器按同名自动配对）；整条的字幕改名为 <name>-完整.srt。

用法：python3 tools/chapter_audio.py ep07-rpgmaps [--check]
  切点：script.json 的 "chapters"（场景 id 列表）；没有的话用 EP07 的五道门（ctm、xianshan、undead、drehmal）。
  --check 只量、不改：直接首尾拼接后每个接缝的偏移、每段单独的偏移。
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 120


def bounds(ep):
    t = json.load(open(os.path.join(ROOT, ep, 'data', 'timeline.json'), encoding='utf-8'))
    s = json.load(open(os.path.join(ROOT, ep, 'script.json'), encoding='utf-8'))
    starts = {x['id']: x['start'] for x in t['scenes']}
    ids = s.get('chapters') or ['ctm', 'xianshan', 'undead', 'drehmal']
    # 和 split_chapters.sh 一样：切点对齐到帧
    return [0.0] + [round(round(starts[i] * FPS) / FPS, 6) for i in ids] + [t['duration']], t


def run(*a):
    subprocess.run(list(a), check=True)


def pcm(path, sr=16000):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(out, dtype=np.float32)


def lag_ms(x, at, ref, ref_at, sr=16000):
    """x 里 at 秒附近的声音，和参考 ref 里 ref_at 秒附近的声音差多少毫秒（正 = x 晚）。"""
    seg = ref[int((ref_at + 3) * sr):int((ref_at + 8) * sr)]
    win = x[int((at + 1) * sr):int((at + 10) * sr)]
    c = np.correlate(win, seg, 'valid')
    return ((at + 1) + int(np.argmax(c)) / sr - (at + 3)) * 1000


def srt_time(t):
    t = max(0.0, t)
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{int(s):02d},{int(round((s - int(s)) * 1000)) % 1000:03d}'


def main():
    ep = sys.argv[1]
    check = '--check' in sys.argv
    B, t = bounds(ep)
    out = os.path.join(ROOT, ep, 'out')
    name = f'{ep}-1080p120'
    chapters = [os.path.join(out, f'{name}-第{i + 1}段.mp4') for i in range(len(B) - 1)]
    mix = os.path.join(ROOT, ep, 'assets', 'audio', 'mix.m4a')
    tmp = tempfile.mkdtemp()
    try:
        if not check:
            for i, ch in enumerate(chapters):
                a, b = B[i], B[i + 1]
                aud = os.path.join(tmp, f'a{i}.m4a')
                run('ffmpeg', '-v', 'error', '-y', '-i', mix, '-ss', f'{a:.6f}', *(['-to', f'{b:.6f}'] if i < len(chapters) - 1 else []), '-c:a', 'copy', aud)
                new = os.path.join(tmp, f'c{i}.mp4')
                run('ffmpeg', '-v', 'error', '-y', '-i', ch, '-i', aud, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', new)
                shutil.move(new, ch)
                # 这一段的字幕（时间从 0 秒算起）：和这一段有重叠的句子都放进来，越界的部分截掉
                cues = [(max(a, l['start']) - a, min(b, l['end']) - a, l['sub']) for l in t['lines'] if l['end'] > a and l['start'] < b]
                with open(ch[:-4] + '.srt', 'w', encoding='utf-8') as f:
                    for k, (s0, s1, txt) in enumerate(cues, 1):
                        f.write(f'{k}\n{srt_time(s0)} --> {srt_time(s1)}\n{txt}\n\n')
                print(f'chapter {i + 1}: {a:.3f}–{b:.3f}s, audio copied from mix, {len(cues)} subtitle cues')
            full = os.path.join(out, 'subtitles.srt')
            if os.path.exists(full):
                os.replace(full, os.path.join(out, f'{name}-完整.srt'))
                print(f'subtitles.srt → {name}-完整.srt（只配拼好的整条用）')
        # 检查：直接首尾拼接（最常见的拼法）以后每个接缝的偏移，和每段单独的偏移
        lst = os.path.join(tmp, 'list.txt')
        with open(lst, 'w', encoding='utf-8') as f:
            f.writelines(f"file '{c.replace(chr(92), '/')}'\n" for c in chapters)
        joined = os.path.join(tmp, 'joined.mp4')
        run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', joined)
        ref, j = pcm(mix), pcm(joined)
        worst = 0
        for a in B[1:-1] + [B[-1] - 15]:
            d = lag_ms(j, a, ref, a); worst = max(worst, abs(d))
            print(f'  joined, at {a:7.2f}s: {d:+.0f} ms')
        for i, ch in enumerate(chapters):
            d = lag_ms(pcm(ch), 0.0, ref, B[i]); worst = max(worst, abs(d))
            print(f'  chapter {i + 1} alone: {d:+.0f} ms')
        # 单独播放时最多差一个 AAC 帧（1024/48000 ≈ 21 毫秒，切在帧边界上），听不出来；拼接后的接缝应该是 0
        print(f'worst offset {worst:.0f} ms', 'OK' if worst <= 22 else 'FAIL (> 22 ms)')
        sys.exit(0 if worst <= 22 else 1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    main()
