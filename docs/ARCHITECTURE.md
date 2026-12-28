# SOUQI | سوقي
## 1. الهندسة
صفحات ثابتة (HTML/JS) ← Firebase Auth ← Firestore (الصلاحيات في القواعد) ← Storage (الصور).
العمليات الحساسة (الطلب، حجز المخزون، العمولة، السحب) في Cloud Functions فقط داخل مجلد منفصل `functions/` (تتطلب خطة Blaze وNode على الخادم فقط). App Check قبل النشر.

## 2. قاعدة البيانات (كل المبالغ أعداد صحيحة بالدينار)
| المجموعة | أهم الحقول |
|---|---|
| users/{uid} | name, email, role, status, createdAt |
| sellers, affiliates, customers/{uid} | ملف خاص بكل دور |
| stores/{id} | ownerId, name, logo, status |
| categories/{id} | name, parentId, order, active |
| products/{id} | sellerId, storeId, mainCategory, categoryId, name, price, images, status |
| productVariants/{id} | productId, sellerId, size, color, stock, reserved, minStock |
| inventoryLogs | productId, variantId, sellerId, before, after, type, actorId, reason, at |
| carts/{uid} | items |
| orders/{id} | number, customerId, sellerId (بائع واحد لكل طلب), affiliateId, source, status, totals{products,shipping,commission,platformFee,sellerDue} |
| orderItems, orderStatusHistory | orderId, sellerId, لقطة السعر، الحالة، المنفذ، الوقت |
| affiliateLinks, landingPages | affiliateId, productId, margin, visits |
| commissions/{orderId} | معرّف الطلب = معرّف العمولة، لمنع الاحتساب مرتين |
| financialLedger | قيود إضافة فقط |
| payoutRequests | affiliateId, amount, status |
| shippingMethods, shippingZones | sellerId, wilaya, home, office |
| wilayas, communes, reviews, notifications, disputes, platformSettings, adminLogs | |

## 3. الصلاحيات
| العملية | زبون | بائع | مسوق | إدارة |
|---|---|---|---|---|
| تعديل الدور | لا | لا | لا | من Console/الخادم |
| المنتجات والمخزون | قراءة المعتمد | الخاص به | قراءة المعتمد | مراقبة وإيقاف |
| الطلبات | طلباته | طلبات منتجاته | ملخص إحالاته دون بيانات الزبون | الكل |
| العمولات والرصيد | لا | لا | قراءة الخاص | عبر الخادم |
| طلب سحب | لا | لا | عبر الخادم | مراجعة |
| التصنيفات والإعدادات | قراءة | قراءة | قراءة | إدارة |

## 4. المجلدات
`index.html auth.html css/ js/ docs/ firestore.rules` ثم لاحقا: `seller/ customer/ affiliate/ admin/ functions/ storage.rules`

## 5. خارطة الطريق
1 التأسيس والدخول والأدوار والرئيسية ← 2 البائع والمنتجات والمخزون ← 3 الزبون والسلة والطلب COD والتوصيل ← 4 المسوق ← 5 الإدارة والسحب ← 6 الاختبارات والنشر.

## الإعداد
1. أنشئ مشروع Firebase جديدا، فعّل Email/Password وFirestore.
2. ضع بياناتك في `js/firebase-config.js`، وانشر `firestore.rules`.
3. الإدارة: سجّل حسابا عاديا ثم غيّر من Console: role=admin وstatus=active.
4. التصنيفات: وثيقة في categories بالحقول name, order (رقم), active (true)، ومعرّفها: women, men, kids, women-acc, men-acc.
