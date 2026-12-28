import { $, el, say, fail, on, guard } from './common.js';
import { WILAYAS } from './wilayas.js';
const AR = { new:'جديد', review:'قيد المراجعة', processing:'قيد المعالجة', confirmed:'تم التأكيد', preparing:'قيد التجهيز', shipped:'تم الشحن', delivered:'تم التسليم', failed:'تعذر التسليم', returned:'مرتجع', cancelled:'ملغي' };
const NEXT = { new:['review','processing','confirmed','cancelled'], review:['processing','confirmed','cancelled'], processing:['confirmed','cancelled'], confirmed:['preparing','cancelled'], preparing:['shipped','cancelled'], shipped:['delivered','failed'], failed:['returned'], delivered:['returned'] };
guard(['customer','seller','admin'], async ({ F, db, user, me, all }) => {
  $('app').hidden = false;
  async function move(o, status) {
    const at = F.serverTimestamp(), b = F.writeBatch(db);
    const data = { status, [`history.${status}`]:{ by:user.uid, at } };
    if (status === 'shipped') { const t = $(`t-${o.id}`).value.trim(); if (!t) return say('أدخل شركة التوصيل ورقم التتبع.'); data.tracking = t; }
    b.update(F.doc(db,'orders',o.id), data);
    if (status === 'cancelled' || status === 'returned') {
      const vref = F.doc(db,'productVariants',o.variantId), v = (await F.getDoc(vref)).data(), id = `${o.id}_r`;
      b.update(vref, { stock:v.stock + o.qty, lastLogId:id });
      b.set(F.doc(db,'inventoryLogs',id), { sellerId:o.sellerId, actorId:user.uid, productId:o.productId, variantId:o.variantId, size:v.size, color:v.color, before:v.stock, after:v.stock + o.qty, type:'restock', reason:AR[status], at });
    }
    await b.commit(); await draw();
  }
  async function draw() {
    const where = me.role === 'admin' ? [] : [F.where(`${me.role}Id`,'==',user.uid)];
    const orders = (await all('orders', ...where)).sort((a,b) => b.createdAt.toMillis() - a.createdAt.toMillis());
    $('list').replaceChildren(...orders.map(o => {
      const li = el('li');
      li.append(el('b', `SQ-${o.id.slice(0,8)}: ${AR[o.status]}`), el('p', `${o.label} × ${o.qty}. المنتج ${o.price*o.qty}، التوصيل ${o.shipping}، المجموع ${o.total} دج`),
        el('p', `${o.fullName}، ${o.phone}، ${o.wilaya}، ${o.commune}، ${o.address} (${o.delivery === 'home' ? 'المنزل' : 'المكتب'})`),
        el('small', Object.entries(o.history).sort((a,b) => a[1].at.toMillis() - b[1].at.toMillis()).map(([s,h]) => `${AR[s]}: ${h.at.toDate().toLocaleString('ar-DZ')}`).join(' ← ')));
      if (o.tracking) li.append(el('p', `التتبع: ${o.tracking}`));
      let next = me.role === 'customer' ? (o.status === 'new' ? ['cancelled'] : []) : NEXT[o.status] || [];
      if (next.includes('shipped')) li.append(el('input', null, { id:`t-${o.id}`, placeholder:'شركة التوصيل ورقم التتبع', maxLength:80 }));
      li.append(...next.map(s => el('button', AR[s], { type:'button', onclick: () => move(o, s).catch(fail) })));
      return li; }));
    if (!orders.length) $('list').append(el('li','لا توجد طلبات بعد.'));
  }
  if (me.role === 'seller') {
    const f = $('rates'), ref = F.doc(db,'shipping',user.uid); f.hidden = false;
    let rates = (await F.getDoc(ref)).data() || { wilayas:{} };
    f.wilaya.append(...WILAYAS.map(w => el('option', w)));
    const fill = () => { const r = f.wilaya.value ? rates.wilayas[f.wilaya.value] : rates; f.home.value = r?.home ?? ''; f.office.value = r?.office ?? ''; };
    f.wilaya.onchange = fill; fill();
    on(f, async () => {
      const price = { home:Number(f.home.value), office:Number(f.office.value) }, w = f.wilaya.value;
      if (!w) rates = { ...rates, ...price }; else { if (rates.home == null) throw new Error('rates'); rates.wilayas[w] = price; }
      await F.setDoc(ref, rates);
    });
  }
  await draw();
});
