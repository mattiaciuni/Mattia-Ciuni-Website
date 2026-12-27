#!/bin/bash
cd "/c/Users/Mattia Ciuni/Desktop/Mattia Ciuni/repo"
export CHROMIUM_PATH="/c/Users/Mattia Ciuni/AppData/Local/ms-playwright/chromium-1259/chrome-win64/chrome.exe"
rm -f MIND_BENCHMARK_RESULTS.json
for i in $(seq 0 149); do
  node scripts/run-benchmarks.cjs $i >> /tmp/bench.log 2>&1
  if [ $? -ne 0 ]; then echo "CRASH at $i" >> /tmp/bench.log; fi
done
echo "ALL DONE" >> /tmp/bench.log