// Service worker do webapp de leitura bíblica (escopo: /leitura-biblica).
// Guarda o app e o plano para uso sem internet.
const CACHE = 'leitura-biblica-v6';
const APP = new URL('leitura-biblica', self.location).pathname;
const ARQUIVOS = new URL('leitura-app/', self.location).pathname;
const INICIAIS = [APP, APP + '/como-instalar', ...['app.css', 'app.js', 'plano-2027.json', ...['inter-latin-400-normal', 'inter-latin-600-normal', 'inter-latin-700-normal', 'barlow-condensed-latin-600-normal', 'barlow-condensed-latin-800-normal'].map((f) => `fontes/${f}.woff2`)].map((f) => ARQUIVOS + f)];

self.addEventListener('install', (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(INICIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(caches.keys()
        .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith('leitura-biblica-') && n !== CACHE).map((n) => caches.delete(n))))
        .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    const doApp = url.pathname === APP || url.pathname.startsWith(APP + '/') || url.pathname.startsWith(ARQUIVOS);
    if (e.request.method !== 'GET' || url.origin !== self.location.origin || !doApp) return;

    // Rede primeiro, para o app estar sempre atualizado; cache quando não há internet.
    e.respondWith(fetch(e.request).then((resposta) => {
        if (resposta.ok && !resposta.redirected) {
            const copia = resposta.clone();
            e.waitUntil(caches.open(CACHE).then((c) => c.put(url.pathname, copia)));
        }
        return resposta;
    }).catch(async () => (await caches.match(url.pathname, { ignoreVary: true })) || Response.error()));
});
