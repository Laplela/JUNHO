// 달빛마을로 가는 문. 마을을 고를 때만 3D 엔진과 지형을 내려받는다
export const MOON = { name: '달빛마을', async open(ctx) { const m = await import('./moon/moon.js').catch(e => { if (window.starAgain?.()) return new Promise(() => {}); throw e; }); return m.create(ctx); } };
