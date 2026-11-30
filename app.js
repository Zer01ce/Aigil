// Daftarkan Service Worker untuk mode Offline
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('Service Worker terdaftar'))
      .catch(err => console.error('Gagal mendaftarkan SW:', err));
  });
}

// Daftar stimulus: Teks, Warna Layar, dan Frekuensi Nada Beep (Hz)
const cues = [
  { text: "KIRI", color: "#ef4444", freq: 523.25 },   // Merah - Nada C5
  { text: "KANAN", color: "#3b82f6", freq: 659.25 },  // Biru - Nada E5
  { text: "MAJU", color: "#22c55e", freq: 783.99 },   // Hijau - Nada G5
  { text: "MUNDUR", color: "#eab308", freq: 440.00 }  // Kuning - Nada A4
];

let audioCtx = null;
let timer = null;
let resetTimer = null;
let isRunning = false;
let repCount = 0;
let wakeLock = null;

const stimulusEl = document.getElementById('stimulus');
const subInfoEl = document.getElementById('sub-info');
const repCountEl = document.getElementById('rep-count');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const settingsPanel = document.getElementById('settings-panel');

// Fungsi menghasilkan bunyi beep murni tanpa file MP3
function playBeep(frequency, duration = 0.25, type = 'sine') {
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

  // Atur volume agar tidak pecah/berisik di awal & akhir nada
  gainNode.gain.setValueAtTime(0.8, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
}

// Mencegah layar HP mati otomatis selama latihan
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (err) {
    console.log('Wake Lock tidak didukung/ditolak:', err);
  }
}

function releaseWakeLock() {
  if (wakeLock !== null) {
    wakeLock.release().then(() => { wakeLock = null; });
  }
}

function triggerCue() {
  if (!isRunning) return;

  const minMs = parseFloat(document.getElementById('minDelay').value) * 1000;
  const maxMs = parseFloat(document.getElementById('maxDelay').value) * 1000;

  // Pilih instruksi secara acak
  const randomCue = cues[Math.floor(Math.random() * cues.length)];
  
  repCount++;
  repCountEl.innerText = repCount;

  // Ubah tampilan dan bunyikan beep
  document.body.style.backgroundColor = randomCue.color;
  stimulusEl.innerText = randomCue.text;
  subInfoEl.innerText = "";
  playBeep(randomCue.freq, 0.3, 'triangle');

  // Kembalikan layar ke kondisi netral setelah 1 detik
  resetTimer = setTimeout(() => {
    if (!isRunning) return;
    document.body.style.backgroundColor = "#111827";
    stimulusEl.innerText = "...";
  }, 1000);

  // Hitung jeda acak berikutnya
  const nextDelay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  timer = setTimeout(triggerCue, nextDelay);
}

startBtn.addEventListener('click', () => {
  isRunning = true;
  repCount = 0;
  repCountEl.innerText = "0";
  startBtn.style.display = 'none';
  settingsPanel.style.display = 'none';
  stopBtn.style.display = 'inline-block';

  requestWakeLock();
  
  // Hitung mundur persiapan 2 detik
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "BERSIAP";
  subInfoEl.innerText = "Fokus pada suara & warna...";
  playBeep(330, 0.15); // Beep persiapan

  timer = setTimeout(triggerCue, 2000);
});

stopBtn.addEventListener('click', () => {
  isRunning = false;
  clearTimeout(timer);
  clearTimeout(resetTimer);
  releaseWakeLock();

  playBeep(220, 0.4, 'sawtooth'); // Beep tanda berhenti
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "SELESAI";
  subInfoEl.innerText = `Total repetisi: ${repCount}`;

  startBtn.style.display = 'inline-block';
  settingsPanel.style.display = 'flex';
  stopBtn.style.display = 'none';
});
