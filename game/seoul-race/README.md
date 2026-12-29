# 한강 한 바퀴

서울 도심 3.7km 코스를 달리는 3D 시가지 레이스 게임이에요. 주소는 https://keisoft.kr/game/seoul-race/ 예요.

- 세종대로, 숭례문, 남산, 반포대교, 강남 테헤란로, 잠실, 올림픽대교, 동대문, 종로, 북촌, 광화문을 지나는 코스
- 차량 3종, 경쟁 차 5대
- 시점 4가지: 3인칭, 3인칭 멀리, 1인칭 운전석, 1인칭 보닛
- 날씨 7가지(자동 변경 가능)와 낮, 노을, 밤
- 가장 빠른 바퀴 기록은 브라우저(localStorage)에 저장

## 조작

| 동작 | 키 |
|---|---|
| 운전 | `W A S D` 또는 방향키 |
| 드리프트, 부스트 | `Space`, `Shift` |
| 시점, 뒤 보기 | `C`, `B` |
| 날씨, 시간 | `Q`, `T` |
| 사진 모드, 소리 | `F`, `M` |
| 제자리로, 일시정지 | `R`, `P` |
| 휴대폰 | 화면 버튼 |

## 실행

`index.html` 하나에 코드, 재질, 모델, 글꼴이 모두 들어 있어요. 파일을 바로 열어도 실행돼요.

## 사용한 것

- 자동차 모델: [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), © 2024 Eric Chadwick / Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 단순화하고 로고를 뺐어요. **게임 메뉴 아래의 출처 표기를 지우면 안 돼요.**
- 재질, 하늘, 실내 사진: [Poly Haven](https://polyhaven.com) (CC0)
- 사람 모델과 옷: MakeHuman 기반 [ara3d](https://www.npmjs.com/package/ara3d) (MIT) / [ara3d-data](https://www.npmjs.com/package/ara3d-data) (CC0)
- 나무: [ez-tree](https://www.npmjs.com/package/@dgreenheck/ez-tree) (MIT)
- 3D 그리기: [three.js](https://github.com/mrdoob/three.js) (MIT)
- 글꼴: Do Hyeon, Gothic A1, Noto Serif CJK (SIL OFL)
