#!/usr/bin/env bash
# EP08 动作样片分段渲染（多会话加速）：用样片自己的时间轴（ep08-bedwars/reel/timeline.*）渲 [FROM, TO) 秒，
# 编成近无损的一段 mp4（CRF 10）提交推送到 main，主会话再把各段拼起来。
#   tools/reel_segment.sh 7.5 10.5
set -euo pipefail
FROM=${1:?from}; TO=${2:?to}
cd "$(dirname "$0")/.."
R=.superpowers/reelep; rm -rf "$R"; mkdir -p "$R/data"
for f in ep08-bedwars/*; do b=$(basename "$f"); [ "$b" = data ] || [ "$b" = out ] || ln -s "$PWD/$f" "$R/$b"; done
for f in ep08-bedwars/data/*; do ln -s "$PWD/$f" "$R/data/"; done
rm -f "$R/data/timeline.json" "$R/data/timeline.js"; cp ep08-bedwars/reel/timeline.json ep08-bedwars/reel/timeline.js "$R/data/"
node tools/render.mjs "$R" frames --fps 120 --workers ${WORKERS:-3} --from "$FROM" --to "$TO" 2>&1 | grep -v "GL Driver\|GPU stall"
F0=$(python3 -c "print(round($FROM*120))"); N=$(python3 -c "print(round($TO*120)-round($FROM*120))")
mkdir -p ep08-bedwars/out/reel/seg
OUT=ep08-bedwars/out/reel/seg/seg_$(printf %06d $F0).mp4
ffmpeg -y -loglevel error -framerate 120 -start_number $F0 -i "$R/out/frames/%06d.jpg" -frames:v $N -c:v libx264 -preset medium -crf 10 -pix_fmt yuv420p "$OUT"
git add -f "$OUT" && git commit -q -m "EP08 reel: segment ${FROM}s–${TO}s ($N frames)" ${GIT_TRAILERS:+-m "$GIT_TRAILERS"}
for d in 2 4 8 16; do git pull -q --rebase origin main && git push -q origin HEAD:main && break || sleep $d; done
echo "SEGMENT DONE $OUT"
