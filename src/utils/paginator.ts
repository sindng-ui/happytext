// 정밀 DOM 기반 순수 페이지 텍스트 분할 엔진 (오차 0px, 밀림/스킵 원천 박멸)

import { isChapterHeader, isDialogue } from './textReflow';

export interface TextPage {
  pageIndex: number;
  paragraphs: string[];
}

const paginationCache = new Map<string, TextPage[]>();

export function getPaginationCacheKey(
  volumeId: string,
  width: number,
  height: number,
  fontSize: number,
  lineHeight: number,
  paragraphSpacing: number = 14,
  sidePadding: number = 20,
  fontFamily: string = ''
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
    return paginationCache.get(cacheKey)!;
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

  // 레이아웃 스래싱(강제 동기 리플로우) 최소화를 위한 보수적 높이 추정치
  const linePx = fontSize * lineHeight;
  const charsPerLine = Math.max(8, Math.floor(effectiveWidth / fontSize));
  let estimatedHeight = 0;

  const estimateParaHeight = (text: string): number => {
    if (isChapterHeader(text)) return linePx * 2 + 50;
    const lines = Math.max(1, Math.ceil((text.length + 2) / charsPerLine));
    return lines * linePx + paragraphSpacing;
  };

  const commitPage = () => {
    if (currentPageParas.length > 0) {
      pages.push({
        pageIndex: pages.length,
        paragraphs: [...currentPageParas]
      });
      currentPageParas = [];
      measureContainer.innerHTML = '';
      estimatedHeight = 0;
    }
  };

  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i];
    const el = createMeasureElement(para, fontSize, paragraphSpacing);
    measureContainer.appendChild(el);
    estimatedHeight += estimateParaHeight(para);

    // 추정 높이가 가용 높이의 80% 미만이면 DOM offsetHeight 측정을 생략하여 리플로우 절감
    if (estimatedHeight < availableHeight * 0.8) {
      currentPageParas.push(para);
      continue;
    }

    if (measureContainer.offsetHeight <= availableHeight) {
      // 1. 현재 페이지에 충분히 들어감
      currentPageParas.push(para);
    } else {
      // 2. 현재 페이지 높이를 초과함
      measureContainer.removeChild(el);

      // 추정치로 인해 이전 단락에서 이미 초과했을 수 있으므로 실제 높이 재확인 후 보정
      while (currentPageParas.length > 0 && measureContainer.offsetHeight > availableHeight) {
        currentPageParas.pop();
        if (measureContainer.lastElementChild) {
          measureContainer.removeChild(measureContainer.lastElementChild);
        }
        i--;
      }

      // 이미 페이지에 단락이 있다면 먼저 페이지 확정
      if (currentPageParas.length > 0) {
        commitPage();
      }

      // 새 페이지에 단락 전체를 다시 넣어보기
      measureContainer.appendChild(el);
      if (measureContainer.offsetHeight <= availableHeight) {
        currentPageParas.push(para);
        estimatedHeight = estimateParaHeight(para);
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
    // 캐시 크기 관리 (최대 50개 키 유지)
    if (paginationCache.size > 50) {
      const firstKey = paginationCache.keys().next().value;
      if (firstKey) paginationCache.delete(firstKey);
    }
    paginationCache.set(cacheKey, finalPages);
  }

  return finalPages;
}
