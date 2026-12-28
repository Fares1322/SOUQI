import { load, errorText } from './firebase.js';
const $ = id => document.getElementById(id);
const ROLES = { customer:'زبون', seller:'بائع', affiliate:'مسوق', admin:'إدارة' };
const STATUS = { active:'مفعل', pending:'قيد المراجعة', suspended:'معلق', banned:'محظور' };
let mode = 'login', fb, busy = false;
const say = t => $('msg').textContent = t;
function setMode(m) {
  mode = m;
  document.querySelectorAll('[data-for]').forEach(n => {
    const show = n.dataset.for.includes(m); n.hidden = !show;
    n.querySelectorAll('input,select').forEach(i => i.disabled = !show); });
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('go').textContent = { login:'دخول', register:'إنشاء الحساب', reset:'إرسال رابط الاستعادة' }[m]; say('');
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
setMode('login');
async function show(user) {
  $('form').hidden = !!user; $('account').hidden = !user;
  if (!user) return;
  const snap = await fb.F.getDoc(fb.F.doc(fb.db, 'users', user.uid));
  const d = snap.data();
  $('who').textContent = d ? `${d.name}، حساب ${ROLES[d.role]} (${STATUS[d.status]})` : 'لم يكتمل ملف حسابك.';
  $('repair').hidden = !!d;
  const page = { seller:'seller.html', admin:'admin.html' }[d?.role];
  $('panel').hidden = !page; if (page) $('panel').href = page;
}
const profile = (user, name, role) => fb.F.setDoc(fb.F.doc(fb.db, 'users', user.uid), {
  name, role, email: user.email, status: role === 'customer' ? 'active' : 'pending', createdAt: fb.F.serverTimestamp() });
$('form').onsubmit = async ev => {
  ev.preventDefault(); if (!fb) return; $('go').disabled = true; say('');
  const email = $('email').value.trim(), pass = $('pass').value, { A, auth } = fb;
  try {
    if (mode === 'login') await A.signInWithEmailAndPassword(auth, email, pass);
    else if (mode === 'reset') { await A.sendPasswordResetEmail(auth, email); say('إن كان البريد مسجلا فستصلك رسالة.'); }
    else {
      busy = true;
      const { user } = await A.createUserWithEmailAndPassword(auth, email, pass);
      await profile(user, $('name').value.trim(), $('role').value);
      await A.sendEmailVerification(user); busy = false; await show(user);
    }
  } catch (e) { busy = false; console.error(e); say(errorText(e)); if (fb.auth.currentUser) await show(fb.auth.currentUser).catch(console.error); }
  $('go').disabled = false;
};
$('repair').onsubmit = async ev => {
  ev.preventDefault();
  try { await profile(fb.auth.currentUser, $('name2').value.trim(), $('role2').value); await show(fb.auth.currentUser); }
  catch (e) { say(errorText(e)); }
};
$('out').onclick = () => fb.A.signOut(fb.auth);
try { fb = await load(); fb.A.onAuthStateChanged(fb.auth, u => { if (!busy) show(u).catch(e => say(errorText(e))); }); }
catch (e) { say(errorText(e)); }
