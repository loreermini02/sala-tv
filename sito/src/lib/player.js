// Il player di YouTube, caricato solo quando serve.
let api;
export const preparaPlayer = () => api ??= new Promise((si, no) => {
  if (window.YT?.Player) return si(window.YT);
  const s = document.createElement('script'), via = () => { api = null; s.remove(); no(new Error('player')); }, t = setTimeout(via, 12000);
  window.onYouTubeIframeAPIReady = () => { clearTimeout(t); si(window.YT); };
  s.src = 'https://www.youtube.com/iframe_api'; s.async = true; s.onerror = () => { clearTimeout(t); via(); };
  document.head.append(s);
});
