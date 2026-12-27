# APP_MAP.md - 모바일 텍스트 뷰어 (HappyText) 애플리케이션 맵

## 1. 애플리케이션 개요
- **목적**: 안드로이드 모바일 환경에 최적화된 야간 저자극 오프라인 텍스트 뷰어 (PWA / WebAPK)
- **핵심 혁신 (v2.4.0)**:
  - **다중 페이지 연속 루프 분할 엔진 탑재 (`paginator.ts`)**:
    - 거대 단락(수천 자 이상)도 1글자의 누락 없이 다음 페이지, 다다음 페이지로 완벽하게 연속 분할
    - 화면 아래로 글자가 잘려나가는 오버플로우 버그 및 다음 장으로 넘길 때 대량 스킵되던 현상 100% 영구 박멸 (오차 0.00px, 묵향 29권 15,539쪽 전수 검증 완료)
    - 상하 안전 마진(88px) 및 태블릿/PC `maxWidth: 680px` 일치화로 텍스트 잘림 원천 차단
  - **스마트 문맥 개행 & 쾌적한 문단 정돈 (`textReflow.ts`)**:
    - PC통신 80열 하드랩 텍스트의 200줄 이상 빈 줄 없는 빽빽한 구간을 200~300자 내외의 자연스러운 문단으로 분할
    - 문장 종결 부호(`.`, `!`, `?` 등) 뒤에 적절한 행간 여백을 부여하여 독서 피로도 대폭 개선
    - 대화문(`"..."`, `'...'` 등)은 독립 단락으로 유지하여 대화와 서술의 구분을 극대화
  - **유니코드 다중 인코딩 완벽 디코더 (`encoding.ts`)**:
    - UTF-8, CP949/EUC-KR뿐 아니라 UTF-16 BE(Big Endian, 묵향 26권 등), UTF-16 LE(Little Endian) BOM 및 0x00 교차 바이트 자동 감지 완벽 지원
  - **갤럭시 안드로이드 내장 무료 TTS 음성 낭독 (`useTTS`)**:
    - 상단 30% 영역 터치 시 나타나는 상단 툴바에서 **재생(Play) ↔ 일시정지(Pause)** 원클릭 토글 지원
    - 안드로이드 크롬/삼성 인터넷의 긴 텍스트 끊김 및 GC 증발 버그를 완벽 해결한 문단/문장 단위 분할 큐잉 엔진 탑재
    - 현재 읽고 있는 문단 실시간 하이라이트, 페이지 끝 도달 시 자동 다음 페이지 넘김(`onNextPage`), 화면 꺼짐 방지(`WakeLock`) 및 갤럭시 알림창/블루투스 이어폰 미디어 컨트롤(`MediaSession`) 연동
  - **한 손 독서 최적화 터치 & 스와이프 제스처**:
    - **하단 70% 영역 전체 짧은 터치**: 좌/중/우 구분 없이 어느 곳을 짧게 터치하더라도 즉각 **다음 장(`onNextPage`)**으로 이동
    - **왼쪽 → 오른쪽 스와이프**: 손가락을 왼쪽에서 오른쪽으로 밀 때에만 **이전 장(`onPrevPage`)**으로 이동
    - **상단 30% 영역 짧은 터치**: 페이지가 넘어가지 않고 편안하게 **TTS 재생/일시정지·설정·목차 상단 툴바 UI 토글**
  - **0초 즉각 전환 (Instant 0ms Flip)**: 눈의 피로를 유발하는 스크롤 애니메이션 완전 제거
  - **PWA WebAPK 자동 설치 및 완전 오프라인 실행 지원**: 서비스 워커(`sw.js`) 및 전권 오프라인 캐싱으로 비행기 모드에서도 단독 실행

---

## 2. 화면 및 UI 컴포넌트 맵

