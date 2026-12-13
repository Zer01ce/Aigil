// Daftarkan Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(() => console.log('Service Worker terdaftar'))
      .catch(err => console.error('Gagal mendaftarkan SW:', err));
  });
}

// 1. Konfigurasi Menu Latihan dengan File MP3
const trainingModes = {
  agility: {
    name: "Arah Gerak",
    cues: [
      { text: "KIRI DEPAN", color: "#ef4444", audio: "./sounds/kiri depan.mp3" },
      { text: "KANAN DEPAN", color: "#3b82f6", audio: "./sounds/kanan depan.mp3" },
      { text: "KIRI BELAKANG", color: "#22c55e", audio: "./sounds/kiri belakang.mp3" },
      { text: "KANAN BELAKANG", color: "#eab308", audio: "./sounds/kanan belakang.mp3" }
    ]
  },
  color: {
    name: "Warna Cone",
    cues: [
      { text: "MERAH", color: "#ef4444", audio: "./sounds/merah.mp3" },
      { text: "BIRU", color: "#3b82f6", audio: "./sounds/biru.mp3" },
      { text: "HIJAU", color: "#22c55e", audio: "./sounds/hijau.mp3" },
      { text: "KUNING", color: "#eab308", audio: "./sounds/kuning.mp3" }
    ]
  }
};

let currentMode = 'agility';
// Gunakan 1 objek Audio tunggal agar izin autoplay tetap terjaga sepanjang sesi
const audioPlayer = new Audio();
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
  });
});

// 2. Fungsi Pemutar File MP3 Instan
function playAudio(audioPath) {
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  audioPlayer.volume = 1;
  // encodeURI memastikan spasi pada nama file (misal "kiri depan.mp3") tetap terbaca aman
  audioPlayer.src = encodeURI(audioPath);
  
  audioPlayer.play().catch(err => {
    console.error("Gagal memutar audio:", err);
    subInfoEl.innerText = `Error audio (${audioPath}): ${err.message}`;
  });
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

// Jalankan Stimulus Acak
function triggerCue() {
  if (!isRunning) return;

  const minMs = parseFloat(document.getElementById('minDelay').value) * 1000;
  const maxMs = parseFloat(document.getElementById('maxDelay').value) * 1000;

  const activeCues = trainingModes[currentMode].cues;
  const randomCue = activeCues[Math.floor(Math.random() * activeCues.length)];
  
  repCount++;
  repCountEl.innerText = repCount;

  // Tampilkan visual & putar MP3
  document.body.style.backgroundColor = randomCue.color;
  stimulusEl.innerText = randomCue.text;
  subInfoEl.innerText = "";
  playAudio(randomCue.audio);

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

  // UNLOCK AUDIO: Pancing browser HP tepat saat klik terjadi
  const sampleAudio = trainingModes[currentMode].cues[0].audio;
  audioPlayer.src = encodeURI(sampleAudio);
  audioPlayer.volume = 0; // Bisukan sementara saat pancingan
  audioPlayer.play().then(() => {
    audioPlayer.pause();
    audioPlayer.currentTime = 0;
    audioPlayer.volume = 1; // Kembalikan volume normal untuk cue berikutnya
  }).catch(err => {
    console.warn("Unlock audio peringatan:", err);
  });

  requestWakeLock();
  
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "BERSIAP";
  subInfoEl.innerText = `Latihan: ${trainingModes[currentMode].name}`;

  timer = setTimeout(triggerCue, 2000);
});

stopBtn.addEventListener('click', () => {
  isRunning = false;
  clearTimeout(timer);
  clearTimeout(resetTimer);
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  releaseWakeLock();

  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "SELESAI";
  subInfoEl.innerText = `Total repetisi: ${repCount}`;

  startBtn.style.display = 'inline-block';
  setupPanel.style.display = 'flex';
  stopBtn.style.display = 'none';
});
