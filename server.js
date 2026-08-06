const express = require('express');
const bodyParser = require('body-parser');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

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

// Endpoint para obtener histórico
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

app.listen(PORT, () => {
  console.log(`✓ Servidor ejecutándose en http://localhost:${PORT}`);
  console.log(`✓ Datos guardados en ${DATA_FILE}`);
});