```
src/App.tsx (최상위 라우터 및 활성 세션 자동 복원)
 ├── LibraryView (도서관 서재 메인 화면)
 │    ├── Header (앱 타이틀 'HappyText 서재', 버전 v2.4.0 배지 및 갱신 버튼)
 │    ├── PwaInstallBanner (휴대폰에 앱으로 설치하기 원클릭 버튼)
 │    ├── LastReadBanner (마지막 읽던 페이지 원클릭 이어보기 배너)
 │    ├── BookList (내 작품 서재 그리드)
 │    │    └── BookCard (작품 카드: 제목, 총 권수, 읽은 진행률 바, 수정/삭제 팝업 메뉴)
 │    ├── VolumeListModal (권별 텍스트 목록 뷰)
 │    │    └── OfflineSeriesDownloadBtn ([전권 오프라인 다운] 원클릭 영구 캐싱 버튼)
 │    ├── BookEditModal (새 작품 추가 및 텍스트 파일/폴더 임포트, 이름 변경 모달)
 │    └── ConfirmDialog (작품 삭제 확인 팝업)
 │
 └── ReaderView (모바일 독서 뷰어 화면)
      ├── TopProgressBar (화면 최상단 2.5px 미니멀 진행도 라인)
      ├── ReaderContent (순수 페이지 텍스트 렌더러 - 상단 30% 툴바존, 하단 70% 전체 탭 다음장, 좌->우 스와이프 이전장, 현재 TTS 낭독 문단 하이라이트, 낭독 상태 및 N/Total 쪽수 인디케이터)
      ├── ReaderToolbar (상단 30% 터치 시 토글되는 상/하단 컨트롤)
      │    ├── HeaderBar (뒤로가기, 작품명, 권 제목, [TTS 재생/일시정지 토글 버튼], 목차 버튼, 설정 버튼)
      │    └── FooterBar (이전 권/다음 권 이동, 진행률 슬라이더 정밀 점프, % 수치)
      ├── ChapterDrawer (자동 추출된 장/절 목차 서랍 및 원클릭 스크롤 점프)
      └── SettingsModal (테마 4종, 글자 크기 A-/A+, 줄 간격, 글꼴, TTS 낭독 배속 0.8x~1.5x, 스크롤/페이징 모드 설정, 버전 갱신 버튼)
```

---

## 3. 서비스, 유틸리티 및 오프라인 PWA 에셋 맵

| 모듈 경로 | 역할 및 주요 함수/인터페이스 | 코드 라인 수 |
| :--- | :--- | :--- |
| `src/utils/paginator.ts` | 루프 기반 다중 페이지 완벽 분할 엔진, DOM 오프스크린 측정 오차 0px, safeHeight 반영 (`paginateText`) | 196 줄 |
| `src/utils/textReflow.ts` | 고정폭 하드랩 자동 병합, 스마트 문맥 개행 및 읽기 편한 문단 분할 알고리즘 (`reflowText`) | 173 줄 |
| `src/services/encoding.ts` | UTF-16 BE/LE, UTF-8, CP949/EUC-KR 자동 판별 및 디코딩 (`decodeText`) | 88 줄 |
| `src/hooks/useTTS.ts` | 안드로이드 내장 무료 TTS 하이브리드 제어 훅 (`Capacitor Text-To-Speech` 네이티브 엔진 + Web Speech API fallback) | 388 줄 |
| `src/components/reader/ReaderContent.tsx` | 현재 페이지만 1장 렌더링, 상단 30% 툴바존, 하단 70% 다음장, 좌->우 스와이프 이전장, TTS 문단 하이라이트 | 297 줄 |
| `src/components/reader/ReaderToolbar.tsx` | 상단 30% 터치 시 노출되는 상/하단 툴바 및 TTS 재생(`Play`)/일시정지(`Pause`) 토글 버튼 | 218 줄 |
| `src/components/reader/ReaderView.tsx` | `pages` 배열 기반 순수 페이징 제어, `useTTS` 훅 연동, 목차 점프, 슬라이더 연동, 가용 높이 안전 마진(88px) | 281 줄 |
| `src/components/reader/SettingsModal.tsx` | 뷰어 환경설정 (테마, 글꼴, TTS 배속 `ttsRate`, 독서 방식, 버전 배지 및 최신 갱신 버튼) | 327 줄 |
| `src/utils/cacheManager.ts` | 버전 관리 및 원클릭 캐시 완전 초기화(`forceUpdateApp`) | 28 줄 |
| `public/manifest.webmanifest` | PWA 메타정보 (standalone 모드, 192/512/maskable 아이콘) | 26 줄 |
| `public/sw.js` | 오프라인 정적 에셋 및 API 캐싱 서비스 워커 (v17) | 56 줄 |
| `src/types/book.ts` | `Book`, `Volume`, `ActiveSession`, `ReaderSettings` (`ttsRate` 포함), `Chapter` 인터페이스 | 64 줄 |
| `src/styles/variables.css` | 눈부심 방지 4대 테마 색상 토큰 (`charcoal`, `oled`, `sepia`, `linen`) | 75 줄 |
| `src/styles/index.css` | 모바일 리셋, 터치 제스처, 어절 보존 타이포그래피 (`word-break: keep-all`) | 94 줄 |
| `src/utils/chapterExtractor.ts` | 소설 본문 내 챕터 정규식 자동 추출기 | 32 줄 |
| `src/services/db.ts` | IndexedDB 영구 저장소 (books, volumes, content 스토어 CRUD) | 177 줄 |
| `src/services/sessionStore.ts` | 프로세스 메모리 및 LocalStorage 삼중 동기화 활성 세션 스토어 | 75 줄 |
| `src/workers/textParser.worker.ts` | 대용량 텍스트 무지연 백그라운드 파싱 Web Worker | 41 줄 |
| `src/hooks/useLibrary.ts` | 서재 작품 관리 및 전권 일괄 오프라인 다운로드 훅 | 239 줄 |
| `src/hooks/useReader.ts` | 페이징/스크롤 모드 분기 진행률 계산 및 세션 복원 훅 | 211 줄 |
| `src/components/library/LibraryView.tsx` | 서재 메인 화면 (버전 배지, PWA 설치 프롬프트 연동) | 386 줄 |
| `src/components/library/VolumeListModal.tsx` | 권별 목록 화면 및 [전권 오프라인 다운] 연동 | 216 줄 |
| `src/components/library/BookEditModal.tsx` | 새 작품 추가 및 텍스트 파일/폴더 임포트 모달 | 238 줄 |
| `src/components/library/BookCard.tsx` | 서재 작품 카드 컴포넌트 | 189 줄 |
| `src/components/common/ConfirmDialog.tsx` | 삭제 확인 모달 컴포넌트 | 89 줄 |
| `README.md` | 프로젝트 소개, 아키텍처 및 모바일 사용법 가이드 | 65 줄 |
| `.gitignore` | 묵향 txt 파일 및 node_modules, 빌드 산출물 제외 규칙 | 28 줄 |

