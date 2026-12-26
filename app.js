// Daftarkan Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./SW.js')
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
let athleteName = '';
let sessionName = '';
let cueStartTime = null;
let isCueActive = false;
let currentCueText = '';
let responseRecords = [];

// Elemen DOM
const stimulusEl = document.getElementById('stimulus');
const subInfoEl = document.getElementById('sub-info');
const repCountEl = document.getElementById('rep-count');
const activeModeLabel = document.getElementById('active-mode-label');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const responseBtn = document.getElementById('responseBtn');
const setupPanel = document.getElementById('setup-panel');
const modeButtons = document.querySelectorAll('.mode-btn');
const athleteNameInput = document.getElementById('athleteName');
const sessionNameInput = document.getElementById('sessionName');
const resultPanel = document.getElementById('result-panel');
const resultRows = document.getElementById('resultRows');
const statsPanel = document.getElementById('stats-panel');
const chartsPanel = document.getElementById('charts-panel');
const averageStat = document.getElementById('averageStat');
const bestStat = document.getElementById('bestStat');
const worstStat = document.getElementById('worstStat');
const medianStat = document.getElementById('medianStat');
const interpretationPanel = document.getElementById('interpretation-panel');
const interpretationCategory = document.getElementById('interpretationCategory');
const interpretationText = document.getElementById('interpretationText');
const exportButtons = document.getElementById('export-buttons');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const exportPdfBtn = document.getElementById('exportPdfBtn');

let trendChart = null;
let distributionChart = null;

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
  currentCueText = randomCue.text;
  cueStartTime = performance.now();
  isCueActive = true;

  // Tampilkan visual & putar MP3
  document.body.style.backgroundColor = randomCue.color;
  stimulusEl.innerText = randomCue.text;
  subInfoEl.innerText = "Tekan RESPON secepat mungkin";
  responseBtn.style.display = "inline-block";
  responseBtn.disabled = false;
  playAudio(randomCue.audio);

  resetTimer = setTimeout(() => {
    if (!isRunning) return;
    document.body.style.backgroundColor = "#111827";
    stimulusEl.innerText = "...";
    isCueActive = false;
    cueStartTime = null;
    responseBtn.disabled = true;
    subInfoEl.innerText = "Menunggu stimulus berikutnya";
  }, 1000);

  const nextDelay = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;
  timer = setTimeout(triggerCue, nextDelay);
}

startBtn.addEventListener('click', () => {
  athleteName = athleteNameInput.value.trim();
  sessionName = sessionNameInput.value.trim();

  if (!athleteName) {
    athleteNameInput.focus();
    subInfoEl.innerText = "Nama atlet wajib diisi";
    return;
  }
  if (!sessionName) {
    sessionNameInput.focus();
    subInfoEl.innerText = "Nama sesi tes wajib diisi";
    return;
  }

  isRunning = true;
  repCount = 0;
  responseRecords = [];
  resultRows.innerHTML = "";
  resultPanel.style.display = "none";
  statsPanel.style.display = "none";
  chartsPanel.style.display = "none";
  interpretationPanel.style.display = "none";
  exportButtons.style.display = "none";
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
  subInfoEl.innerText = `${athleteName} | ${sessionName} | ${trainingModes[currentMode].name}`;

  timer = setTimeout(triggerCue, 2000);
});

responseBtn.addEventListener('click', () => {
  if (!isRunning) return;

  if (!isCueActive || cueStartTime === null) {
    subInfoEl.innerText = "Respons terlalu cepat (false start)";
    return;
  }

  const responseTime = Math.round(performance.now() - cueStartTime);
  const record = {
    trial: responseRecords.length + 1,
    stimulus: currentCueText,
    responseTime,
    athleteName,
    sessionName,
    mode: trainingModes[currentMode].name,
    recordedAt: new Date().toISOString()
  };

  responseRecords.push(record);
  addResultRow(record);
  saveSessionRecord(record);
  updateStatisticsAndCharts();

  clearTimeout(resetTimer);
  isCueActive = false;
  cueStartTime = null;
  responseBtn.style.display = "none";
  responseBtn.disabled = true;
  resultPanel.style.display = "block";
  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = `${responseTime} ms`;
  subInfoEl.innerText = "Respons tercatat";
});

