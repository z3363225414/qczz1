#!/usr/bin/env bash
# 把分段成片拼回一整条（上传整条视频用）：画面无损拼接（-c copy），声音直接用全片的原始音轨（不拼各段自己的音频——
# 每段音频各自编码，各带一段 AAC 起始填充，拼起来每个接缝会有约 20 毫秒的空白、越往后音画越偏）。
#   tools/join_chapters.sh ep08-bedwars/out ep08-bedwars-1080p120 ep08-bedwars/out/ep08-bedwars-1080p120-完整.mp4
# MIX 默认是 <out 的上一级>/assets/audio/mix.m4a。测试：tools/test_split_chapters.sh
set -euo pipefail
DIR=${1:?usage: tools/join_chapters.sh <out-dir> <name> <dest.mp4>}; NAME=${2:?}; DEST=${3:?}
cd "$(dirname "$0")/.."
MIX=${MIX:-$(dirname "$DIR")/assets/audio/mix.m4a}
LIST=$(mktemp)
for f in $(ls "$DIR"/"$NAME"-第*段.mp4 | sort -V); do printf "file '%s'\n" "$(cd "$(dirname "$f")" && pwd)/$(basename "$f")" >> "$LIST"; done
# 两步：先只拼画面（各段文件里音频的起始填充会带偏容器时间，所以不和音轨一起拼），再按画面的实际时长配上整条音轨
TMPV=$(mktemp --suffix=.mp4)
ffmpeg -y -loglevel error -f concat -safe 0 -i "$LIST" -map 0:v -c copy "$TMPV"
VD=$(ffprobe -v error -select_streams v:0 -show_entries stream=duration -of csv=p=0 "$TMPV")
ffmpeg -y -loglevel error -i "$TMPV" -i "$MIX" -map 0:v -map 1:a -c copy -t "$VD" -movflags +faststart "$DEST"
rm -f "$LIST" "$TMPV"
echo "joined: $DEST"
