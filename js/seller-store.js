import { $,on,guard } from './common.js';
guard('seller',async({F,db,user,me})=>{
 const f=$('store'),ref=F.doc(db,'stores',user.uid),pub=F.doc(db,'publicStores',user.uid);
 $('app').hidden=false;
 const d=(await F.getDoc(ref)).data()||{};
 for(const k of ['name','wilaya','phone'])f[k].value=d[k]||'';
 $('state').textContent=me.status==='active'?'احفظ بياناتك ليظهر متجرك في السوق العام.':'متجرك لن يظهر للزوار حتى تفعيل حساب البائع من الإدارة.';
 on(f,async()=>{
  if(me.status!=='active')throw Error('يجب تفعيل حساب البائع أولاً.');
  const name=f.name.value.trim(),wilaya=f.wilaya.value.trim(),phone=f.phone.value.trim();
  if(!name||!wilaya||!/^0[0-9]{8,9}$/.test(phone))throw Error('تحقق من اسم المتجر والولاية ورقم الهاتف.');
  const b=F.writeBatch(db),at=F.serverTimestamp();
  b.set(ref,{ownerId:user.uid,name,wilaya,phone});
  b.set(pub,{ownerId:user.uid,name,wilaya,updatedAt:at});
  await b.commit();
  $('state').textContent='تم حفظ بيانات المتجر وتحديث ظهوره في السوق العام.';
 });
});