# 말소리 마당 (GitHub Pages 판)

https://laplela.github.io/JUNHO/ 에서 열리는 정적 페이지입니다. 서버가 없습니다.

- `index.html` 화면, 이동, 음성 연결
- `bus.js` 공개 MQTT 중개 서버(EMQX, HiveMQ)로 이름, 위치, 연결 신호를 교환. 방 코드로 암호화합니다.
- `mqtt.min.js` [MQTT.js](https://github.com/mqttjs/MQTT.js) 5 (MIT)

공개 중개 서버는 시험용이라 가용성이 보장되지 않습니다. 직접 운영하는 서버 판은 `malsori-madang` 브랜치에 있습니다.
