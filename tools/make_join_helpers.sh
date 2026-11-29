#!/usr/bin/env bash
# 在 out/ 里放两个"双击就合并"的小脚本（Windows: 合并成整条.bat；Mac: 合并成整条.command），给从 GitHub 下载分段的人用。
# 分段的声音已经是"无缝"的（tools/chapter_audio.py：整条混音按切点原样切开），所以直接首尾拼接（-c copy）就和原片一样，不会错位。
#   tools/make_join_helpers.sh ep08-bedwars
set -euo pipefail
EP=${1:?usage: tools/make_join_helpers.sh <ep-dir>}
cd "$(dirname "$0")/.."
OUT="$EP/out"; NAME="$EP-1080p120"
N=$(ls "$OUT"/"$NAME"-第*段.mp4 | wc -l)
[ "$N" -gt 0 ] || { echo "no chapters in $OUT"; exit 1; }
# Windows：cmd 先切到 UTF-8 代码页再读后面的中文文件名
{
  printf '@echo off\r\nchcp 65001 >nul\r\ncd /d "%%~dp0"\r\n'
  printf 'where ffmpeg >nul 2>nul || (echo 需要先装 ffmpeg：https://www.gyan.dev/ffmpeg/builds/ 下载后把 bin 目录加进 PATH，或者把 ffmpeg.exe 放到这个文件夹里。& pause & exit /b 1)\r\n'
  printf 'if exist _list.txt del _list.txt\r\n'
  for i in $(seq 1 "$N"); do
    printf 'if not exist "%s-第%d段.mp4" (echo 缺少 %s-第%d段.mp4，请把 %d 段都下载到这个文件夹。& pause & exit /b 1)\r\n' "$NAME" "$i" "$NAME" "$i" "$N"
    printf "echo file '%s-第%d段.mp4'>>_list.txt\r\n" "$NAME" "$i"
  done
  printf 'ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i _list.txt -c copy -movflags +faststart "%s-完整.mp4"\r\n' "$NAME"
  printf 'del _list.txt\r\necho 完成：%s-完整.mp4（字幕用 %s-完整.srt）\r\npause\r\n' "$NAME" "$NAME"
} > "$OUT/合并成整条.bat"
# Mac / Linux：双击 .command（第一次可能要在"系统设置 → 隐私与安全性"里允许，或终端里 sh 它）
{
  echo '#!/bin/sh'
  echo 'cd "$(dirname "$0")" || exit 1'
  echo 'command -v ffmpeg >/dev/null || { echo "需要先装 ffmpeg（brew install ffmpeg）"; exit 1; }'
  echo ': > _list.txt'
  for i in $(seq 1 "$N"); do
    echo "[ -f '$NAME-第${i}段.mp4' ] || { echo '缺少 $NAME-第${i}段.mp4，请把 $N 段都下载到这个文件夹'; exit 1; }"
    echo "echo \"file '$NAME-第${i}段.mp4'\" >> _list.txt"
  done
  echo "ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i _list.txt -c copy -movflags +faststart '$NAME-完整.mp4' && rm -f _list.txt && echo '完成：$NAME-完整.mp4（字幕用 $NAME-完整.srt）'"
} > "$OUT/合并成整条.command"
chmod +x "$OUT/合并成整条.command"
echo "wrote $OUT/合并成整条.bat and 合并成整条.command ($N chapters)"
