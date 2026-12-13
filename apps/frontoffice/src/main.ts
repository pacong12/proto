import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import './style.css';
import './motion.css';
import 'vue-sonner/style.css';
import { initAnalytics } from './lib/analytics';
import { applyRouteSeo } from './lib/seo';
import { preloadAppKitForReturningUser } from './lib/appkit-loader';
import { followReducedMotion } from './lib/reduced-motion';
import { installGlobalErrorReporting, reportClientError } from './lib/client-errors';
import { detectMiniApp, installMiniApp } from './lib/telegram-mini-app';

followReducedMotion();
// Before the router starts: Telegram's launch parameters are in the first URL's hash.
if (detectMiniApp()) installMiniApp(router);

const app = createApp(App);

app.config.errorHandler = (err, _instance, info) => {
  const error = err as Error;
  console.error('[Goton App Error]', error?.message || String(err), error?.stack, info);
  reportClientError('vue', err);
};
router.onError((err) => {
  console.error('[Router Error]', err?.message, err?.stack);
  reportClientError('router', err);
});
installGlobalErrorReporting();

// Per-route title, description, canonical URL (production domain) and social tags.
router.afterEach((to) => applyRouteSeo(to));

app.use(router);
app.mount('#app');
initAnalytics();
preloadAppKitForReturningUser();
