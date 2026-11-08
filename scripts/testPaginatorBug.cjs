const fs = require('fs');
const path = require('path');

// paginator.ts의 문장 쪼개기 로직 검증
function simulatePaginatorBug() {
  const availableHeight = 600; // 가용 높이 (예: 모바일 화면)
  const lineH = 28;
  const charsPerLine = 22; // 스마트폰 한 줄 글자 수
  const maxLinesPerPage = Math.floor(availableHeight / lineH); // 21줄
  const maxCharsPerPage = maxLinesPerPage * charsPerLine; // 약 460자

  console.log('페이지 당 대략 허용 글자 수:', maxCharsPerPage);

  // 2000자 단락 가상 생성
  const sentences = [];
  for (let s = 1; s <= 30; s++) {
    sentences.push(`이것은 ${s}번째 문장입니다. 소설의 내용이 계속해서 전개되며 검을 휘두르고 기를 운용합니다.`);
  }
  const hugePara = sentences.join(' ');
  console.log('거대 단락 총 길이:', hugePara.length, '자 (문장', sentences.length, '개)');

  // paginator.ts 원본 알고리즘:
  // 1) split sentences
  const splitSentences = hugePara.split(/(?<=[.?!~])\s+/);
  let part1 = '';
  let part2 = '';

  for (const s of splitSentences) {
    const testText = part1 ? part1 + ' ' + s : s;
    // testText 높이 측정 (글자수 기반 대략치)
    const testLines = Math.ceil(testText.length / charsPerLine);
    const testHeight = testLines * lineH;

    if (testHeight <= availableHeight) {
      part1 = testText;
    } else {
      part2 = splitSentences.slice(splitSentences.indexOf(s)).join(' ');
      break;
    }
  }

  console.log('part1 길이:', part1.length, '자');
  console.log('part2 길이:', part2.length, '자');

  // paginator.ts 원본의 결과:
  // pages.push([part1])
  // currentPageParas.push(part2)
  // 그리고 그 다음 단락 처리 시:
  // part2가 이미 availableHeight를 한참 넘지만 currentPageParas에 들어가서 다음 단락 차례 때
  // currentPageParas(즉 part2)가 통째로 1페이지로 들어감!
  console.log('문제 발생: part2(', part2.length, '자)는 한 페이지(', maxCharsPerPage, '자)를 훨씬 넘는데도 단 1페이지에 통째로 들어감!');
  console.log('이로 인해 화면에서 잘려서 안 보이는 분량:', part2.length - maxCharsPerPage, '자!');
  console.log('실제로는 약', Math.ceil(part2.length / maxCharsPerPage), '페이지 분량이 단 1페이지로 뭉개짐!');
}

simulatePaginatorBug();
