// Speech for the sound buttons: the voices the device already has (Web Speech API), no audio files.

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const supported = Boolean(synth) && typeof SpeechSynthesisUtterance !== 'undefined';

let voices = [];
const isChinese = (v) => /^zh/i.test(v.lang) || /chinese|mandarin|普通话|中文/i.test(v.name);
const rank = (v) => (/^zh[-_]CN/i.test(v.lang) ? 0 : 2) + (v.localService ? 0 : 1);   // zh-CN first, then offline ones

function refresh() {
  voices = supported ? synth.getVoices().filter(isChinese).sort((a, b) => rank(a) - rank(b)) : [];
  return voices;
}
export const chineseVoices = () => (voices.length ? voices : refresh());

// Voices load asynchronously in most browsers: `callback(voices)` runs now and whenever the list changes
export function watchVoices(callback) {
  if (!supported) return;
  const update = () => callback(refresh());
  synth.addEventListener('voiceschanged', update);
  update();
  setTimeout(update, 800);   // some browsers never fire the event
}

export function stop() { if (supported) synth.cancel(); }

// Reads `text` (braces removed). `onEnd(error)` runs when it finishes, fails or is interrupted.
export function speak(text, { rate = 1, voiceURI = '', onEnd = () => {} } = {}) {
  const clean = String(text).replace(/[{}]/g, '').trim();
  if (!supported || !clean) return false;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    const v = chineseVoices().find((x) => x.voiceURI === voiceURI) || chineseVoices()[0];
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'zh-CN'; }
    u.rate = rate;
    u.onend = () => onEnd();
    u.onerror = (e) => onEnd(e.error || 'error');
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}
