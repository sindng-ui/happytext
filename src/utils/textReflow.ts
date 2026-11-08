// 스마트 문단 정돈 및 가독성 최적화 유틸리티

const CHAPTER_PATTERNS = [
  /^\s*---.*---\s*$/,
  /^\s*===.*===\s*$/,
  /^\s*제\s*[0-9一-十]+\s*[장권편절회].*$/,
  /^\s*\[\s*제?\s*[0-9一-十]+.*\]\s*$/,
  /^\s*프롤로그|에필로그|서문|후기|작가의\s*말\s*$/i,
  /^\s*[0-9]+(\s*장|\s*회|\s*권|\s*\.|\s*화)\s*.*$/
];

// 대화문 시작 문자 (전음 대화 <...>, 《...》 포함)
const DIALOGUE_STARTERS = ['"', "'", '“', '‘', '「', '『', '《', '<', '(', '[', '-'];
const SENTENCE_ENDERS = ['.', '!', '?', '…', '”', '’', '」', '』', '》', '>', ')', ']', '~'];
const KOREAN_PARTICLES = /^[을를이가은는에의로와과도만고자며면서따라]+/;

export function isChapterHeader(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  // 35자 이상의 긴 문장은 챕터가 아님
  if (trimmed.length > 35) return false;
  return CHAPTER_PATTERNS.some(pattern => pattern.test(trimmed));
}

export function isDialogue(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return DIALOGUE_STARTERS.some(ch => trimmed.startsWith(ch));
}

/**
 * 텍스트 원본을 읽기 좋은 자연스러운 단락(Paragraph) 배열로 재조합
 * - PC통신 80열 강제 줄바꿈(Hard wrap) 자동 복원
 * - 대화문, 시적 짧은 문장, 작가 의도 행간 100% 보존
 * - 한글 조사/어미 분절 시 자연스러운 결합
 * - 빈 줄 없는 초장문 텍스트의 문맥 보존 스마트 문단 분할 (가독성 극대화)
 */
export function reflowText(rawText: string): string[] {
  if (!rawText) return [];

  // 줄바꿈 통일 (\r\n -> \n)
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const rawParagraphs: string[] = [];

  let currentBuffer = '';
  let prevLineTrimmed = '';

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // 1. 빈 줄: 명백한 문단 구분
    if (!trimmed) {
      if (currentBuffer) {
        rawParagraphs.push(currentBuffer);
        currentBuffer = '';
      }
      prevLineTrimmed = '';
      continue;
    }

    // 2. 챕터/제목 표시
    if (isChapterHeader(trimmed)) {
      if (currentBuffer) {
        rawParagraphs.push(currentBuffer);
        currentBuffer = '';
      }
      rawParagraphs.push(trimmed);
      prevLineTrimmed = '';
      continue;
    }

    // 3. 대화문으로 시작하는 경우: 항상 새로운 독립 단락으로 시작
    if (isDialogue(trimmed)) {
      if (currentBuffer) {
        rawParagraphs.push(currentBuffer);
        currentBuffer = '';
      }
      currentBuffer = trimmed;
      prevLineTrimmed = trimmed;
      continue;
    }

    // 버퍼가 비어있으면 현재 줄로 시작
    if (!currentBuffer) {
      currentBuffer = trimmed;
      prevLineTrimmed = trimmed;
      continue;
    }

    // 4. 버퍼와 현재 줄의 결합 여부 판정 (Hard Wrap vs 의도적 개행/문맥 분리)
    const prevBufTrimmed = currentBuffer.trim();
    const lastChar = prevBufTrimmed[prevBufTrimmed.length - 1];
    const isEndingWithSentencePunctuation = SENTENCE_ENDERS.includes(lastChar);

    // a. 작가의 의도적 개행 (문장 종결 + 이전 원본 줄이 짧음)
    const isShortIntentionalLine = isEndingWithSentencePunctuation && prevLineTrimmed.length < 35;

    // b. 스마트 문맥 분할: 버퍼가 이미 120자 이상 누적된 상태에서 문장이 종결된 경우
    // 묵향 등에서 빈 줄 없이 줄바꿈만 있는 긴 서술 구간을 읽기 좋게 문단화
    const shouldBreakForReadability = isEndingWithSentencePunctuation && currentBuffer.length >= 120;

    if (isShortIntentionalLine || shouldBreakForReadability) {
      rawParagraphs.push(currentBuffer);
      currentBuffer = trimmed;
      prevLineTrimmed = trimmed;
      continue;
    }

    // c. 하드랩인 경우 (문장 중간에 잘린 것): 결합 처리
    const prevHadTrailingSpace = rawLine.endsWith(' ') || currentBuffer.endsWith(' ');
    const startsWithParticle = KOREAN_PARTICLES.test(trimmed);

    if (!prevHadTrailingSpace && startsWithParticle) {
      // 조사/어미가 잘린 경우: "반목" + "을 통해" -> "반목을 통해"
      currentBuffer += trimmed;
    } else {
      // 일반 단어 결합: 공백 하나로 자연스럽게 연결
      currentBuffer += ' ' + trimmed;
    }

    // d. 결합 후 버퍼가 240자 이상이 되었고 문장이 완결되었으면 즉시 문단 확정
    const currLastChar = currentBuffer[currentBuffer.length - 1];
    if (currentBuffer.length >= 240 && SENTENCE_ENDERS.includes(currLastChar)) {
      rawParagraphs.push(currentBuffer);
      currentBuffer = '';
      prevLineTrimmed = '';
      continue;
    }

    prevLineTrimmed = trimmed;
  }

  if (currentBuffer) {
    rawParagraphs.push(currentBuffer);
  }

  // 5. 후처리: 350자를 초과하는 초장문 서술 단락의 부드러운 문장 분할 (대화문은 제외)
  const finalParagraphs: string[] = [];
  for (const para of rawParagraphs) {
    if (para.length <= 350 || isDialogue(para) || isChapterHeader(para)) {
      finalParagraphs.push(para);
      continue;
    }

    // 문장 종결 부호 기준으로 분할
    const sentences = para.split(/(?<=[.?!~]|(?<=[”’」』》]))\s+/);
    let chunk = '';

    for (const s of sentences) {
      if (!chunk) {
        chunk = s;
      } else if (chunk.length + s.length + 1 > 260) {
        finalParagraphs.push(chunk);
        chunk = s;
      } else {
        chunk += ' ' + s;
      }
    }

    if (chunk) {
      finalParagraphs.push(chunk);
    }
  }

  return finalParagraphs;
}
