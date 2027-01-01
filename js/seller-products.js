import { $, MAIN, el, on, guard } from './common.js';

async function shrink(file) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  const k = Math.min(1, 800 / Math.max(img.width, img.height));
  c.width = img.width * k; c.height = img.height * k;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const u = c.toDataURL('image/jpeg', .7);
  if (u.length > 130000) throw Error('اختر صورة أصغر.');
  return u;
}

guard('seller', async ({ F, db, user, me, all }) => {
  if (me.status !== 'active') throw Error('الحساب غير مفعل بعد.');
  $('app').hidden = false;
  $('state').textContent = 'المنتج الجديد أو المعدّل يظهر في السوق العام بعد اعتماد الإدارة.';
  const form = $('product'), rows = $('variant-rows');
  const field = name => form.elements.namedItem(name);
  const cats = await all('categories', F.where('active', '==', true));

  const fill = (select, parent, placeholder) => select.replaceChildren(
    el('option', placeholder, { value: '' }),
    ...cats.filter(c => c.parentId === parent).map(c => el('option', c.name, { value: c.id }))
  );
  field('main').replaceChildren(...Object.entries(MAIN).map(([value, label]) => el('option', label, { value })));
  const subs = () => { fill(field('sub'), field('main').value, 'اختر التصنيف'); fill(field('leaf'), field('sub').value, 'اختياري'); };
  field('main').onchange = subs;
  field('sub').onchange = () => fill(field('leaf'), field('sub').value, 'اختياري');
  subs();

  function addVariant(v = {}) {
    const box = el('div', null, { className: 'variant-editor' });
    const defs = [
      ['المقاس', 'text', v.size || ''],
      ['اسم اللون', 'text', v.color || ''],
      ['اللون', 'color', v.colorHex || '#222222'],
      ['الكمية', 'number', String(v.stock ?? 0)],
      ['حد التنبيه', 'number', String(v.minStock ?? 0)]
    ];
    for (const [label, type, value] of defs) {
      const l = el('label', label);
      const input = el('input', null, { type, value, required: true });
      if (type === 'number') { input.min = '0'; input.step = '1'; }
      l.append(input); box.append(l);
    }
    const del = el('button', 'حذف الخيار', { type: 'button' });
    del.onclick = () => box.remove();
    box.append(del); rows.append(box);
  }

  $('add-variant').onclick = () => addVariant();
  let products = [];
  async function refresh() {
    products = await all('products', F.where('sellerId', '==', user.uid));
    $('list').replaceChildren(...products.map(p => {
      const status = { pending: 'قيد المراجعة — غير ظاهر للزوار', approved: 'معتمد — ظاهر في المتجر العام', rejected: 'مرفوض — غير ظاهر للزوار' };
      const li = el('li', p.name + ' — ' + p.price + ' دج (' + (status[p.status] || p.status) + ') ');
      const edit = el('button', 'تعديل', { type: 'button' });
      edit.onclick = async () => {
        try {
          field('pid').value = p.id;
          field('name').value = p.name || '';
          field('price').value = p.price || '';
          field('desc').value = p.description || '';
          field('main').value = p.mainCategory || '';
          subs(); field('sub').value = p.categoryId || '';
          fill(field('leaf'), field('sub').value, 'اختياري');
          field('leaf').value = p.subcategoryId || '';
          field('images').value = '';
          rows.replaceChildren();
          const variants = await all('productVariants', F.where('productId', '==', p.id));
          variants.forEach(addVariant);
          if (!variants.length) addVariant();
          $('msg').textContent = 'تم تحميل بيانات المنتج وخياراته. عدّل ثم اضغط حفظ التعديلات.';
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (e) { $('msg').textContent = 'تعذر تحميل خيارات المنتج: ' + (e.message || e); }
      };
      li.append(edit); return li;
    }));
  }

  on(form, async () => {
    const oldId = field('pid').value;
    const old = products.find(p => p.id === oldId);
    const files = [...field('images').files].slice(0, 3);
    const images = files.length ? await Promise.all(files.map(shrink)) : old?.images;
    if (!images?.length) throw Error('أضف صورة واحدة على الأقل.');
    const variants = [...rows.children].map(row => {
      const a = row.querySelectorAll('input');
      return { size: a[0].value.trim(), color: a[1].value.trim(), colorHex: a[2].value, stock: Number(a[3].value), minStock: Number(a[4].value) };
    });
    if (!variants.length || variants.some(v => !v.size || !v.color || !Number.isInteger(v.stock) || v.stock < 0 || !Number.isInteger(v.minStock) || v.minStock < 0))
      throw Error('أدخل خياراً واحداً على الأقل، وتأكد من المقاس واللون والكميات.');
    if (new Set(variants.map(v => v.size + '|' + v.colorHex.toLowerCase())).size !== variants.length)
      throw Error('هناك خيار مكرر لنفس المقاس واللون.');
    if (old) {
      const existing = await all('productVariants', F.where('productId', '==', old.id));
      const nextIds = new Set(variants.map(v => old.id + '_' + encodeURIComponent(v.size) + '_' + v.colorHex.slice(1).toLowerCase()));
      if (existing.some(v => !nextIds.has(v.id)))
        throw Error('لا تحذف أو تغيّر مقاس/لون خيار محفوظ حتى لا يبقى مخزونه قابلاً للطلب. اجعل كميته صفراً، ثم أضف الخيار الجديد.');
    }
    if (!field('main').value || !field('sub').value) throw Error('اختر القسم الرئيسي والتصنيف.');

    const productRef = old ? F.doc(db, 'products', old.id) : F.doc(F.collection(db, 'products'));
    const productData = {
      sellerId: user.uid, name: field('name').value.trim(), description: field('desc').value.trim(),
      price: Number(field('price').value), mainCategory: field('main').value,
      categoryId: field('sub').value, subcategoryId: field('leaf').value,
      images, status: 'pending', createdAt: old?.createdAt || F.serverTimestamp()
    };
    if (!productData.name || !Number.isInteger(productData.price) || productData.price < 1) throw Error('تحقق من اسم المنتج والسعر.');
    await F.setDoc(productRef, productData);

    for (const v of variants) {
      const id = productRef.id + '_' + encodeURIComponent(v.size) + '_' + v.colorHex.slice(1).toLowerCase();
      const variantRef = F.doc(db, 'productVariants', id);
      const previous = (await F.getDoc(variantRef)).data();
      const logRef = F.doc(F.collection(db, 'inventoryLogs'));
      const before = previous?.stock || 0;
      const batch = F.writeBatch(db);
      batch.set(variantRef, { sellerId: user.uid, productId: productRef.id, ...v, lastLogId: logRef.id });
      batch.set(logRef, {
        sellerId: user.uid, actorId: user.uid, productId: productRef.id, variantId: id,
        size: v.size, color: v.color, colorHex: v.colorHex, before, after: v.stock,
        type: !previous ? 'initial' : v.stock >= before ? 'in' : 'out',
        reason: 'تحديث خيارات المنتج', at: F.serverTimestamp()
      });
      await batch.commit();
    }
    form.reset(); field('pid').value = ''; rows.replaceChildren(); addVariant();
    await refresh();
  });
  addVariant();
  await refresh();
});
