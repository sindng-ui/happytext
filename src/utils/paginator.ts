// 정밀 DOM 기반 순수 페이지 텍스트 분할 엔진 (오차 0px, 밀림/스킵 원천 박멸)

import { isChapterHeader, isDialogue } from './textReflow';

export interface TextPage {
  pageIndex: number;
  paragraphs: string[];
}

const paginationCache = new Map<string, TextPage[]>();

const MAX_CACHE_ENTRIES = 10;

export function getPaginationCacheKey(
  volumeId: string,
  width: number,
  height: number,
  fontSize: number,
  lineHeight: number,
  paragraphSpacing: number = 14,
  sidePadding: number = 20,
  fontFamily: string = 'sans'
): string {
  return `${volumeId}_${Math.round(width)}_${Math.round(height)}_${fontSize}_${lineHeight}_${paragraphSpacing}_${sidePadding}_${fontFamily}`;
}

export function clearPaginationCache(): void {
  paginationCache.clear();
}

/**
 * 긴 단락을 문장 종결 부호 기준으로 분할
 */
function splitIntoSentences(para: string): string[] {
  const parts = para.split(/(?<=[.?!~]|(?<=[”’」』》]))\s+/);
  return parts.filter(p => p.length > 0);
}

/**
 * 측정용 DOM 엘리먼트 생성 헬퍼
 */
function createMeasureElement(
  text: string,
  fontSize: number,
  paragraphSpacing: number
): HTMLElement {
  const isChap = isChapterHeader(text);
  const isDial = isDialogue(text);

  if (isChap) {
    const el = document.createElement('div');
    el.style.fontSize = `${Math.round(fontSize * 1.25)}px`;
    el.style.fontWeight = '700';
    el.style.margin = '32px 0 18px';
    el.style.padding = '10px 0';
    el.style.textAlign = 'center';
    el.style.borderTop = '1px solid transparent';
    el.style.borderBottom = '1px solid transparent';
    el.style.letterSpacing = '0.04em';
    el.textContent = text;
    return el;
  }

  const p = document.createElement('p');
  p.style.marginBottom = `${paragraphSpacing}px`;
  p.style.textIndent = isDial ? '0' : '1em';
  p.textContent = text;
  return p;
}

/**
 * 주어진 본문 단락들을 현재 화면 크기에 맞게 정확히 1페이지 단위로 분할
 * - 다중 페이지 초과 단락 완벽 루프 분할 (스킵 현상 원천 차단)
 * - maxWidth 680px 및 패딩 100% 동기화
 */
