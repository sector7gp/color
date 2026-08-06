const aliasInput = document.getElementById('alias');
const videoContainer = document.getElementById('videoContainer');
const video = document.getElementById('video');
const canvas = document.createElement('canvas');
const preview = document.getElementById('preview');
const previewContainer = document.getElementById('previewContainer');

const startCameraBtn = document.getElementById('startCameraBtn');
const captureBtn = document.getElementById('captureBtn');
const closeCameraBtn = document.getElementById('closeCameraBtn');
const submitBtn = document.getElementById('submitBtn');
const resetBtn = document.getElementById('resetBtn');

const inputSection = document.getElementById('inputSection');
const resultSection = document.getElementById('resultSection');
const resultDiv = document.getElementById('result');
const currentResultDiv = document.getElementById('currentResult');
const historyDiv = document.getElementById('history');
const errorDiv = document.getElementById('error');
const successDiv = document.getElementById('success');
const loadingDiv = document.getElementById('loading');

let stream = null;
let capturedImage = null;
let currentResult = null;

// Inicializar
startCameraBtn.addEventListener('click', openCamera);
captureBtn.addEventListener('click', capturePhoto);
closeCameraBtn.addEventListener('click', closeCamera);
submitBtn.addEventListener('click', submitAnalysis);
resetBtn.addEventListener('click', reset);

// Tabs
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const tab = e.target.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    e.target.classList.add('active');
    document.getElementById(tab + 'Tab').classList.add('active');
    if (tab === 'history') loadHistory();
  });
});

async function openCamera() {
  try {
    showError('');
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'environment',
        width: { ideal: 1280 },
        height: { ideal: 720 }
      }
    });

    video.srcObject = stream;
    videoContainer.style.display = 'block';
    previewContainer.style.display = 'none';

    startCameraBtn.style.display = 'none';
    captureBtn.style.display = 'inline-block';
    closeCameraBtn.style.display = 'inline-block';
    submitBtn.style.display = 'none';
  } catch (err) {
    showError('No se pudo acceder a la cámara: ' + err.message);
  }
}

function capturePhoto() {
  const context = canvas.getContext('2d');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  context.drawImage(video, 0, 0);

  capturedImage = canvas.toDataURL('image/jpeg', 0.8);
  preview.src = capturedImage;
  previewContainer.style.display = 'block';
  videoContainer.style.display = 'none';

  captureBtn.style.display = 'none';
  closeCameraBtn.style.display = 'none';
  submitBtn.style.display = 'block';

  closeStream();
}

function closeCamera() {
  closeStream();
  videoContainer.style.display = 'none';
  previewContainer.style.display = 'none';
  startCameraBtn.style.display = 'block';
  captureBtn.style.display = 'none';
  closeCameraBtn.style.display = 'none';
  submitBtn.style.display = 'none';
  capturedImage = null;
}

function closeStream() {
  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }
}

async function submitAnalysis() {
  const alias = aliasInput.value.trim();

  if (!alias) {
    showError('Por favor ingresa tu nombre');
    return;
  }

  if (!capturedImage) {
    showError('Por favor captura una foto');
    return;
  }

  showLoading(true);
  showError('');

  try {
    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        alias,
        image: capturedImage
      })
    });

    if (!response.ok) {
      throw new Error('Error en el análisis');
    }

    const data = await response.json();
    currentResult = data.result;

    showResult();
  } catch (err) {
    showError('Error: ' + err.message);
  } finally {
    showLoading(false);
  }
}

function showResult() {
  const r = currentResult;
  const emoji = r.resultado === 'clara' ? '☀️' : '🌙';
  const colorClass = r.resultado;

  resultDiv.innerHTML = `
    <div style="text-align: center;">
      <div style="font-size: 48px; margin-bottom: 10px;">${emoji}</div>
      <div class="result-text">${r.resultado.toUpperCase()}</div>
      <div class="result-details">
        <p><strong>${r.alias}</strong></p>
        <p>${r.fecha} - ${r.hora}</p>
      </div>
    </div>
  `;
  resultDiv.className = 'result success';

  currentResultDiv.innerHTML = `
    <div class="history-item ${colorClass}">
      <div class="history-header">
        <span>${r.alias}</span>
        <span class="badge ${colorClass}">${r.resultado}</span>
      </div>
      <div class="history-details">
        <p>📅 ${r.fecha}</p>
        <p>🕐 ${r.hora}</p>
        <p>🌡️ Brillo: ${r.brightness}/255</p>
      </div>
    </div>
  `;

  inputSection.style.display = 'none';
  resultSection.style.display = 'block';
}

async function loadHistory() {
  try {
    const response = await fetch('/api/results');
    const results = await response.json();

    historyDiv.innerHTML = results
      .reverse()
      .map((r, idx) => `
        <div class="history-item ${r.resultado}">
          <div class="history-header">
            <span>${r.alias}</span>
            <span class="badge ${r.resultado}">${r.resultado}</span>
          </div>
          <div class="history-details">
            <p>📅 ${r.fecha}</p>
            <p>🕐 ${r.hora}</p>
            <p>🌡️ Brillo: ${r.brightness}/255</p>
          </div>
        </div>
      `)
      .join('');

    if (results.length === 0) {
      historyDiv.innerHTML = '<p style="text-align: center; color: #999;">Sin historial aún</p>';
    }
  } catch (err) {
    historyDiv.innerHTML = '<p style="color: #c33;">Error cargando historial</p>';
  }
}

function reset() {
  aliasInput.value = '';
  capturedImage = null;
  currentResult = null;
  inputSection.style.display = 'block';
  resultSection.style.display = 'none';
  resultDiv.className = 'result';
  previewContainer.style.display = 'none';
  startCameraBtn.style.display = 'block';
  captureBtn.style.display = 'none';
  closeCameraBtn.style.display = 'none';
  submitBtn.style.display = 'none';
  showError('');
}

function showError(msg) {
  if (msg) {
    errorDiv.textContent = msg;
    errorDiv.style.display = 'block';
  } else {
    errorDiv.style.display = 'none';
  }
}

function showLoading(show) {
  loadingDiv.style.display = show ? 'block' : 'none';
}
