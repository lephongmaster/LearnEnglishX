import { setClips } from './audio.js';
import { open } from './vault.js';
import { extend, guard } from './i18n.js';
// 5 chặng chủ đề và 5 màu dùng chung cho mọi trang, theo đúng thứ tự của trang Hôm nay
export const LVN = ['Bắt đầu', 'Ra ngoài một mình', 'Đi xa hơn', 'Chuyện của bạn', 'Nói có chính kiến'];
export const LV = [['smalltalk', 'intro', 'coffee', 'family', 'weather', 'grocery', 'neighbors', 'pets'], ['restaurant', 'directions', 'friends', 'cooking', 'clothes', 'phone', 'beauty', 'pharmacy'], ['hotel', 'airport', 'work', 'movies', 'sports', 'fitness', 'travel', 'doctor', 'shipping', 'emergency'], ['tech', 'video', 'farm', 'money', 'housing', 'car', 'feelings', 'holidays', 'dating', 'kids', 'party'], ['meeting', 'interview', 'opinions', 'problems', 'business', 'news', 'dreams']];
export const hue = i => ['orange', 'purple', 'green', 'blue', 'teal'][i % 5];
export const DB = { topics: [], scen: [], sounds: [], link: [], idioms: [], stories: [], gen: {}, follow: [], grammar: [], exams: [], iv: [], chat: {}, say: {}, biz: [], talks: [], stages: [], jobs: [], days: [] };
export const byId = new Map(); export const PH = new Map();
export async function loadData() {
  const g = async f => { const r = await fetch(new URL('../data/' + f, import.meta.url)); if (!r.ok) throw new Error(f); return JSON.parse(new TextDecoder().decode(await open(await r.arrayBuffer()))); };
  const [c, k] = await Promise.all([g('content.json'), g('clips.json')]); Object.assign(DB, c); guard(c); setClips(k); LV.flat().forEach((id, i) => { DB.topics.find(t => t.id === id).color = hue(i); });
  for (const t of DB.topics) for (const p of t.phrases) byId.set(p.id, { ...p, kind: 'p', topic: t.id });
  for (const x of [...DB.topics, ...DB.scen, ...DB.stories, ...DB.biz, ...DB.talks, ...DB.jobs]) extend({ [x.vi]: x.en });
  for (const g of DB.grammar) for (const p of [...g.ex, ...g.qs]) byId.set(p.id, { id: p.id, en: p.en, vi: p.vi, note: p.why, f: p.a, m: p.a, kind: 'g' });
  for (const i of DB.idioms) byId.set(i.id, { id: i.id, en: i.ex, vi: i.exvi, note: `${i.en}: ${i.vi}`, f: i.b, m: i.b, kind: 'i', head: i.en });
}
export const item = (id, st) => byId.get(id) || st.custom.find(c => c.id === id);
export const clipOf = (p, v) => p.a || p[v] || p.f || p.m;
// Hướng dẫn sửa âm theo mã âm
export const TIP = {
  TH: ['th', 'Đặt đầu lưỡi giữa hai hàm răng rồi thổi hơi.'], DH: ['dh', 'Lưỡi giữa hai hàm răng, cổ họng rung.'], SH: ['sh', 'Chu môi, thổi hơi dài như "suỵt".'], ZH: ['zh', 'Như "sh" nhưng cổ họng rung.'],
  CH: ['ch', 'Bật hơi mạnh: t rồi sang "sh".'], JH: ['jh', 'Như "ch" nhưng cổ họng rung.'], R: ['r', 'Cuộn lưỡi ra sau, không chạm vòm miệng.'], L: ['l', 'Đầu lưỡi chạm nướu trên.'], V: ['v', 'Răng trên chạm môi dưới, rung.'],
  P: ['p', 'Mím môi rồi bật hơi mạnh.'], Z: ['z', 'Như "s" nhưng cổ họng rung.'], S: ['fs', 'Đầu lưỡi gần nướu, thổi hơi rõ.'], IH: ['ih', 'Âm ngắn, miệng thả lỏng.'], IY: ['ih', 'Âm dài, môi cười.'], AE: ['ae', 'Há miệng rộng sang hai bên.'],
  T: ['ft', 'Chặn hơi ở nướu trên.'], D: ['ft', 'Chặn hơi ở nướu trên, cổ họng rung.'], K: ['fk', 'Chặn hơi ở cuống lưỡi.'], G: ['fk', 'Chặn hơi ở cuống lưỡi, cổ họng rung.']
};
export const LEVELS = ['Khởi động', 'Giao tiếp cơ bản', 'Giao tiếp khá', 'Tự tin'];
