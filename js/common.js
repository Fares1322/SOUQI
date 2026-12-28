import { load, errorText } from './firebase.js';
export const $ = id => document.getElementById(id);
export const MAIN = { women:'الملابس النسائية', men:'الملابس الرجالية', kids:'ملابس الأطفال', 'women-acc':'الإكسسوارات النسائية', 'men-acc':'الإكسسوارات الرجالية' };
export const say = t => $('msg').textContent = t;
export const fail = e => { console.error(e); say(errorText(e)); };
export function el(tag, text, props) { const n = Object.assign(document.createElement(tag), props); if (text != null) n.textContent = text; return n; }
export async function guard(role, start) {
  try {
    const fb = await load();
    const stop = fb.A.onAuthStateChanged(fb.auth, async user => {
      stop(); if (!user) return location.replace('auth.html');
      try {
        const me = (await fb.F.getDoc(fb.F.doc(fb.db,'users',user.uid))).data();
        if (![role].flat().includes(me?.role)) return say('هذه الصفحة ليست لنوع حسابك.');
        const all = async (col, ...w) => (await fb.F.getDocs(fb.F.query(fb.F.collection(fb.db,col), ...w))).docs.map(d => ({ id:d.id, ...d.data() }));
        await start({ ...fb, user, me, all });
      } catch (e) { fail(e); }
    });
  } catch (e) { fail(e); }
}
export function on(form, work) {
  form.onsubmit = async ev => { ev.preventDefault(); const b = form.querySelector('button'); b.disabled = true; say('');
    try { await work(); say('تم الحفظ.'); } catch (e) { fail(e); } b.disabled = false; };
}
