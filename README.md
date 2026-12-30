# SOLPLAN

학생을 위한 스터디 플래너입니다. PC, 태블릿, 모바일 브라우저에서 쓰고 홈 화면에 앱처럼 설치할 수 있습니다.

- **오늘**: 과목별 할 일, 10분 타임테이블, D-DAY, 다짐, 하루 돌아보기
- **타이머**: 스톱워치와 뽀모도로. 잰 시간은 타임테이블에 자동으로 칠해집니다
- **캘린더**: 주간·월간 보기와 시험 일정
- **통계**: 날짜별·과목별 공부 시간, 달성률, 연속 공부일
- **설정**: 과목과 색, 하루 시작 시각, 화면 모드, 백업

로그인이 없고 기록은 사용하는 브라우저에만 저장됩니다. 다른 기기로 옮길 때는 설정의 백업 파일을 사용하세요.

## 개발

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
```

`dist` 폴더를 HTTPS로 제공되는 정적 호스팅에 올리면 됩니다. 하위 경로에서도 동작합니다. 설치와 오프라인 사용에는 HTTPS가 필요합니다.

- `src/lib`: 시간, 기록, 타이머, 통계 계산(순수 함수와 테스트)
- `src/store.ts`: 저장. 나중에 동기화를 붙일 때 바꿀 곳
- `src/screens`: 화면

화면은 펼친 스프링 플래너를 본떴습니다. 인쇄된 양식은 [Pretendard](https://github.com/orioncactus/pretendard), 직접 쓴 내용은 손글씨 글꼴 [Hi Melody](https://fonts.google.com/specimen/Hi+Melody)를 씁니다(둘 다 SIL Open Font License).
