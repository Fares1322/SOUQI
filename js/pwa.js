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
  alert('لتثبيت سوقي: افتح قائمة المتصفح ⋮ ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».');
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(error => console.warn('PWA service worker:', error)));
}
