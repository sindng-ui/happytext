const fs = require('fs');
const path = require('path');

const mukhyangDir = 'Z:/my/5_text/묵향';
const files = fs.readdirSync(mukhyangDir).filter(f => f.endsWith('.txt')).sort();

console.log('총 파일 개수:', files.length);

const CHAPTER_PATTERNS = [
  /^\s*---.*---\s*$/,
  /^\s*===.*===\s*$/,
  /^\s*제\s*[0-9一-十]+\s*[장권편절회].*$/,
  /^\s*\[\s*제?\s*[0-9一-十]+.*\]\s*$/,
  /^\s*프롤로그|에필로그|서문|후기|작가의\s*말\s*$/i,
  /^\s*[0-9]+(\s*장|\s*회|\s*권|\s*\.|\s*화)\s*.*$/
];
const DIALOGUE_STARTERS = ['"', "'", '“', '‘', '「', '『', '《', '<', '(', '[', '-'];
const SENTENCE_ENDERS = ['.', '!', '?', '…', '”', '’', '」', '』', '》', '>', ')', ']', '~'];
const KOREAN_PARTICLES = /^[을를이가은는에의로와과도만고자며면서따라]+/;

function isChapterHeader(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 35) return false;
  return CHAPTER_PATTERNS.some(p => p.test(trimmed));
}

function isDialogue(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return DIALOGUE_STARTERS.some(ch => trimmed.startsWith(ch));
}

function reflowText(rawText) {
  if (!rawText) return [];
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const paragraphs = [];
  let currentBuffer = '';

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      if (currentBuffer) {
        paragraphs.push(currentBuffer);
        currentBuffer = '';
      }
      continue;
    }

    if (isChapterHeader(trimmed)) {
      if (currentBuffer) {
        paragraphs.push(currentBuffer);
        currentBuffer = '';
      }
      paragraphs.push(trimmed);
      continue;
    }

    if (isDialogue(trimmed)) {
      if (currentBuffer) {
        paragraphs.push(currentBuffer);
        currentBuffer = '';
      }
      currentBuffer = trimmed;
      continue;
    }

    if (!currentBuffer) {
      currentBuffer = trimmed;
      continue;
    }

    const prevTrimmed = currentBuffer.trim();
    const lastChar = prevTrimmed[prevTrimmed.length - 1];
    const isEndingWithSentencePunctuation = SENTENCE_ENDERS.includes(lastChar);
    const isShortIntentionalLine = isEndingWithSentencePunctuation && prevTrimmed.length < 32;

    if (isShortIntentionalLine) {
      paragraphs.push(currentBuffer);
      currentBuffer = trimmed;
      continue;
    }

    const prevHadTrailingSpace = rawLine.endsWith(' ') || currentBuffer.endsWith(' ');
    const startsWithParticle = KOREAR_PARTICLES_REGEX(trimmed);

    if (!prevHadTrailingSpace && startsWithParticle) {
      currentBuffer += trimmed;
    } else {
      currentBuffer += ' ' + trimmed;
    }
  }

  if (currentBuffer) {
    paragraphs.push(currentBuffer);
  }
  return paragraphs;
}

function KOREAR_PARTICLES_REGEX(trimmed) {
  return KOREAN_PARTICLES.test(trimmed);
}

for (const file of files.slice(0, 5)) {
  const buf = fs.readFileSync(path.join(mukhyangDir, file));
  const decoder = new TextDecoder('euc-kr');
  const text = decoder.decode(buf);
  const paras = reflowText(text);
  const lengths = paras.map(p => p.length);
  const maxLen = Math.max(...lengths);
  const hugeParas = paras.filter(p => p.length > 1000);
  const superHuge = paras.filter(p => p.length > 2500);
  console.log(`${file} -> 단락: ${paras.length}개, 최대길이: ${maxLen}자, >1000자: ${hugeParas.length}개, >2500자: ${superHuge.length}개`);
}
