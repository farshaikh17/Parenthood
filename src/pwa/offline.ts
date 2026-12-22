/** Every page of Parenthood keeps itself for later, so it opens without a signal. */
export function keepForOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    const script = new URL(import.meta.env.BASE_URL + 'sw.js', document.baseURI);
    void navigator.serviceWorker.register(script, { updateViaCache: 'none' })
      .catch(() => console.warn('Offline access could not be set up.'));
  });
}
