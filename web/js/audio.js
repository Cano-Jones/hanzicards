// Speech for the sound buttons: the voices the device already has (Web Speech API), no audio files.

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const supported = Boolean(synth) && typeof SpeechSynthesisUtterance !== 'undefined';

let voices = [];
const isChinese = (v) => /^zh/i.test(v.lang) || /chinese|mandarin|普通话|中文/i.test(v.name);
// Offline voices first (online ones need a network round trip before they start), then zh-CN before other variants
const rank = (v) => (v.localService ? 0 : 2) + (/^zh[-_]CN/i.test(v.lang) ? 0 : 1);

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

// cancel() right before speak() can add a noticeable delay on Android, so it only runs when something is queued
const cancelIfBusy = () => { if (synth.speaking || synth.pending) synth.cancel(); };
export function stop() { if (supported) cancelIfBusy(); }

// Silent utterance on the first touch, so the speech engine is already started when the first button is tapped
export function warmUp() {
  if (!supported) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    synth.speak(u);
  } catch { /* nothing to warm up */ }
}

// Reads `text` (braces removed). `onEnd(error)` runs when it finishes, fails or is interrupted.
export function speak(text, { rate = 1, voiceURI = '', onEnd = () => {} } = {}) {
  const clean = String(text).replace(/[{}]/g, '').trim();
  if (!supported || !clean) return false;
  try {
    cancelIfBusy();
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
