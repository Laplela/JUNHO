# 말소리 마당

https://laplela.github.io/JUNHO/ 에서 열리는 정적 페이지입니다. 서버와 빌드 과정이 없습니다.

같은 방 사람은 위치, 자리, 말, 표정을 함께 나누고, 배경(맵)은 각자 화면에서만 바뀝니다.

| 파일 | 하는 일 |
| --- | --- |
| `maps.js` | 맵 10개 정의. 그림, 눈높이, 걷는 바닥(12명 기준), 앉는 자리, 조명 |
| `world.js` | 그림 배경, 카메라, 그림자, 물결과 나뭇잎 움직임 |
| `avatar.js` | 인물, 걷기/앉기/대화 동작, 표정, 시선 |
| `bus.js` | 공개 MQTT 중개 서버 두 곳으로 상태 교환. 방 코드로 암호화 |
| `voice.js` | WebRTC 음성. 브라우저끼리 직접 연결 |
| `sound.js` | 맵별 배경 소리와 음악(합성) |
| `main.js` | 화면, 채팅, 감정, 조작 |

## 맵 추가

1. 1672x941 그림을 `map/이름.webp`, 작은 그림을 `map/이름_s.webp`로 넣습니다.
2. `maps.js`에 항목을 하나 추가합니다. 좌표는 그림의 픽셀입니다.
3. 필요하면 `main.js`의 `ACTS`에 그 맵에서 할 일을, `sound.js`에 소리를 넣습니다.

## 한계

- 공개 중개 서버는 시험용이라 가용성이 보장되지 않습니다.
- TURN 서버가 없어 일부 LTE/5G, 회사망에서는 음성이 이어지지 않을 수 있습니다.
- 1:1 대화는 화면에 그 사람에게만 보이지만, 같은 방 코드로 암호화되므로 비밀 유지가 꼭 필요한 내용에는 쓰지 마세요.

## 사용한 것

- 인물과 동작: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT)
- [three.js](https://threejs.org) (MIT), [meshoptimizer](https://github.com/zeux/meshoptimizer) (MIT), [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT)
