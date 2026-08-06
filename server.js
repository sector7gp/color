const express = require('express');
const bodyParser = require('body-parser');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3011;

app.use(express.static('public'));
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

const DATA_FILE = path.join(__dirname, 'data', 'results.json');

// Asegurar que existe el directorio data
if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'));
}

// Inicializar archivo JSON si no existe
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// Obtener IP del cliente
function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0].trim() ||
         req.headers['x-real-ip'] ||
         req.socket.remoteAddress ||
         'unknown';
}

// Detectar navegador
function detectBrowser(userAgent) {
  if (!userAgent) return 'unknown';
  if (userAgent.includes('Firefox')) return 'Firefox';
  if (userAgent.includes('Chrome')) return 'Chrome';
  if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) return 'Safari';
  if (userAgent.includes('Edge')) return 'Edge';
  if (userAgent.includes('Opera')) return 'Opera';
  return 'Other';
}

// Analizar brillo de la imagen
async function analyzeImageBrightness(imageBuffer) {
  try {
    const metadata = await sharp(imageBuffer).metadata();
    const resized = await sharp(imageBuffer)
      .resize(100, 100, { fit: 'cover' })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { data, info } = resized;
    let totalBrightness = 0;

    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = (r * 299 + g * 587 + b * 114) / 1000;
      totalBrightness += brightness;
    }

    const avgBrightness = totalBrightness / (data.length / info.channels);
    const isLight = avgBrightness > 128;

    return {
      brightness: Math.round(avgBrightness),
      result: isLight ? 'clara' : 'oscura'
    };
  } catch (error) {
    console.error('Error analyzing image:', error);
    throw error;
  }
}

// Endpoint para procesar imagen
app.post('/api/analyze', async (req, res) => {
  try {
    const { image, alias } = req.body;

    if (!image || !alias) {
      return res.status(400).json({ error: 'Image and alias required' });
    }

    // Convertir base64 a buffer
    const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
    const imageBuffer = Buffer.from(base64Data, 'base64');

    // Analizar brillo
    const analysis = await analyzeImageBrightness(imageBuffer);

    // Crear resultado
    const now = new Date();
    const result = {
      id: Date.now(),
      alias,
      fecha: now.toISOString().split('T')[0],
      hora: now.toTimeString().split(' ')[0],
      resultado: analysis.result,
      brightness: analysis.brightness,
      navegador: detectBrowser(req.headers['user-agent']),
      ip: getClientIP(req)
    };

    // Leer resultados existentes
    let results = [];
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      results = JSON.parse(data || '[]');
    }

    // Agregar nuevo resultado
    results.push(result);

    // Guardar
    fs.writeFileSync(DATA_FILE, JSON.stringify(results, null, 2));

    res.json({ success: true, result });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Endpoint para obtener histórico (API)
app.get('/api/results', (req, res) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      const results = JSON.parse(data || '[]');
      res.json(results);
    } else {
      res.json([]);
    }
  } catch (error) {
    console.error('Error reading results:', error);
    res.status(500).json({ error: error.message });
  }
});

// Página de resultados
app.get('/results', (req, res) => {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf8');
      const results = JSON.parse(data || '[]');

      let html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Resultados - Detector de Remera</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background: white;
      border-radius: 20px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 30px 20px;
      text-align: center;
    }
    .header h1 { font-size: 28px; margin-bottom: 5px; }
    .content {
      padding: 30px 20px;
    }
    .stats {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 15px;
      margin-bottom: 30px;
    }
    .stat-box {
      background: #f5f5f5;
      padding: 20px;
      border-radius: 12px;
      text-align: center;
    }
    .stat-number {
      font-size: 32px;
      font-weight: 700;
      color: #667eea;
    }
    .stat-label {
      font-size: 12px;
      color: #666;
      margin-top: 5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 20px;
    }
    thead {
      background: #f9f9f9;
      border-bottom: 2px solid #e0e0e0;
    }
    th {
      padding: 12px;
      text-align: left;
      font-weight: 600;
      color: #333;
      font-size: 13px;
    }
    td {
      padding: 12px;
      border-bottom: 1px solid #e0e0e0;
    }
    tr:hover { background: #f9f9f9; }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .badge.clara {
      background: #fffacd;
      color: #b8860b;
    }
    .badge.oscura {
      background: #d3d3d3;
      color: #333;
    }
    .back-btn {
      display: inline-block;
      margin-bottom: 20px;
      padding: 10px 20px;
      background: #667eea;
      color: white;
      text-decoration: none;
      border-radius: 8px;
      font-weight: 600;
      transition: all 0.3s;
    }
    .back-btn:hover {
      background: #764ba2;
      transform: translateY(-2px);
    }
    .empty {
      text-align: center;
      padding: 40px;
      color: #999;
    }
    @media (max-width: 600px) {
      .stats { grid-template-columns: 1fr; }
      table { font-size: 12px; }
      th, td { padding: 8px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📊 Resultados</h1>
      <p>Detector de Remera</p>
    </div>
    <div class="content">
      <a href="/" class="back-btn">← Volver</a>`;

      if (results.length === 0) {
        html += `<div class="empty"><p>Sin resultados aún</p></div>`;
      } else {
        const claras = results.filter(r => r.resultado === 'clara').length;
        const oscuras = results.filter(r => r.resultado === 'oscura').length;
        const brightnesses = results.map(r => r.brightness);
        const avgBrightness = Math.round(brightnesses.reduce((a, b) => a + b, 0) / brightnesses.length);

        html += `
      <div class="stats">
        <div class="stat-box">
          <div class="stat-number">${results.length}</div>
          <div class="stat-label">Total de análisis</div>
        </div>
        <div class="stat-box">
          <div class="stat-number">${claras}</div>
          <div class="stat-label">Remeras claras</div>
        </div>
        <div class="stat-box">
          <div class="stat-number">${oscuras}</div>
          <div class="stat-label">Remeras oscuras</div>
        </div>
        <div class="stat-box">
          <div class="stat-number">${avgBrightness}</div>
          <div class="stat-label">Brillo promedio</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Alias</th>
            <th>Fecha</th>
            <th>Hora</th>
            <th>Resultado</th>
            <th>Brillo</th>
            <th>Navegador</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>`;

        results.reverse().forEach(r => {
          html += `
          <tr>
            <td>${r.alias}</td>
            <td>${r.fecha}</td>
            <td>${r.hora}</td>
            <td><span class="badge ${r.resultado}">${r.resultado}</span></td>
            <td>${r.brightness}</td>
            <td>${r.navegador}</td>
            <td>${r.ip}</td>
          </tr>`;
        });

        html += `
        </tbody>
      </table>`;
      }

      html += `
    </div>
  </div>
</body>
</html>`;

      res.send(html);
    } catch (error) {
      res.status(500).send('Error: ' + error.message);
    }
  });

app.listen(PORT, () => {
  console.log(`✓ Servidor ejecutándose en http://localhost:${PORT}`);
  console.log(`✓ Datos guardados en ${DATA_FILE}`);
});
