import { firebaseConfig } from './firebase-config.js';
const V = 'https://www.gstatic.com/firebasejs/10.12.2/';
export async function load() {
  if (!firebaseConfig.apiKey) throw new Error('config');
  const [app, A, F] = await Promise.all(['app','auth','firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const a = app.initializeApp(firebaseConfig);
  return { A, F, auth: A.getAuth(a), db: F.getFirestore(a) };
}
export const errorText = e => ({
  config: 'لم تُضف إعدادات Firebase بعد (js/firebase-config.js).',
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة.',
  'auth/email-already-in-use': 'هذا البريد مسجل من قبل.',
  'auth/weak-password': 'كلمة المرور قصيرة (6 أحرف على الأقل).',
  'auth/network-request-failed': 'لا يوجد اتصال. تحقق من الشبكة ثم أعد المحاولة.',
  move: 'لا يمكن النقل: توجد منتجات مرتبطة أو المستوى مختلف.',
  rates: 'احفظ السعر العام أولاً.',
  image: 'أضف صورة صالحة للمنتج.',
  'permission-denied': 'ليست لديك صلاحية لهذه العملية.'
}[e.code || e.message] || 'تعذر إتمام العملية. أعد المحاولة.');


// Separate Firebase app keeps the seller/admin login untouched during guest checkout.
export async function guestSession() {
  const [app, A, F] = await Promise.all(['app','auth','firestore'].map(n => import(`${V}firebase-${n}.js`)));
  let guestApp;
  try { guestApp = app.getApp('souqi-guest'); }
  catch { guestApp = app.initializeApp(firebaseConfig, 'souqi-guest'); }
  const auth = A.getAuth(guestApp);
  if (!auth.currentUser || !auth.currentUser.isAnonymous) await A.signInAnonymously(auth);
  return { auth, db: F.getFirestore(guestApp), uid: auth.currentUser.uid };
}
