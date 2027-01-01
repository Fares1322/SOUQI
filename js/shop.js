import { load } from './firebase.js';
import { $, el, say, fail } from './common.js';
import { WILAYAS } from './wilayas.js';
const read = () => { try { return JSON.parse(localStorage.getItem('cart')) || []; } catch { return []; } };
const write = c => localStorage.setItem('cart', JSON.stringify(c));
try {
  const fb = await load(), { F, db, A, auth } = fb;
  const get = async (c, id) => (await F.getDoc(F.doc(db,c,id))).data();
  if ($('item')) {
    const pid = new URLSearchParams(location.search).get('id'), p = await get('products', pid);
    const vs = (await F.getDocs(F.query(F.collection(db,'productVariants'), F.where('productId','==',pid)))).docs.filter(d => d.data().stock > 0);
    const pick = el('select'), qty = el('input', null, { type:'number', min:1, max:5, value:1 });
    const swatches = el('div', null, { className:'product-swatches', role:'group', 'aria-label':'ألوان المنتج' });
    const colors = [...new Map(vs.map(d => [d.data().colorHex || d.data().color, d.data()])).values()];
    for (const c of colors) { const dot=el('button',null,{type:'button',className:'color-dot',title:c.color,style:'background-color:'+( /^#[0-9a-f]{6}$/i.test(c.colorHex||'') ? c.colorHex : '#888888'),onclick:()=>{const match=vs.find(d=>(d.data().colorHex||d.data().color)===(c.colorHex||c.color));if(match)pick.value=match.id;}}); swatches.append(dot); }
    pick.append(...vs.map(d => el('option', `${d.data().size}، ${d.data().color}`, { value:d.id })));
    const add = el('button', vs.length ? 'أضف إلى السلة' : 'نفد المخزون', { className:'main', disabled:!vs.length, onclick: () => {
      const n = Math.floor(Number(qty.value)), v = vs.find(d => d.id === pick.value).data();
      if (n < 1 || n > 5 || n > v.stock) return say('الكمية غير متوفرة (5 كحد أقصى).');
      write([...read().filter(i => i.vid !== pick.value), { pid, vid:pick.value, qty:n, label:`${p.name}، ${v.size}، ${v.color}` }]); say('أضيف إلى السلة.'); } });
    $('item').append(...p.images.map(src => el('img', null, { src, alt:p.name, width:200 })), el('h1', p.name), el('p', p.description), el('b', `${p.price} دج`), swatches, pick, qty, add);
  } else {
    const f = $('checkout');
    f.wilaya.append(el('option', 'اختر الولاية', { value:'' }), ...WILAYAS.map(w => el('option', w)));
    async function draw() {
      const rows = [];
      for (const i of read()) {
        const li = el('li', `${i.label} × ${i.qty} `);
        try {
          const p = await get('products', i.pid), r = await get('shipping', p.sellerId);
          const ship = r ? ((r.wilayas?.[f.wilaya.value]?.[f.delivery.value] ?? r[f.delivery.value])) : null;
          Object.assign(i, { price:p.price, sellerId:p.sellerId, ship });
          li.append(el('b', ship === null ? `${p.price * i.qty} دج، البائع لم يحدد التوصيل بعد` : `${p.price * i.qty} + توصيل ${ship} = ${p.price * i.qty + ship} دج`));
        } catch { li.append(el('b','لم يعد متوفراً')); }
        li.append(el('button','إزالة',{ type:'button', onclick: () => { write(read().filter(x => x.vid !== i.vid)); draw(); } }));
        rows.push({ li, i });
      }
      $('items').replaceChildren(...rows.map(r => r.li)); f.hidden = !rows.length; $('none').hidden = !!rows.length;
      return rows.map(r => r.i);
    }
    let shown = await draw();
    f.wilaya.onchange = f.delivery.onchange = async () => { shown = await draw(); };
    f.onsubmit = async ev => {
      ev.preventDefault(); const user = auth.currentUser;
      if (!user) return say('سجل الدخول بحساب زبون أولاً من «حسابي».');
      const button = f.querySelector('button'); button.disabled = true;
      let completed = 0;
      try {
        const before = JSON.stringify(shown.map(i => [i.price, i.ship])); shown = await draw();
        if (JSON.stringify(shown.map(i => [i.price, i.ship])) !== before) return say('تغير السعر، راجع المبلغ ثم أكد.');
        if (shown.some(i => i.ship == null || !i.sellerId)) throw Error('تعذر إتمام الطلب: تأكد أن كل البائعين حددوا أسعار التوصيل لهذه الولاية.');
        const checked = await Promise.all(shown.map(async i => {
          const v = await get('productVariants', i.vid);
          if (!v || v.productId !== i.pid || v.sellerId !== i.sellerId || v.stock < i.qty)
            throw Error('الكمية أو المنتج تغيّر ولم يعد متاحاً: ' + i.label + '. حدّث السلة ثم أعد المحاولة.');
          return { i, v };
        }));
        for (const { i, v } of checked) {
          const order = F.doc(F.collection(db,'orders')), vref = F.doc(db,'productVariants',i.vid);
          const batch = F.writeBatch(db), at = F.serverTimestamp();
          batch.set(order, { customerId:user.uid, sellerId:i.sellerId, productId:i.pid, variantId:i.vid, label:i.label, qty:i.qty, price:i.price, shipping:i.ship, total:i.price*i.qty+i.ship,
            fullName:f.fullName.value.trim(), phone:f.phone.value.trim(), wilaya:f.wilaya.value, commune:f.commune.value.trim(), address:f.address.value.trim(), delivery:f.delivery.value,
            source:'store', status:'new', history:{ new:{ by:user.uid, at } }, createdAt:at });
          batch.update(vref, { stock:v.stock - i.qty, lastLogId:order.id });
          batch.set(F.doc(db,'inventoryLogs',order.id), { sellerId:i.sellerId, actorId:user.uid, productId:i.pid, variantId:i.vid, size:v.size, color:v.color, before:v.stock, after:v.stock - i.qty, type:'order', reason:'طلب جديد', at });
          await batch.commit();
          write(read().filter(x => x.vid !== i.vid));
          completed++;
        }
        say('تم إرسال جميع طلبات السلة بنجاح. تابعها من «طلباتي».');
        await draw();
      } catch (e) {
        if (completed) say('تم إرسال ' + completed + ' طلب/طلبات بنجاح. بقيت الأصناف الأخرى في السلة ولم تُخصم من المخزون.');
        else fail(e);
      } finally { button.disabled = false; }
    };
  }
} catch (e) { fail(e); }