function addResultRow(record) {
  const row = document.createElement('tr');
  row.innerHTML =
    `<td>${record.trial}</td>` +
    `<td>${escapeHtml(record.stimulus)}</td>` +
    `<td>${record.responseTime} ms</td>`;
  resultRows.appendChild(row);
  resultPanel.scrollTop = resultPanel.scrollHeight;
}

function escapeHtml(value) {
  const element = document.createElement('div');
  element.textContent = value;
  return element.innerHTML;
}

function saveSessionRecord(record) {
  const storedRecords = JSON.parse(localStorage.getItem('agilityReactionRecords') || '[]');
  storedRecords.push(record);
  localStorage.setItem('agilityReactionRecords', JSON.stringify(storedRecords));

  const sessionKey = `agilityReactionSession:${athleteName}:${sessionName}`;
  const storedSession = JSON.parse(localStorage.getItem(sessionKey) || '{"records":[]}');
  storedSession.records.push(record);
  storedSession.athleteName = athleteName;
  storedSession.sessionName = sessionName;
  storedSession.mode = trainingModes[currentMode].name;
  storedSession.updatedAt = record.recordedAt;
  localStorage.setItem(sessionKey, JSON.stringify(storedSession));
}

function calculateStatistics(records) {
  if (records.length === 0) return null;

  const times = records.map(record => record.responseTime).sort((a, b) => a - b);
  const average = Math.round(times.reduce((sum, time) => sum + time, 0) / times.length);
  const midpoint = Math.floor(times.length / 2);
  const median = times.length % 2 === 0
    ? Math.round((times[midpoint - 1] + times[midpoint]) / 2)
    : times[midpoint];

  return {
    average,
    median,
    best: times[0],
    worst: times[times.length - 1]
  };
}

function getInterpretation(statistics) {
  let category;
  let advice;

  if (statistics.average < 250) {
    category = "Sangat responsif";
    advice = "Pertahankan kualitas konsentrasi dengan pemanasan singkat. Ulangi tes setelah istirahat untuk memverifikasi konsistensi.";
  } else if (statistics.average < 350) {
    category = "Respons baik";
    advice = "Lanjutkan latihan reaksi terarah 2-3 kali seminggu dan bandingkan hasil dengan tes berikutnya.";
  } else if (statistics.average < 500) {
    category = "Respons cukup";
    advice = "Tambahkan latihan stimulus acak, latihan mata-tangan/kaki, serta pemanasan dan istirahat yang konsisten.";
  } else {
    category = "Perlu ditingkatkan";
    advice = "Evaluasi konsentrasi, kesiapan, jarak respons, dan kondisi fisik. Mulai latihan reaksi sederhana lalu tingkatkan tingkat kesulitannya.";
  }

  return {
    category,
    advice,
    consistency: statistics.worst - statistics.best
  };
}

