const fs = require('fs');
const path = require('path');

const SENTENCE_ENDERS = ['.', '!', '?', '…', '”', '’', '」', '』', '》', '>', ')', ']', '~'];
const KOREAN_PARTICLES = /^[을를이가은는에의로와과도만고자며면서따라]+/;
const DIALOGUE_STARTERS = ['"', "'", '“', '‘', '「', '『', '《', '<', '(', '[', '-'];

function isDialogue(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return DIALOGUE_STARTERS.some(ch => trimmed.startsWith(ch));
}

function smartReflow(lines, targetMaxChars = 220) {
  const paragraphs = [];
  let buffer = '';

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      if (buffer) {
        paragraphs.push(buffer);
        buffer = '';
      }
      continue;
    }

    if (isDialogue(trimmed)) {
      if (buffer) {
        paragraphs.push(buffer);
        buffer = '';
      }
      buffer = trimmed;
      continue;
    }

    if (!buffer) {
      buffer = trimmed;
      continue;
    }

    const lastChar = buffer[buffer.length - 1];
    const endsWithPunct = SENTENCE_ENDERS.includes(lastChar);

    if (endsWithPunct && (buffer.length >= 140 || lines[i - 1]?.trim().length < 32)) {
      paragraphs.push(buffer);
      buffer = trimmed;
      continue;
    }

    if (KOREAN_PARTICLES.test(trimmed)) {
      buffer += trimmed;
    } else {
      buffer += ' ' + trimmed;
    }

    const currLastChar = buffer[buffer.length - 1];
    if (buffer.length >= targetMaxChars && SENTENCE_ENDERS.includes(currLastChar)) {
      paragraphs.push(buffer);
      buffer = '';
    }
  }

  if (buffer) {
    paragraphs.push(buffer);
  }

  const finalParas = [];
  for (const para of paragraphs) {
    if (para.length <= 350 || isDialogue(para)) {
      finalParas.push(para);
      continue;
    }

    const sentences = para.split(/(?<=[.?!~])\s+/);
    let chunk = '';
    for (const s of sentences) {
      if (!chunk) {
        chunk = s;
      } else if (chunk.length + s.length + 1 > 280) {
        finalParas.push(chunk);
        chunk = s;
      } else {
        chunk += ' ' + s;
      }
    }
    if (chunk) {
      finalParas.push(chunk);
    }
  }

  return finalParas;
}

const mukhyangDir = 'Z:/my/5_text/묵향';
const buf = fs.readFileSync(path.join(mukhyangDir, '묵향 03권.txt'));
const decoder = new TextDecoder('euc-kr');
const text = decoder.decode(buf);
const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

const paras = smartReflow(lines);
const lengths = paras.map(p => p.length);
const maxLen = Math.max(...lengths);
const over500 = paras.filter(p => p.length > 500);

console.log('묵향 03권 스마트 리플로우 결과:');
console.log('총 단락 수:', paras.length);
console.log('최대 단락 길이:', maxLen);
console.log('500자 초과 단락 수:', over500.length);
console.log('\n--- 샘플 출력 ---');
for (let i = 200; i < 205; i++) {
  console.log(`[단락 ${i + 1}] (${paras[i].length}자)`);
  console.log(paras[i]);
  console.log('');
}
