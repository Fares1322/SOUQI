import { $, MAIN, el, on, guard } from './common.js';
async function shrink(file) {
  const img = await createImageBitmap(file), c = document.createElement('canvas');
  for (let size = 800; size > 200; size -= 150) {
    const k = Math.min(1, size / Math.max(img.width, img.height));
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', .7); if (url.length < 130000) return url;
  }
  throw new Error('image');
}
guard('seller', async ({ F, db, user, me, all }) => {
  const uid = user.uid, mine = F.where('sellerId','==',uid);
  const storeRef = F.doc(db,'stores',uid), store = (await F.getDoc(storeRef)).data();
  $('app').hidden = false;
  if (store) for (const k of ['name','wilaya','phone']) $('store')[k].value = store[k];
  on($('store'), () => { const f = $('store'); return F.setDoc(storeRef, { ownerId:uid, name:f.name.value.trim(), wilaya:f.wilaya.value.trim(), phone:f.phone.value.trim() }); });
  if (me.status !== 'active') { $('work').hidden = true; $('state').textContent = 'حسابك قيد المراجعة أو موقوف. احفظ بيانات متجرك لتراجعها الإدارة.'; return; }

  const subs = await all('categories', F.where('active','==',true));
  const f = $('product'), v = $('variant');
  const sections = { ...MAIN, ...Object.fromEntries(subs.filter(c => !c.parentId).map(c => [c.id, c.name])) };
  f.main.replaceChildren(...Object.entries(sections).map(([value,t]) => el('option', t, { value })));
  const fill = (select, parent, text) => select.replaceChildren(el('option', text, { value:'' }), ...subs.filter(c => c.parentId === parent).sort((a,b) => a.order - b.order).map(c => el('option', c.name, { value:c.id })));
  const fillLeaf = () => { fill(f.leaf, f.sub.value || '-', 'اختر التصنيف الفرعي'); f.leaf.required = f.leaf.options.length > 1; };
  const fillSubs = () => { fill(f.sub, f.main.value, 'اختر التصنيف'); fillLeaf(); };
  f.main.onchange = fillSubs; f.sub.onchange = fillLeaf; f.sub.required = true; fillSubs();
  let products = [], variants = [];
  async function refresh() {
    [products, variants] = await Promise.all([all('products', mine), all('productVariants', mine)]);
    const logs = (await all('inventoryLogs', mine)).sort((a,b) => b.at.toMillis() - a.at.toMillis()).slice(0,20);
    const label = x => `${products.find(p => p.id === x.productId)?.name || 'منتج محذوف'}، ${x.size}، ${x.color}`;
    const state = { pending:'قيد المراجعة', approved:'معتمد', rejected:'مرفوض' };
    $('list').replaceChildren(...products.map(p => {
      const li = el('li', `${p.name}: ${p.price} دج (${state[p.status]}) `);
      const edit = el('button','تعديل',{ type:'button' }), del = el('button','حذف',{ type:'button' });
      edit.onclick = () => { f.pid.value = p.id; f.name.value = p.name; f.desc.value = p.description; f.price.value = p.price; f.main.value = p.mainCategory; fillSubs(); f.sub.value = p.categoryId; fillLeaf(); f.leaf.value = p.subcategoryId || ''; f.scrollIntoView(); };
      let armed = false;
      del.onclick = async () => { if (!armed) { armed = true; del.textContent = 'تأكيد الحذف'; return; } await F.deleteDoc(F.doc(db,'products',p.id)); await refresh(); };
      li.append(edit, del); return li; }));
    v.pid.replaceChildren(...products.map(p => el('option', p.name, { value:p.id })));
    $('stock').replaceChildren(...variants.map(x => el('li', `${label(x)}: ${x.stock}${x.stock <= x.minStock ? ' (مخزون منخفض)' : ''}`)));
    $('logs').replaceChildren(...logs.map(l => el('li', `${l.at.toDate().toLocaleString('ar-DZ')}: ${label(l)}، من ${l.before} إلى ${l.after}. ${l.reason}`)));
  }
  on(f, async () => {
    const old = products.find(p => p.id === f.pid.value);
    const files = [...f.images.files].slice(0,3);
    const images = files.length ? await Promise.all(files.map(shrink)) : old?.images;
    if (!images) throw new Error('image');
    const ref = old ? F.doc(db,'products',old.id) : F.doc(F.collection(db,'products'));
    await F.setDoc(ref, { sellerId:uid, name:f.name.value.trim(), description:f.desc.value.trim(), price:Number(f.price.value), mainCategory:f.main.value, categoryId:f.sub.value, subcategoryId:f.leaf.value, images, status:'pending', createdAt: old?.createdAt || F.serverTimestamp() });
    f.reset(); f.pid.value = ''; fillSubs(); await refresh();
  });
  on(v, async () => {
    const pid = v.pid.value, size = v.size.value.trim(), color = v.color.value.trim(), qty = Number(v.qty.value);
    const ref = F.doc(db,'productVariants', `${pid}_${size}_${color}`.replaceAll('/','-')), log = F.doc(F.collection(db,'inventoryLogs'));
    const old = variants.find(x => x.id === ref.id);
    // الدفعة ذرية: القواعد ترفضها إن تغير المخزون منذ آخر قراءة
    const batch = F.writeBatch(db), before = old ? old.stock : 0;
    batch.set(ref, { sellerId:uid, productId:pid, size, color, stock:qty, minStock:Number(v.min.value), lastLogId:log.id });
    batch.set(log, { sellerId:uid, actorId:uid, productId:pid, variantId:ref.id, size, color, before, after:qty, type: !old ? 'initial' : qty >= before ? 'in' : 'out', reason:v.reason.value.trim(), at:F.serverTimestamp() });
    try { await batch.commit(); } finally { await refresh(); }
  });
  await refresh();
});
