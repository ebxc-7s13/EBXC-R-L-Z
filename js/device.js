// Phone, tablet or computer? Decides what is downloaded, how sharp it is drawn, and which controls appear.
const Q = new URLSearchParams(location.search), ua = navigator.userAgent, tp = navigator.maxTouchPoints || 0, mq = s => matchMedia(s).matches;
const padUA = /iPad|Tablet|PlayBook|Silk/i.test(ua) || /Android/i.test(ua) && !/Mobile/i.test(ua) || /Macintosh/.test(ua) && tp > 1; // iPads call themselves Macs
const phoneUA = !padUA && (navigator.userAgentData?.mobile === true || /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(ua));
const finger = phoneUA || padUA || tp > 0 && mq('(pointer:coarse)') && !mq('(any-hover:hover)'), forced = Q.get('ui');
const kind = forced === 'pc' ? 'pc' : forced === 'phone' ? 'phone' : forced === 'tablet' ? 'tablet' : !finger ? 'pc' : phoneUA || Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || (kind === 'pc' ? 8 : 4);
export const device = { kind, touch: kind !== 'pc', phone: kind === 'phone', cores, mem, tier: kind === 'phone' ? 'low' : kind === 'tablet' ? (mem >= 6 && cores >= 8 ? 'medium' : 'low') : mem <= 4 && cores <= 4 ? 'low' : mem <= 4 || cores <= 4 ? 'medium' : 'high' };
