# 👕 Detector de Remera

App web mobile-first para detectar si una remera es clara u oscura.

## Quick Start

```bash
npm install
npm start
```

Accede a `http://localhost:3011`

## PM2 (Producción)

Instalar PM2 globalmente:
```bash
npm install -g pm2
```

Iniciar como servicio:
```bash
pm2 start server.js --name "color-detector"
```

Guardar la configuración para que inicie con el sistema:
```bash
pm2 startup
pm2 save
```

Ver logs:
```bash
pm2 logs color-detector
```

Monitorear:
```bash
pm2 monit
```

Detener:
```bash
pm2 stop color-detector
```

Reiniciar:
```bash
pm2 restart color-detector
```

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
