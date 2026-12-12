let context = null;
let unlocked = false;

function ensureContext() {
  if (context) return context;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    context = new AudioContextClass();
  } catch {
    context = null;
  }
  return context;
}

/** Must be called from a user gesture (login click, sound test button). */
export function unlockAudio() {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    unlocked = true;
  } catch {
    /* ignore */
  }
}

export function isAudioUnlocked() {
  return unlocked && context?.state === "running";
}

function chime(volume = 0.35) {
  const ctx = ensureContext();
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const notes = [
    { freq: 880, at: 0, length: 0.32 },
    { freq: 1174.66, at: 0.18, length: 0.34 },
    { freq: 1567.98, at: 0.36, length: 0.55 },
  ];
  notes.forEach(({ freq, at, length }) => {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = freq;
    const start = now + at;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
  });
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "uz-UZ";
    utterance.rate = 0.94;
    utterance.pitch = 1;
    utterance.volume = 1;
    const voices = window.speechSynthesis.getVoices();
    const uzbek = voices.find((voice) => /^uz/i.test(voice.lang));
    const turkish = voices.find((voice) => /^tr/i.test(voice.lang));
    if (uzbek) utterance.voice = uzbek;
    else if (turkish) utterance.voice = turkish;
    window.speechSynthesis.speak(utterance);
  } catch {
    /* speech is a progressive enhancement */
  }
}

/**
 * Plays a chime and optionally speaks the notification in Uzbek.
 * Browsers only allow audio after a user gesture, so unlockAudio()
 * is called on login and on the first click anywhere.
 */
export function announce(title, body, { speech = true, volume } = {}) {
  if (!unlocked) unlockAudio();
  chime(volume);
  if (speech) speak([title, body].filter(Boolean).join(". "));
}

export function playChime() {
  if (!unlocked) unlockAudio();
  chime();
}
