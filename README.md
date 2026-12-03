# LiveTV — App estilo iPhone para IPTV (`iptv-org`)

Aplicación web progresiva (PWA) diseñada con estética fiel a iOS (Human Interface Guidelines / Apple TV) para explorar, buscar, guardar en favoritos y reproducir en vivo todos los canales de [`https://iptv-org.github.io/iptv/index.m3u`](https://iptv-org.github.io/iptv/index.m3u) (~11,400+ canales en 181 países y 30 categorías).

---

## Características principales

- **Estética nativa de iPhone**: barras translúcidas con desenfoque (`backdrop-filter`), tipografía SF Pro, listas *Inset Grouped*, Large Titles colapsables, Hojas Modales (Bottom Sheets), reproductor estilo Apple TV, Mini-Player persistente y soporte de tema **Automático / Oscuro OLED / Claro**.
- **Catálogo completo al instante**: parseo optimizado y lista virtualizada fluida para navegar más de 11,400 canales sin tirones.
- **Filtros inteligentes**: búsqueda instantánea, filtros por **País** (con banderas y nombres en español), **Categoría**, calidad **HD**, **HTTPS** y **Sin Geo-bloqueo**.
- **Reproductor híbrido HLS + DASH + AirPlay + PiP**:
  - Usa reproducción nativa HLS en iPhone/Safari (`AVPlayer` / AirPlay / Picture-in-Picture / controles en pantalla de bloqueo vía Media Session).
  - Usa `hls.js` y `dash.js` en navegadores de escritorio o Android.
  - Modo **Inteligente / Proxy / Directo** para sortear bloqueos CORS y streams `http://` cuando se ejecuta junto al servidor local `server.py`.

---

## 1. Uso en tu iPhone por Wi-Fi local (Recomendado)

El servidor Python incluido (`server.py`, sin dependencias externas) actúa como caché de la lista M3U y proxy HLS transparente para que funcionen la mayoría de los canales desde iPhone y Mac.

```bash
python3 server.py
```

Al iniciar, verás en consola la URL de tu red local (por ejemplo `http://192.168.100.85:8765`).

1. Abre `http://localhost:8765` en tu Mac y entra a la pestaña **Ajustes** para ver el **código QR**, o abre directamente la URL Wi-Fi en **Safari de tu iPhone** (asegúrate de estar en la misma red Wi-Fi).
2. En Safari de tu iPhone, pulsa el botón **Compartir** (cuadrado con flecha hacia arriba).
3. Selecciona **Añadir a pantalla de inicio** y pulsa **Añadir**.
4. Ábrela desde el ícono **LiveTV** en tu pantalla de inicio: se ejecutará a pantalla completa sin barras de Safari.

> Puedes cambiar el puerto con `PORT=9000 python3 server.py`.

---

## 2. Publicar en GitHub Pages (modo estático)

La app detecta automáticamente si no hay backend `/api/proxy` disponible y funciona de forma 100% estática cargando la lista directamente desde `iptv-org.github.io`:

1. Sube el contenido de esta carpeta a un repositorio de GitHub (puedes omitir `server.py` o dejarlo, GitHub Pages lo ignora).
2. Ve a **Settings → Pages → Build and deployment → Deploy from a branch** (`main` / `/ (root)`).
3. Abre la URL HTTPS de GitHub Pages en Safari de tu iPhone y añádela a la pantalla de inicio.

> **Nota**: En modo estático (GitHub Pages sobre HTTPS), Safari bloqueará streams `http://` antiguos o servidores sin CORS; en modo local con `server.py` o con el proxy de Cloudflare Workers incluido el proxy resuelve ambos casos automáticamente.

---

## 3. Proxy HTTPS gratis en Cloudflare Workers (Wi-Fi y datos móviles 24/7)

La carpeta [`worker/`](./worker) incluye un proxy HLS/DASH listo para Cloudflare Workers (plan gratuito) que permite ver canales `http://` y evitar bloqueos CORS desde GitHub Pages en cualquier red (Wi-Fi o datos móviles) sin tener tu Mac encendida:

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

1. Al terminar el despliegue, Wrangler te dará una URL HTTPS como `https://livetv-proxy.<tu-usuario>.workers.dev`.
2. Abre LiveTV en tu iPhone → pestaña **Ajustes** → **Proxy HTTPS en la nube (Cloudflare Worker)**, pega la URL y pulsa **Guardar y probar**.
3. *(Opcional)* Si quieres que quede preconfigurada para cualquier dispositivo sin pegarla manualmente, coloca esa URL en `DEFAULT_REMOTE_PROXY_URL` al inicio de `app.js` y haz `git push`.

### 3.1 Respaldo automático para canales por IP directa (Render — gratis)

Cloudflare Workers bloquea conexiones `fetch()` hacia direcciones IP numéricas directas (error 1003, como ocurre con FUTV). El repositorio incluye [`render.yaml`](./render.yaml) para desplegar `server.py` gratis en **Render**:

1. Entra a [https://render.com/deploy?repo=https://github.com/rasesdc01/livetv-iphone](https://render.com/deploy?repo=https://github.com/rasesdc01/livetv-iphone) e inicia sesión con GitHub.
2. Crea el Blueprint `livetv-ip-proxy` (plan gratuito) y copia la URL HTTPS generada (por ejemplo `https://livetv-ip-proxy.onrender.com`).
3. Pégala en LiveTV → **Ajustes → Proxy de respaldo para IPs directas** (o en `DEFAULT_IP_PROXY_URL` dentro de `app.js`). La app usará Cloudflare Workers para todos los dominios y cambiará automáticamente al proxy de Render solo para canales con IP directa.
