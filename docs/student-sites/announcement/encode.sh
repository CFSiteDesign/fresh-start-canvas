#!/bin/bash
# Phone-ready versions of Owen's video: the announcement story (9:16), the announcement post (4:5), and the plain video.
set -euo pipefail
cd "$1"
ENC=(-c:v libx264 -profile:v high -preset slow -crf 23 -maxrate 3500k -bufsize 7000k -r 25 -pix_fmt yuv420p -c:a aac -b:a 128k -ac 2 -movflags +faststart)
ffmpeg -v error -y -framerate 25 -loop 1 -i frames/story.png -i src/owen-allin-indo.mov -filter_complex "[1:v]scale=1080:778:flags=lanczos[v];[0:v][v]overlay=0:571:shortest=1[out]" -map "[out]" -map 1:a "${ENC[@]}" -shortest out/mad-monkey-ambassador-story.mp4
ffmpeg -v error -y -framerate 25 -loop 1 -i frames/post.png -i src/owen-allin-indo.mov -filter_complex "[1:v]scale=1080:778:flags=lanczos[v];[0:v][v]overlay=0:286:shortest=1[out]" -map "[out]" -map 1:a "${ENC[@]}" -shortest out/mad-monkey-ambassador-post.mp4
ffmpeg -v error -y -i src/owen-allin-indo.mov -vf "scale=1080:778:flags=lanczos" -map 0:v -map 0:a "${ENC[@]}" out/mad-monkey-trip-video.mp4
for f in out/*.mp4; do
  printf "%s  " "$(basename "$f")"
  ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size -of csv=p=0 "$f" | tr '\n' ' '
  echo
done
