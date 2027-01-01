// 안내 방송. 휴대폰에 들어 있는 한국어 음성으로 읽고, 같은 말을 화면에도 적는다(음성이 없는 기기에서도 내용을 알 수 있게).
const A = {
  baby: { on: '아기열차에 오신 걸 환영해요! 병아리 기관사와 함께 낮은 언덕을 천천히 돌아요. 자리에 앉아 안전바를 내려 주세요.', go: '아기열차, 출발합니다! 삐약!', mid: '저기 놀이공원이 다 보여요. 손을 흔들어 주세요!', end: '도착했어요! 안전바가 올라가면 천천히 내려 주세요.' },
  dragon: { on: '청룡열차에 탑승하신 여러분, 반갑습니다! 안전바를 배까지 내리고 두 손으로 꼭 잡아 주세요. 모자와 휴대폰은 미리 챙겨 주세요.', go: '청룡이 깨어났습니다. 청룡열차, 출발!', up: '천천히 올라갑니다. 뒤를 돌아보지 마세요.', top: '꼭대기입니다! 자, 꽉 잡으세요!', end: '무사히 돌아오셨습니다! 열차가 완전히 멈춘 뒤 내려 주세요.' },
  express: { on: '하이익스프레스에 오신 용감한 여러분, 환영합니다! 이 열차는 칠십 미터 높이에서 바다를 향해 떨어집니다. 안전바를 내리고 머리를 의자에 붙여 주세요.', go: '모든 준비가 끝났습니다. 하이익스프레스, 출발합니다!', up: '지금 올라가는 곳은 이십 층 건물보다 높습니다. 아래를 한번 내려다보세요.', top: '이제 돌이킬 수 없습니다. 셋, 둘, 하나!', mid: '아직 끝나지 않았습니다. 한 번 더 갑니다!', end: '하이익스프레스를 정복하셨습니다! 다리가 떨리면 잠시 앉아 계세요. 안전바가 올라가면 내려 주세요.' },
  drop: { on: '자이로드롭입니다. 등과 머리를 의자에 붙이고 안전바를 꼭 잡아 주세요. 신발이 벗겨지지 않게 확인해 주세요.', go: '하늘로 올라갑니다!', up: '발밑을 보세요. 사람들이 점점 작아집니다.', top: '정상입니다. 언제 떨어질지는 비밀이에요.', end: '무사히 내려왔습니다! 안전바가 올라가면 내려 주세요.' },
  viking: { on: '바이킹 호에 승선하신 것을 환영합니다! 안전바를 내리고 자리에서 일어나지 마세요.', go: '돛을 올려라! 바이킹, 출항합니다!', mid: '파도가 점점 높아집니다! 소리 질러!', end: '항구에 도착했습니다. 배가 완전히 멈춘 뒤 내려 주세요.' },
  wheel: { on: '대관람차에 오신 것을 환영합니다. 문이 닫히면 자리에 앉아 주세요. 안에서는 흔들지 말아 주세요.', go: '하늘 여행을 시작합니다.', top: '지금 가장 높은 곳이에요. 달빛 바다와 마을이 한눈에 보입니다.', end: '곧 도착합니다. 문이 열리면 천천히 내려 주세요.' },
  carousel: { on: '회전목마에 오신 것을 환영합니다! 말의 손잡이를 두 손으로 잡아 주세요.', go: '자, 음악과 함께 출발합니다!', end: '말이 멈췄어요. 천천히 내려 주세요.' },
  cup: { on: '빙글빙글 회전컵입니다! 가운데 손잡이를 잡고 등을 기대 주세요.', go: '회전컵, 돌아갑니다!', mid: '더 빨리! 더 빨리 돕니다!', end: '다 돌았어요! 어지러우면 잠깐 기다렸다가 내려 주세요.' },
  train: { on: '미니기차를 타 주셔서 고맙습니다. 손과 발은 기차 안에 넣어 주세요.', go: '칙칙폭폭, 출발합니다!', end: '종착역입니다. 잊은 물건이 없는지 확인해 주세요.' },
  cable: { on: '케이블카에 탑승하셨습니다. 문에 기대지 말아 주세요.', go: '문이 닫힙니다. 출발합니다.', mid: '발아래로 숲과 바다가 펼쳐집니다.', end: '도착했습니다. 발밑을 조심해서 내려 주세요.' },
  yacht: { on: '달빛 요트에 오신 것을 환영합니다. 난간 밖으로 몸을 내밀지 말아 주세요.', go: '닻을 올립니다. 바다로 나갑니다!', mid: '오른쪽으로 놀이공원이 보입니다.', end: '항구로 돌아왔습니다. 즐거운 시간 보내세요.' },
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
  board(q, t) { this.q = q; this.last = t; const L = A[q.look || q.kind]; if (L) this.say(t > -5 ? `${q.name}에 탔어요. 안전바를 잡아 주세요.` : L.on, t < -9); }
  // 타고 있는 동안. 모두 같은 시각표로 돌아서 같이 탄 사람은 같은 말을 듣는다
  run(q, t) {
    const L = A[q.look || q.kind]; if (!L || this.q !== q) return; const R = q.run, top = q.top || q.hold?.[0] || (q.kind === 'wheel' ? R / 2 - 2 : 0), cue = [[-2.2, L.go], [top && q.kind !== 'wheel' ? Math.min(8, top * .4) : 1e9, L.up], [top ? top - (q.hold ? 0 : q.kind === 'wheel' ? 0 : 3.4) : 1e9, L.top], [q.mid || R * .45, L.mid], [R - (q.kind === 'coaster' ? 4 : 3), L.end]];
    for (const [at, s] of cue) if (s && this.last < at && t >= at && t < at + 1.5) this.say(s, at < 0); this.last = t;
  }
  volume(v) { this.vol = v; this.store.set('vSay', v); if (v < .02) this.syn?.cancel(); }
}
