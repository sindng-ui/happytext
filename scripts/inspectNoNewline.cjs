const fs = require('fs');
const path = require('path');

const mukhyangDir = 'Z:/my/5_text/묵향';
const buf = fs.readFileSync(path.join(mukhyangDir, '묵향 03권.txt'));
const decoder = new TextDecoder('euc-kr');
const text = decoder.decode(buf);

const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
console.log('묵향 03권 원본 총 줄 수:', lines.length);

// 묵향 03권에서 연속으로 빈 줄 없이 길게 이어지는 구간 탐색
let continuousLines = [];
let maxContinuous = [];
for (const line of lines) {
  if (line.trim().length === 0) {
    if (continuousLines.length > maxContinuous.length) {
      maxContinuous = continuousLines;
    }
    continuousLines = [];
  } else {
    continuousLines.push(line);
  }
}

console.log('빈 줄 없이 가장 길게 이어진 원본 줄 수:', maxContinuous.length);
console.log('--- 샘플 10줄 ---');
console.log(maxContinuous.slice(0, 10).join('\n'));
