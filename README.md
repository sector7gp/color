# 👕 Detector de Remera

App web mobile-first para detectar si una remera es clara u oscura.

## Quick Start

```bash
npm install
npm start
```

Accede a `http://localhost:3000`

## Cómo funciona

1. Ingresa tu nombre
2. Captura foto de tu remera con la cámara
3. La app detecta si es clara o oscura
4. Los resultados se guardan en `data/results.json`

## Datos guardados

```json
{
  "alias": "Juan",
  "fecha": "2024-08-06",
  "hora": "14:30:45",
  "resultado": "clara",
  "brightness": 180,
  "navegador": "Chrome",
  "ip": "192.168.1.100"
}
```

## Stack

- Node.js + Express (backend)
- HTML5 + CSS3 (frontend mobile-first)
- Sharp (análisis de imagen)