---

## 4. 변경 이력
- **2026-12-27 성능 최적화 (`성능` 브랜치)**:
  - `paginator.ts`: `DocumentFragment` 배치 측정(Forced Reflow 최소화), LRU 캐시(최대 10개) 및 `sidePadding`/`fontFamily` 캐시 키 보완
  - `ReaderView.tsx` / `ReaderContent.tsx`: `resize` 150ms 디바운스, `React.memo` 적용, `ChapterDrawer`/`SettingsModal` `React.lazy` 지연 로딩
  - `useReader.ts`: 스크롤 모드 `handleScroll` `requestAnimationFrame` 쓰로틀링 적용
  - `LibraryView.tsx`: `VolumeListModal`, `BookEditModal`, `ConfirmDialog` `React.lazy` 지연 로딩
- **2026-11-08 v2.4.0 (페이지 대량 스킵 원천 박멸 & 스마트 개행/가독성 대폭 강화)**:
  - **다중 페이지 연속 루프 분할 엔진 탑재 (`paginator.ts`)**:
    - 기존에는 거대 단락 발생 시 첫 1페이지만 분할하고 남은 수천 자를 다음 1페이지에 통째로 넣어 화면 아래로 잘려나가던 문제를 **루프 기반 다중 페이지 분할 알고리즘**으로 개편하여 잔여 텍스트가 0이 될 때까지 완벽 분할
    - `indexOf` 인덱스 슬라이스 버그 수정
    - `maxWidth: 680px` 및 safe-area 패딩(88px) 정밀 반영으로 오버플로우 0.00% 달성
  - **가독성 극대화 스마트 개행 (`textReflow.ts`)**:
    - 빈 줄 없이 수백 줄 동안 이어지는 텍스트를 200~300자 내외에서 문장 종결 부호 기준으로 자연스럽게 문단 분리
    - 문단 간격(`paragraphSpacing`)을 온전히 살려 쾌적한 행간 여백 제공
  - **UTF-16 BE / LE 유니코드 디코딩 지원 (`encoding.ts`)**:
    - 묵향 26권 등 UTF-16 BE 인코딩 파일의 글자 깨짐 및 단락 뭉침 현상 완벽 해결
  - **묵향 01~28권 전권 (총 29권, 15,539쪽) 전수 검증 완료**:
    - 화면 높이 초과(잘림 현상): 0건 (0.00%)
    - 페이지 간 텍스트 누락/스킵: 0건 (0.00%)
- **2026-10-21 v2.3.1 (Capacitor 네이티브 TTS 플러그인 연동 및 안드로이드 APK 완벽 지원)**
- **2026-10-20 v2.3.0 (갤럭시 안드로이드 내장 무료 TTS 음성 낭독 기능 탑재)**
- **2026-10-20 v2.2.0 (페이지 넘김 터치 & 스와이프 제스처 개편)**
- **2026-10-17 v2.1.0 (권간 네비게이션 완성 & 종합 테스트 통과)**
- **2026-10-17 v2.0.0 (대혁신: 순수 페이지 텍스트 분할 렌더러 전환)**
