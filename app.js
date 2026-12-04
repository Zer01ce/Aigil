// Daftarkan Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('Service Worker terdaftar'))
      .catch(err => console.error('Gagal mendaftarkan SW:', err));
  });
}

// Konfigurasi 2 Menu Latihan
const trainingModes = {
  agility: {
    name: "Arah Gerak",
    cues: [
      { text: "KIRI", color: "#ef4444", freq: 523.25 },   // Merah - C5
      { text: "KANAN", color: "#3b82f6", freq: 659.25 },  // Biru - E5
      { text: "MAJU", color: "#22c55e", freq: 783.99 },   // Hijau - G5
      { text: "MUNDUR", color: "#eab308", freq: 440.00 }  // Kuning - A4
    ]
  },
  color: {
    name: "Warna Cone",
    cues: [
      { text: "MERAH", color: "#ef4444", freq: 440.00 },
      { text: "BIRU", color: "#3b82f6", freq: 554.37 },
      { text: "HIJAU", color: "#22c55e", freq: 659.25 },
      { text: "KUNING", color: "#eab308", freq: 880.00 }
    ]
  }
};

let currentMode = 'agility';
let audioCtx = null;
let timer = null;
let resetTimer = null;
let isRunning = false;
let repCount = 0;
let wakeLock = null;

// Elemen DOM
const stimulusEl = document.getElementById('stimulus');
const subInfoEl = document.getElementById('sub-info');
const repCountEl = document.getElementById('rep-count');
const activeModeLabel = document.getElementById('active-mode-label');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const setupPanel = document.getElementById('setup-panel');
const modeButtons = document.querySelectorAll('.mode-btn');

// Logika Pemilihan Menu Latihan
modeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    modeButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentMode = btn.getAttribute('data-mode');
    activeModeLabel.innerText = `Mode: ${trainingModes[currentMode].name}`;
    playBeep(600, 0.08); // Umpan balik suara klik ringan
  });
});

// Generator Nada Beep
function playBeep(frequency, duration = 0.25, type = 'triangle') {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audioCtx.currentTime);

  gainNode.gain.setValueAtTime(0.8, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
}

// Wake Lock (Layar Anti Mati)
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (err) {
    console.log('Wake Lock tidak didukung:', err);
  }
}

function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release().then(() => { wakeLock = null; });
  }
}

// Jalankan Stimulus Acak sesuai Mode yang dipilih
function triggerCue() {
  if (!isRunning) return;

  const minMs = parseFloat(document.getElementById('minDelay').value) * 1000;
  const maxMs = parseFloat(document.getElementById('maxDelay').value) * 1000;

  const activeCues = trainingModes[currentMode].cues;
  const randomCue = activeCues[Math.floor(Math.random() * activeCues.length)];
  
  repCount++;
  repCountEl.innerText = repCount;

  document.body.style.backgroundColor = randomCue.color;
  stimulusEl.innerText = randomCue.text;
  subInfoEl.innerText = "";
  playBeep(randomCue.freq, 0.3, 'triangle');

  resetTimer = setTimeout(() => {
    if (!isRunning) return;
    document.body.style.backgroundColor = "#111827";
    stimulusEl.innerText = "...";
  }, 1000);

  const nextDelay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  timer = setTimeout(triggerCue, nextDelay);
}

startBtn.addEventListener('click', () => {
  isRunning = true;
  repCount = 0;
  repCountEl.innerText = "0";
  startBtn.style.display = 'none';
  setupPanel.style.display = 'none';
  stopBtn.style.display = 'inline-block';

  requestWakeLock();
  
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "BERSIAP";
  subInfoEl.innerText = `Latihan: ${trainingModes[currentMode].name}`;
  playBeep(330, 0.15, 'sine');

  timer = setTimeout(triggerCue, 2000);
});

stopBtn.addEventListener('click', () => {
  isRunning = false;
  clearTimeout(timer);
  clearTimeout(resetTimer);
  releaseWakeLock();

  playBeep(220, 0.4, 'sawtooth');
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "SELESAI";
  subInfoEl.innerText = `Total repetisi: ${repCount}`;

  startBtn.style.display = 'inline-block';
  setupPanel.style.display = 'flex';
  stopBtn.style.display = 'none';
});
