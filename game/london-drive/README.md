# 런던 드라이브 (London Drive)

작은 택시를 몰고 런던을 달리는 3D 브라우저 게임이에요. 손을 든 손님을 태워 요금과 팁을 벌고, 명소 20곳에 차를 세워 엽서를 모아요. 주소는 https://keisoft.kr/game/london-drive/ 예요.

- 낮·저녁·밤, 비·눈·안개, 12월 크리스마스 조명과 새해 불꽃놀이
- 차 뒤, 운전석, 뒷자리, 위에서, 도시 전체, 관광 카메라 시점과 자동 주행
- 택시·밴·이층버스·전기 택시·리무진, 색과 성능 바꾸기, 기사 등급
- 한국어, 영어, 일본어, 중국어(간체), 스페인어, 프랑스어, 독일어 (시작 화면이나 설정의 Language)
- 진행 상황은 브라우저(localStorage)에 자동 저장

## 조작

| 동작 | PC | 휴대폰 |
|---|---|---|
| 운전 | `W A S D` / 방향키, `Space` 핸드브레이크 | 왼쪽 스틱, 가속·브레이크 버튼 |
| 자동 주행 | `T` | 자동 주행 시작 버튼 |
| 시점 | `V`, 끌어서 둘러보기, `Space` 두 번이면 차 뒤로 | 시점 버튼, 끌기 |
| 확대·도시 전체 | 휠, `C` | 두 손가락 |
| 지도·차고·사진 | `M` · `G` · `P` | 위쪽 버튼, 설정 |

게임패드로도 운전할 수 있어요.

## 실행

빌드 단계가 없어요. 정적 호스팅에 폴더째 올리면 돼요. 내려받아 볼 때는 이 폴더에서 `python -m http.server`를 실행한 뒤 `http://localhost:8000`을 여세요. `index.html`을 더블클릭하면 브라우저가 이미지 읽기를 막아서 실행되지 않아요.

## 파일

```
index.html           게임 전체 (화면, 도시, 물리, 소리)
lang.js              7개 언어 문구
people.js            사람 모양과 옷
three.js, rapier.js  3D 그리기와 물리 엔진
m*.jpg, n*.jpg       도로·벽 재질 / sky.jpg 하늘 / models.json 가로등
og.jpg               링크 공유용 이미지
```

## 사용한 것

- three.js (MIT), Rapier (Apache-2.0)
- 재질·하늘·가로등 모델: Poly Haven (CC0)
- 사람 신체 모델: MakeHuman (CC0)
- 글꼴: Google Fonts (IBM Plex Sans KR, Archivo Narrow 등, SIL OFL)