function updateInterpretation(statistics) {
  const interpretation = getInterpretation(statistics);
  interpretationPanel.style.display = "block";
  exportButtons.style.display = "flex";
  interpretationCategory.textContent = `Interpretasi: ${interpretation.category}`;
  interpretationText.innerHTML =
    `<p><strong>Atlet/sesi:</strong> ${escapeHtml(athleteName)} / ${escapeHtml(sessionName)}</p>` +
    `<p>Rata-rata waktu respons ${statistics.average} ms. Rentang respons adalah ${interpretation.consistency} ms.</p>` +
    `<p><strong>Saran tindak lanjut:</strong> ${interpretation.advice}</p>` +
    `<p><em>Ambang ini digunakan sebagai pedoman internal aplikasi dan perlu dikonfirmasi dengan norma cabang serta kondisi tes lapangan.</em></p>`;
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function exportToCsv() {
  if (responseRecords.length === 0) {
    subInfoEl.innerText = "Belum ada data respons untuk diekspor";
    return;
  }

  const header = ['Percobaan', 'Nama Atlet', 'Sesi Tes', 'Mode', 'Stimulus', 'Waktu Respons (ms)', 'Waktu Rekam'];
  const rows = responseRecords.map(record => [
    record.trial,
    record.athleteName,
    record.sessionName,
    record.mode,
    record.stimulus,
    record.responseTime,
    record.recordedAt
  ]);
  const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSessionName = sessionName.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'sesi';
  link.href = url;
  link.download = `hasil-respons-${safeSessionName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function updateStatisticsAndCharts() {
  const statistics = calculateStatistics(responseRecords);
  if (!statistics) return;

  statsPanel.style.display = "grid";
  chartsPanel.style.display = "grid";
  averageStat.textContent = `${statistics.average} ms`;
  bestStat.textContent = `${statistics.best} ms`;
  worstStat.textContent = `${statistics.worst} ms`;
  medianStat.textContent = `${statistics.median} ms`;
  updateInterpretation(statistics);

  if (typeof Chart === 'undefined') {
    console.warn("Chart.js belum dapat dimuat.");
    return;
  }

  Chart.defaults.font.family = "system-ui, -apple-system, sans-serif";
  Chart.defaults.color = "#d1d5db";

  const trendLabels = responseRecords.map(record => `P${record.trial}`);
  const trendTimes = responseRecords.map(record => record.responseTime);

  const stimulusGroups = {};
  responseRecords.forEach(record => {
    if (!stimulusGroups[record.stimulus]) stimulusGroups[record.stimulus] = [];
    stimulusGroups[record.stimulus].push(record.responseTime);
  });

  const stimulusLabels = Object.keys(stimulusGroups);
  const stimulusAverages = stimulusLabels.map(label => {
    const values = stimulusGroups[label];
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  });

  if (!trendChart) {
    trendChart = new Chart(document.getElementById('trendChart'), {
      type: 'line',
      data: {
        labels: trendLabels,
        datasets: [{
          label: 'Waktu respons (ms)',
          data: trendTimes,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59, 130, 246, 0.2)',
          borderWidth: 2,
          fill: true,
          tension: 0.25
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: 'Percobaan' } },
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Waktu (ms)' }
          }
        }
      }
    });

    distributionChart = new Chart(document.getElementById('distributionChart'), {
      type: 'bar',
      data: {
        labels: stimulusLabels,
        datasets: [{
          label: 'Rata-rata respons (ms)',
          data: stimulusAverages,
          backgroundColor: ['#ef4444', '#3b82f6', '#22c55e', '#eab308']
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Waktu rata-rata (ms)' }
          }
        }
      }
    });
  } else {
    trendChart.data.labels = trendLabels;
    trendChart.data.datasets[0].data = trendTimes;
    trendChart.update();

    distributionChart.data.labels = stimulusLabels;
    distributionChart.data.datasets[0].data = stimulusAverages;
    distributionChart.update();
  }
}

exportCsvBtn.addEventListener('click', exportToCsv);

exportPdfBtn.addEventListener('click', () => {
  if (responseRecords.length === 0) {
    subInfoEl.innerText = "Belum ada data respons untuk diekspor";
    return;
  }

  const originalTitle = document.title;
  document.title = `Hasil Respons - ${athleteName} - ${sessionName}`;
  window.print();
  document.title = originalTitle;
});

stopBtn.addEventListener('click', () => {
  isRunning = false;
  isCueActive = false;
  cueStartTime = null;
  clearTimeout(timer);
  clearTimeout(resetTimer);
  audioPlayer.pause();
  audioPlayer.currentTime = 0;
  releaseWakeLock();
  responseBtn.style.display = "none";
  responseBtn.disabled = false;

  document.body.style.backgroundColor = "#111827";
  stimulusEl.innerText = "SELESAI";
  if (responseRecords.length > 0) {
    const times = responseRecords.map(record => record.responseTime);
    const average = Math.round(times.reduce((sum, time) => sum + time, 0) / times.length);
    const best = Math.min(...times);
    subInfoEl.innerText =
      `${athleteName} | ${sessionName} | Respons tercatat: ${times.length} | Rata-rata: ${average} ms | Terbaik: ${best} ms`;
  } else {
    subInfoEl.innerText = `Total stimulus: ${repCount} | Belum ada respons`;
  }

  startBtn.style.display = 'inline-block';
  setupPanel.style.display = 'flex';
  stopBtn.style.display = 'none';
});
