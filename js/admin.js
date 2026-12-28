import { $, MAIN, el, on, say, fail, guard } from './common.js';
guard('admin', async ({ F, db, user, all }) => {
  $('app').hidden = false;
  const log = (batch, action, target) => batch.set(F.doc(F.collection(db,'adminLogs')), { actorId:user.uid, action, target, at:F.serverTimestamp() });
  async function act(col, id, data, action) {
    try { const b = F.writeBatch(db), ref = F.doc(db,col,id); data ? b.update(ref, data) : b.delete(ref); log(b, action, `${col}/${id}`); await b.commit(); await refresh(); say('تم.'); }
    catch (e) { fail(e); }
  }
  const btn = (t, fn) => el('button', t, { type:'button', onclick:fn });
  async function refresh() {
    const [sellers, stores, products, cats] = await Promise.all([all('users', F.where('role','==','seller')), all('stores'), all('products'), all('categories')]);
    $('sellers').replaceChildren(...sellers.map(s => {
      const st = stores.find(x => x.id === s.id);
      const li = el('li', `${s.name} (${s.email}) ${st ? `متجر ${st.name}، ${st.wilaya}، ${st.phone}` : 'لم يرسل بيانات المتجر'}. الحالة: ${s.status} `);
      if (s.status !== 'active' && st) li.append(btn('تفعيل', () => act('users', s.id, { status:'active' }, 'activate')));
      if (s.status === 'active') li.append(btn('تعليق', () => act('users', s.id, { status:'suspended' }, 'suspend')));
      return li; }));
    $('products').replaceChildren(...products.map(p => {
      const li = el('li', `${p.name}: ${p.price} دج (${p.status}). ${p.description} `);
      li.append(...p.images.map(src => el('img', null, { src, alt:p.name, width:90 })));
      if (p.status !== 'approved') li.append(btn('اعتماد', () => act('products', p.id, { status:'approved' }, 'approve')));
      if (p.status !== 'rejected') li.append(btn('رفض', () => act('products', p.id, { status:'rejected' }, 'reject')));
      return li; }));
    $('cats').replaceChildren(...cats.sort((a,b) => a.order - b.order).map(c => {
      const li = el('li', `${MAIN[c.parentId] || 'قسم رئيسي'}: ${c.name} (ترتيب ${c.order}) `);
      li.append(btn(c.active ? 'إيقاف' : 'تشغيل', () => act('categories', c.id, { active:!c.active }, 'toggle')));
      if (c.parentId) li.append(btn('حذف', () => act('categories', c.id, null, 'delete')));
      return li; }));
  }
  const f = $('cat');
  f.parent.replaceChildren(...Object.entries(MAIN).map(([value,t]) => el('option', t, { value })));
  on(f, async () => {
    const b = F.writeBatch(db), ref = F.doc(F.collection(db,'categories'));
    b.set(ref, { name:f.name.value.trim(), parentId:f.parent.value, order:Number(f.order.value), active:true });
    log(b, 'create', `categories/${ref.id}`); await b.commit(); f.reset(); await refresh();
  });
  await refresh();
});
