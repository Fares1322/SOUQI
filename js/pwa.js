const style = document.createElement('style');
style.textContent = '.souqi-install{position:fixed;z-index:1000;bottom:82px;inset-inline-start:16px;border:1px solid #c9a65b;border-radius:999px;background:#123d32;color:#fff;padding:11px 18px;font:700 14px Tajawal,Arial,sans-serif;box-shadow:0 5px 18px #0002;cursor:pointer}.souqi-install[hidden]{display:none}@media(min-width:760px){.souqi-install{bottom:22px}}';
document.head.append(style);
const installButton = document.createElement('button');
installButton.type = 'button';
installButton.className = 'souqi-install';
installButton.textContent = 'تثبيت سوقي';
installButton.setAttribute('aria-label', 'تثبيت سوقي كتطبيق');
installButton.hidden = true;
document.addEventListener('DOMContentLoaded', () => document.body.append(installButton));
let installPrompt = null;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  installButton.hidden = true;
});
installButton.addEventListener('click', async () => {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    installButton.hidden = true;
    return;
  }
  alert('لتثبيت سوقي: افتح قائمة Chrome ⋮ ثم اختر «تثبيت التطبيق». لا تختَر «إضافة إلى الشاشة الرئيسية» لأنها تنشئ اختصاراً عادياً.');
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(registration => registration.update()).catch(error => console.warn('PWA service worker:', error)));
}
