#!/usr/bin/env bash
# 시점마다: 작업 폴더(C:\dev\repick-tl\w)를 그때 코드로 바꾸기 → 빌드 → 켜기 → 찍기 → 끄기
# 패키지(node_modules)는 지금 것을 그대로 써요 (그동안 패키지는 더해지기만 했어요).
# 쓰는 법: bash run-all.sh [시점 id ...]  (없으면 전부)
set -u
W=/c/dev/repick-tl/w
LOG=/c/dev/repick-tl
OUT=/c/dev/repick-portfolio/timelapse/shots
TOOLS=/c/dev/repick-portfolio/tools
MS=C:/dev/repick-portfolio/tools/milestones.json
PORT=3200
mkdir -p "$OUT"
ids=("$@")
if [ ${#ids[@]} -eq 0 ]; then ids=($(node -e "console.log(require('$MS').map(m=>m.id).join(' '))")); fi
for id in "${ids[@]}"; do
  sha=$(node -e "console.log(require('$MS').find(m=>m.id==='$id').sha)")
  echo "=== $id $sha ==="
  if [ -f "$OUT/$id/shots.json" ]; then echo "이미 찍음 — 건너뜀"; continue; fi
  git -C "$W" checkout -q --force --detach "$sha" && git -C "$W" clean -qfd -e node_modules || { echo "꺼내기 실패"; continue; }
  rm -rf "$W/.next"
  (cd "$W" && { [ ! -f scripts/build-decor.mjs ] || node scripts/build-decor.mjs >/dev/null 2>&1; } && node node_modules/next/dist/bin/next build > "$LOG/$id-build.log" 2>&1) || { echo "빌드 실패 — $LOG/$id-build.log"; tail -5 "$LOG/$id-build.log"; continue; }
  (cd "$W" && node node_modules/next/dist/bin/next start -p $PORT > "$LOG/$id-start.log" 2>&1) &
  for i in $(seq 1 60); do curl -s -o /dev/null "http://localhost:$PORT/" && break; sleep 1; done
  node "$TOOLS/shoot.mjs" "http://localhost:$PORT" "$(cygpath -w "$OUT/$id")" "$id" || echo "찍기 실패"
  pid=$(netstat -ano | grep ":$PORT .*LISTENING" | awk '{print $5}' | head -1)
  [ -n "$pid" ] && taskkill //PID "$pid" //F //T >/dev/null 2>&1
  sleep 2
done
echo "=== 끝 ==="
