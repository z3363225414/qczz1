@echo off
chcp 65001 >nul
cd /d "%~dp0"
where ffmpeg >nul 2>nul || (echo 需要先装 ffmpeg：https://www.gyan.dev/ffmpeg/builds/ 下载后把 bin 目录加进 PATH，或者把 ffmpeg.exe 放到这个文件夹里。& pause & exit /b 1)
if exist _list.txt del _list.txt
if not exist "ep08-bedwars-1080p120-第1段.mp4" (echo 缺少 ep08-bedwars-1080p120-第1段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第1段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第2段.mp4" (echo 缺少 ep08-bedwars-1080p120-第2段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第2段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第3段.mp4" (echo 缺少 ep08-bedwars-1080p120-第3段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第3段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第4段.mp4" (echo 缺少 ep08-bedwars-1080p120-第4段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第4段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第5段.mp4" (echo 缺少 ep08-bedwars-1080p120-第5段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第5段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第6段.mp4" (echo 缺少 ep08-bedwars-1080p120-第6段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第6段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第7段.mp4" (echo 缺少 ep08-bedwars-1080p120-第7段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第7段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第8段.mp4" (echo 缺少 ep08-bedwars-1080p120-第8段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第8段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第9段.mp4" (echo 缺少 ep08-bedwars-1080p120-第9段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第9段.mp4'>>_list.txt
if not exist "ep08-bedwars-1080p120-第10段.mp4" (echo 缺少 ep08-bedwars-1080p120-第10段.mp4，请把 10 段都下载到这个文件夹。& pause & exit /b 1)
echo file 'ep08-bedwars-1080p120-第10段.mp4'>>_list.txt
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i _list.txt -c copy -movflags +faststart "ep08-bedwars-1080p120-完整.mp4"
del _list.txt
echo 完成：ep08-bedwars-1080p120-完整.mp4（字幕用 ep08-bedwars-1080p120-完整.srt）
pause
