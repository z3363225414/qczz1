#!/usr/bin/env bash
# 把拼好的 120 帧全片按章节切成几段（每段 ≤ TARGET_MB，默认 85 MB），和封面放在同一个 out/ 里：
#   tools/split_chapters.sh ep07-rpgmaps
# 默认在每一关开始的地方切（见下面 CUTS）。切点是场景之间的硬切（一关开头的白闪），切开以后看不出来。
# 每段单独两遍编码（码率 = TARGET_MB × 8 ÷ 段长，封顶 25 Mbps），参数一致；拼回一整条用 tools/join_chapters.sh（画面无损拼接 + 整条原始音轨）。
# 音频从全片的 mix.m4a 按同样的时间切（先解码再编码，按采样精确切）。
# 测试：tools/test_split_chapters.sh
#   可覆盖：SRC（全片画面，默认 out/parts/full-video.mp4）、MIX、OUT、NAME、CUTS（切点秒数，空格分开）、DUR、TARGET_MB、FPS
set -euo pipefail
EP=${1:?usage: tools/split_chapters.sh <episode-dir>}
cd "$(dirname "$0")/.."
FPS=${FPS:-120}
SRC=${SRC:-$EP/out/parts/full-video.mp4}
MIX=${MIX:-$EP/assets/audio/mix.m4a}
OUT=${OUT:-$EP/out}
NAME=${NAME:-$EP-1080p120}
TARGET_MB=${TARGET_MB:-85}
DUR=${DUR:-$(python3 -c "import json; print(json.load(open('$EP/data/timeline.json'))['duration'])")}
# 切点：script.json 里 "chapters" 列出的场景 id，在这些场景开始的地方各切一刀（EP07 起按章节切，每段 40–70 秒，码率够高）
CUTS=${CUTS:-$(python3 -c "import json; t=json.load(open('$EP/data/timeline.json')); c=json.load(open('$EP/script.json', encoding='utf-8')).get('chapters', []); S={s['id']: s['start'] for s in t['scenes']}; print(' '.join(str(S[i]) for i in c))")}
mkdir -p "$OUT"
# 切点对齐到帧
read -r -a C <<< "$CUTS"
B=(0); for c in "${C[@]}"; do B+=("$(python3 -c "print(round(round($c * $FPS) / $FPS, 6))")"); done; B+=("$DUR")
TMP=$(mktemp -d)
for ((i = 0; i < ${#B[@]} - 1; i++)); do
  a=${B[$i]}; b=${B[$((i + 1))]}; n=$((i + 1))
  len=$(python3 -c "print($b - $a)")
  kbps=$(python3 -c "print(min(25000, int($TARGET_MB * 8 * 1000 / $len * 0.97 - 192)))")
  out="$OUT/$NAME-第${n}段.mp4"
  echo "part $n: ${a}s–${b}s (${len}s) → ${kbps} kbps → $out"
  # 画面：先跳到这一段的起点（输入端 -ss，转码时是帧精确的），只解码这一段，取整好 f1 − f0 帧；两遍编码
  f0=$(python3 -c "print(round($a * $FPS))"); f1=$(python3 -c "print(round($b * $FPS))")
  SEEK="-ss $(python3 -c "print(f'{$f0 / $FPS:.6f}')")"
  VF="setpts=N/($FPS*TB)"
  X264="-c:v libx264 -preset slow -b:v ${kbps}k -maxrate $((kbps * 2))k -bufsize $((kbps * 4))k -profile:v high -pix_fmt yuv420p -r $FPS -g $((FPS * 2)) -x264-params keyint=$((FPS * 2)):min-keyint=$FPS:scenecut=0"
  ffmpeg -y -loglevel error $SEEK -i "$SRC" -frames:v $((f1 - f0)) -vf "$VF" -an $X264 -pass 1 -passlogfile "$TMP/p$n" -f mp4 /dev/null
  ffmpeg -y -loglevel error $SEEK -i "$SRC" -frames:v $((f1 - f0)) -vf "$VF" -an $X264 -pass 2 -passlogfile "$TMP/p$n" "$TMP/v$n.mp4"
  # 声音：采样精确地切
  ffmpeg -y -loglevel error -i "$MIX" -af "atrim=start=$a:end=$b,asetpts=N/SR/TB" -c:a aac -b:a 192k "$TMP/a$n.m4a"
  ffmpeg -y -loglevel error -i "$TMP/v$n.mp4" -i "$TMP/a$n.m4a" -map 0:v -map 1:a -c copy -movflags +faststart "$out"
  echo "  $(du -m "$out" | cut -f1) MB"
done
rm -rf "$TMP"
# 换成"无缝"音轨（整条 mix 原样切开，几段直接首尾拼接也不会累积偏移）+ 每段一份自己的字幕（见 tools/chapter_audio.py；EP07 用户拼接时发现的问题）
python3 tools/chapter_audio.py "$EP"
echo "done"
