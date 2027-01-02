// 안내 방송. 휴대폰에 들어 있는 한국어 음성으로 읽고, 같은 말을 화면에도 적는다(음성이 없는 기기에서도 내용을 알 수 있게).
// 타고 나서 출발할 때까지만 말한다. 달리는 동안에는 아무 말도 하지 않고, 돌아오면 다시 인사한다. 높이나 도착까지 남은 시간은 알려 주지 않는다
const A = {
  baby: { on: '아기열차에 오신 걸 환영해요! 병아리 기관사와 함께 낮은 언덕을 천천히 돌아요.', end: '도착했어요! 재미있었나요? 안전바가 올라가면 천천히 내려 주세요.' },
  dragon: { on: '청룡열차에 탑승하신 여러분, 반갑습니다! 모자와 휴대폰은 미리 챙겨 주세요. 오늘은 청룡의 기분이 아주 좋습니다.', end: '무사히 돌아오셨습니다! 열차가 완전히 멈춘 뒤 내려 주세요.' },
  express: { on: '하이익스프레스에 오신 용감한 여러분, 환영합니다! 머리를 의자에 붙여 주세요. 지금이 마음을 바꿀 수 있는 마지막 기회입니다.', end: '하이익스프레스를 정복하셨습니다! 다리가 떨리면 잠시 앉아 계세요.' },
  drop: { on: '자이로드롭입니다. 등과 머리를 의자에 붙이고, 신발이 벗겨지지 않게 확인해 주세요. 천천히 돌면서 올라가고, 꼭대기에서 셋을 세면 떨어집니다.', end: '무사히 내려왔습니다! 안전바가 올라가면 내려 주세요.' },
  viking: { on: '바이킹 호에 승선하신 것을 환영합니다! 자리에서 일어나지 마세요. 오늘은 파도가 꽤 높습니다.', end: '항구에 도착했습니다. 배가 완전히 멈춘 뒤 내려 주세요.' },
  wheel: { on: '대관람차에 오신 것을 환영합니다. 문은 밖에서만 열려요. 안에서는 흔들지 말아 주세요.', shut: '문이 닫히고 안전바가 내려옵니다. 직원이 밖에서 잠그고 확인하겠습니다.', end: '도착했습니다. 직원이 문을 열어 드릴게요. 천천히 내려 주세요.' },
  carousel: { on: '회전목마에 오신 것을 환영합니다! 말의 손잡이를 두 손으로 잡아 주세요.', shut: '안전벨트를 확인하겠습니다. 손잡이를 꼭 잡아 주세요.', end: '말이 멈췄어요. 천천히 내려 주세요.' },
  cup: { on: '빙글빙글 회전컵입니다! 가운데 손잡이를 잡고 등을 기대 주세요.', shut: '컵 문을 잠그겠습니다. 직원이 확인할게요.', end: '다 돌았어요! 어지러우면 잠깐 기다렸다가 내려 주세요.' },
  train: { on: '미니기차를 타 주셔서 고맙습니다. 손과 발은 기차 안에 넣어 주세요.', shut: '문을 닫겠습니다. 직원이 안전고리를 확인할게요.', end: '종착역입니다. 잊은 물건이 없는지 확인해 주세요.' },
  cable: { on: '케이블카에 탑승하셨습니다. 문에 기대지 말아 주세요.', shut: '문이 닫히고 안전바가 내려옵니다. 문은 밖에서만 열 수 있어요.', end: '도착했습니다. 발밑을 조심해서 내려 주세요.' },
  yacht: { on: '달빛 유람선에 오신 것을 환영합니다. 난간 밖으로 몸을 내밀지 말아 주세요.', shut: '구명조끼를 확인하겠습니다. 모두 입어야 배가 움직입니다.', end: '항구로 돌아왔습니다. 즐거운 시간 보내세요.' },
  sky: { on: '하늘자전거에 오신 것을 환영합니다! 3층 높이의 길을 따라 놀이공원을 한 바퀴 돌아요. 페달을 천천히 밟아 주세요.', shut: '안전바를 확인하겠습니다. 손잡이를 잡아 주세요.', end: '한 바퀴를 다 돌았어요! 발밑을 조심해서 내려 주세요.' },
  spin: { on: '허리케인에 오신 것을 환영합니다! 천천히 돌면서 올라가다가 점점 빨라지고, 거꾸로 설 만큼 높이 올라갑니다. 안경은 벗어서 주머니에 넣어 주세요.', end: '허리케인이 잠잠해졌습니다. 어지러우면 천천히 일어나 주세요.' },
  raft: { on: '아마존 익스프레스입니다! 여섯 분이 한 배를 탑니다. 물가의 동물들에게 손을 흔들어 주세요. 옷이 젖을 수 있어요.', shut: '구명조끼를 확인하겠습니다. 모두 입어야 보트가 움직입니다.', end: '탐험을 마치고 돌아왔습니다! 고무보트가 멈추면 한 분씩 내려 주세요.' },
  flume: { on: '후룸라이드에 오신 것을 환영합니다! 아주 높이 천천히 올라갔다가 단숨에 떨어집니다. 물벼락을 조심하세요! 젖기 싫은 물건은 꼭 안아 주세요.', end: '시원하셨나요? 배가 멈추면 오른쪽으로 내려 주세요.' },
  capsule: { on: '캡슐 슬라이드입니다. 투명한 캡슐 벽에 등을 기대고, 두 팔과 두 다리를 X자로 꼬아 주세요. 셋을 세면 바닥이 열립니다!', shut: '자세를 확인합니다. 팔과 다리를 X자로 꼭 꼬아 주세요. 내려가는 동안에도 누운 자세를 지켜 주세요.', end: '풍덩! 엄청난 속도였지요? 물 밖으로 나와 주세요.' },
  slide: { on: '워터슬라이드입니다. 튜브 손잡이를 두 손으로 꼭 잡아 주세요.', shut: '안전벨트와 자세를 확인하겠습니다. 다리를 모아 주세요.', end: '풍덩! 도착했어요. 다음 분을 위해 옆으로 나와 주세요.' },
};
export const HELLO = '꿈과 바람이 가득한 달빛 놀이공원에 오신 것을 환영합니다! 오늘도 신나는 하루 보내세요.';
export class Say {
  constructor(store, show, bell) { this.store = store; this.show = show; this.bell = bell; this.vol = store.get('vSay') ?? 1; this.syn = window.speechSynthesis; this.until = 0; this.syn?.getVoices(); }
  // 아이폰은 손으로 누른 순간에 한 번 말해 두어야 그다음부터 스스로 말할 수 있다
  unlock() { if (this.ok || !this.syn) return; this.ok = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; this.syn.speak(u); } catch {} }
  voice() { const L = (this.syn?.getVoices() || []).filter(v => /^ko/i.test(v.lang)); const s = v => (/premium|enhanced|natural|neural|고품질|향상/i.test(v.name) ? 4 : 0) + (/yuna|유나|sunhi|google|heami/i.test(v.name) ? 2 : 0) + (v.default ? 1 : 0); return L.sort((a, b) => s(b) - s(a))[0] || null; }
  get busy() { return performance.now() < this.until; }
  say(t, bell) {
    const len = Math.max(2.6, t.length * .135); this.until = performance.now() + len * 1000 + 300; this.show(t, len + 1); if (bell) this.bell?.(); if (!this.syn || this.vol < .02) return;
    clearTimeout(this.w); const go = () => { try { const u = new SpeechSynthesisUtterance(t), v = this.voice(); u.lang = 'ko-KR'; if (v) u.voice = v; u.volume = Math.min(1, this.vol); u.rate = 1.06; u.pitch = 1.12; u.onend = u.onerror = () => { if (this.u === u) this.until = 0; }; this.u = u; this.syn.speak(u); } catch {} }; if (this.syn.speaking || this.syn.pending) { this.syn.cancel(); this.w = setTimeout(go, 60); } else go(); // 바로 이어서 부르면 말이 사라지는 기기가 있다
  }
  hush() { clearTimeout(this.w); this.until = 0; this.show(''); try { this.syn?.cancel(); } catch {} }
  // 탔을 때
  board(q, t, fee = 0) { this.q = q; this.last = t; const L = A[q.look || q.kind]; if (L) this.say(t > -17 ? `${q.name}에 탔어요.${fee ? ` 이용료는 ${fee.toLocaleString()}원입니다.` : ''} ${q.lie ? '벽에 기대고 팔과 다리를 X자로 꼬아 주세요.' : '자리에 바르게 앉아 주세요.'}` : `${L.on}${fee ? ` 이용료는 ${fee.toLocaleString()}원입니다.` : ''}`, true); }
  // 출발 전 안내: 30초 전, 15초 전, 5초 전. 모두 같은 시각표로 돌아서 같이 탄 사람은 같은 말을 듣는다
  pre(q, t) { const L = A[q.look || q.kind]; if (!L || this.q !== q) return; for (const [at, s] of [[-30, `${q.name}, 30초 뒤에 출발할 예정입니다.`], [-15, L.shut || '안전바가 내려옵니다. 손을 위로 올려 주세요. 직원들이 한 분씩 확인하겠습니다.'], [-6.4, '확인을 마쳤습니다. 곧 출발합니다!']]) if (this.last < at && t >= at && t < at + 1.5) this.say(s); this.last = t; }
  end(q) { const L = A[q.look || q.kind]; if (L) this.say(L.end, true); this.q = null; }
  volume(v) { this.vol = v; this.store.set('vSay', v); if (v < .02) this.syn?.cancel(); }
}