export function paginateText(
  paragraphs: string[],
  width: number,
  height: number,
  fontSize: number,
  lineHeight: number,
  sidePadding: number,
  fontFamily: string,
  paragraphSpacing: number = 14,
  cacheKey?: string
): TextPage[] {
  if (!paragraphs || paragraphs.length === 0 || width <= 0 || height <= 0) {
    return [{ pageIndex: 0, paragraphs: [] }];
  }

  if (cacheKey && paginationCache.has(cacheKey)) {
    const cached = paginationCache.get(cacheKey)!;
    // LRU: 최근 사용 항목을 맨 뒤로 이동
    paginationCache.delete(cacheKey);
    paginationCache.set(cacheKey, cached);
    return cached;
  }

  // ReaderContent.tsx의 maxWidth (680px)와 실제 패딩을 일치시킴
  const maxContentWidth = 680;
  const effectiveWidth = Math.min(maxContentWidth, Math.max(100, width - sidePadding * 2));

  // 브라우저 DOM 측정용 오프스크린 샌드박스 엘리먼트 생성
  const measureContainer = document.createElement('div');
  measureContainer.style.position = 'fixed';
  measureContainer.style.left = '-9999px';
  measureContainer.style.top = '-9999px';
  measureContainer.style.width = `${effectiveWidth}px`;
  measureContainer.style.visibility = 'hidden';
  measureContainer.style.fontSize = `${fontSize}px`;
  measureContainer.style.lineHeight = `${lineHeight}`;
  measureContainer.style.fontFamily = fontFamily;
  measureContainer.style.wordBreak = 'keep-all';
  measureContainer.style.overflowWrap = 'break-word';
  measureContainer.style.letterSpacing = '-0.02em';
  measureContainer.style.boxSizing = 'border-box';
  document.body.appendChild(measureContainer);

  const availableHeight = height;
  const pages: TextPage[] = [];
  let currentPageParas: string[] = [];

  const commitPage = () => {
    if (currentPageParas.length > 0) {
      pages.push({
        pageIndex: pages.length,
        paragraphs: [...currentPageParas]
      });
      currentPageParas = [];
      measureContainer.innerHTML = '';
    }
  };

  const BATCH_SIZE = 5;
  let i = 0;
  while (i < paragraphs.length) {
    // 배치 측정: 여러 문단을 DocumentFragment로 한 번에 추가해 Forced Reflow 횟수 감소
    if (i + BATCH_SIZE <= paragraphs.length) {
      const frag = document.createDocumentFragment();
      const batchEls: HTMLElement[] = [];
      for (let b = 0; b < BATCH_SIZE; b++) {
        const el = createMeasureElement(paragraphs[i + b], fontSize, paragraphSpacing);
        batchEls.push(el);
        frag.appendChild(el);
      }
      measureContainer.appendChild(frag);

      if (measureContainer.offsetHeight <= availableHeight) {
        for (let b = 0; b < BATCH_SIZE; b++) {
          currentPageParas.push(paragraphs[i + b]);
        }
        i += BATCH_SIZE;
        continue;
      }

      // 배치 초과 시 롤백 후 개별 문단 정밀 측정으로 폴백
      for (let b = 0; b < BATCH_SIZE; b++) {
        measureContainer.removeChild(batchEls[b]);
      }
    }

    const para = paragraphs[i];
    i++;
    const el = createMeasureElement(para, fontSize, paragraphSpacing);
    measureContainer.appendChild(el);

    if (measureContainer.offsetHeight <= availableHeight) {
      // 1. 현재 페이지에 충분히 들어감
      currentPageParas.push(para);
    } else {
      // 2. 현재 페이지 높이를 초과함
      measureContainer.removeChild(el);

      // 이미 페이지에 단락이 있다면 먼저 페이지 확정
      if (currentPageParas.length > 0) {
        commitPage();
      }

      // 새 페이지에 단락 전체를 다시 넣어보기
      measureContainer.appendChild(el);
      if (measureContainer.offsetHeight <= availableHeight) {
        currentPageParas.push(para);
      } else {
        // 3. 빈 페이지 하나조차 초과할 정도로 거대한 단락인 경우:
        // 문장 단위로 쪼개어 여러 페이지에 걸쳐 완벽하게 분할 (0% 누락)
        measureContainer.removeChild(el);

        const sentences = splitIntoSentences(para);
        if (sentences.length === 0) {
          sentences.push(para);
        }

        let sIndex = 0;
        while (sIndex < sentences.length) {
          let testChunk = '';
          let lastValidChunk = '';
          let count = 0;

          while (sIndex + count < sentences.length) {
            const nextSentence = sentences[sIndex + count];
            const candidate = testChunk ? `${testChunk} ${nextSentence}` : nextSentence;

            const tempEl = createMeasureElement(candidate, fontSize, paragraphSpacing);
            measureContainer.appendChild(tempEl);

            if (measureContainer.offsetHeight <= availableHeight) {
              lastValidChunk = candidate;
              testChunk = candidate;
              measureContainer.removeChild(tempEl);
              count++;
            } else {
              measureContainer.removeChild(tempEl);
              break;
            }
          }

          if (count > 0 && lastValidChunk) {
            // 들어갈 수 있는 문장들을 채움
            currentPageParas.push(lastValidChunk);
            sIndex += count;

            if (sIndex < sentences.length) {
              // 아직 남은 문장이 있다면 현재 페이지 확정 후 다음 페이지로 넘김
              commitPage();
            } else {
              // 모든 문장을 다 채웠으면 현재 페이지에 엘리먼트 유지하여 다음 단락 측정 준비
              const validEl = createMeasureElement(lastValidChunk, fontSize, paragraphSpacing);
              measureContainer.appendChild(validEl);
            }
          } else {
            // 단 한 문장조차 1페이지 높이를 초과하는 극단적 경우: 글자 단위로 분할
            const hugeSentence = sentences[sIndex];
            let charLow = 1;
            let charHigh = hugeSentence.length;
            let bestCharCount = 1;

            while (charLow <= charHigh) {
              const mid = Math.floor((charLow + charHigh) / 2);
              const subText = hugeSentence.slice(0, mid);
              const testEl = createMeasureElement(subText, fontSize, paragraphSpacing);
              measureContainer.appendChild(testEl);

              if (measureContainer.offsetHeight <= availableHeight) {
                bestCharCount = mid;
                charLow = mid + 1;
              } else {
                charHigh = mid - 1;
              }
              measureContainer.removeChild(testEl);
            }

            const fittingText = hugeSentence.slice(0, bestCharCount);
            const remainingText = hugeSentence.slice(bestCharCount).trim();

            currentPageParas.push(fittingText);
            commitPage();

            if (remainingText) {
              sentences[sIndex] = remainingText;
            } else {
              sIndex++;
            }
          }
        }
      }
    }
  }

  // 마지막 남은 단락들 최종 페이지 추가
  commitPage();

  document.body.removeChild(measureContainer);

  const finalPages = pages.length > 0 ? pages : [{ pageIndex: 0, paragraphs: [] }];
  if (cacheKey) {
    // LRU 캐시 크기 관리
    if (paginationCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = paginationCache.keys().next().value;
      if (firstKey) paginationCache.delete(firstKey);
    }
    paginationCache.set(cacheKey, finalPages);
  }

  return finalPages;
}
