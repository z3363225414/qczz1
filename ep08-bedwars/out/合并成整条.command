#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v ffmpeg >/dev/null || { echo "需要先装 ffmpeg（brew install ffmpeg）"; exit 1; }
: > _list.txt
[ -f 'ep08-bedwars-1080p120-第1段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第1段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第1段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第2段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第2段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第2段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第3段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第3段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第3段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第4段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第4段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第4段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第5段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第5段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第5段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第6段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第6段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第6段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第7段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第7段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第7段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第8段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第8段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第8段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第9段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第9段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第9段.mp4'" >> _list.txt
[ -f 'ep08-bedwars-1080p120-第10段.mp4' ] || { echo '缺少 ep08-bedwars-1080p120-第10段.mp4，请把 10 段都下载到这个文件夹'; exit 1; }
echo "file 'ep08-bedwars-1080p120-第10段.mp4'" >> _list.txt
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i _list.txt -c copy -movflags +faststart 'ep08-bedwars-1080p120-完整.mp4' && rm -f _list.txt && echo '完成：ep08-bedwars-1080p120-完整.mp4（字幕用 ep08-bedwars-1080p120-完整.srt）'
