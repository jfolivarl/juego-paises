/* global L, topojson, PAISES, FRONTERAS, Juego */
'use strict';

(function () {
  /* Varias fuentes por si una CDN no responde en algún dispositivo o red. */
  const FUENTES_LEAFLET = [
    'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js',
    'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'
  ];
  const FUENTES_TOPOJSON = [
    'https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js',
    'https://unpkg.com/topojson-client@3/dist/topojson-client.min.js'
  ];
  const FUENTES_MUNDO = [
    'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json',
    'https://unpkg.com/world-atlas@2/countries-110m.json',
    'https://raw.githubusercontent.com/topojson/world-atlas/master/countries-110m.json'
  ];
  /* Base gris oscura de Esri: sin nombres de lugares y sin clave. */
  const MAPA_OSCURO = {
    url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    opciones: { maxZoom: 16, attribution: 'Tiles © Esri' }
  };
  const CENTRO = [20, 10];
  const CLAVES = { modo: 'conexion-modo', ranking: 'conexion-ranking', victorias: 'conexion-victorias' };
  /* Etapas: cada una dura tres rutas ganadas. Empieza por Europa y acaba con todo el mundo. */
  const ETAPAS = [
    { nombre: 'Europa', paises: () => REGIONES.europa, min: 2, max: 3 },
    { nombre: 'América', paises: () => REGIONES.america, min: 2, max: 4 },
    { nombre: 'Asia y África', paises: () => [...REGIONES.asia, ...REGIONES.africa], min: 2, max: 4 },
    { nombre: 'Todo el mundo', paises: () => null, min: 3, max: 5 }
  ];
  const NOMBRE_CORTO = { facil: 'Fácil', dificil: 'Difícil' };
  const COLOR = {
    origen: '#3cc0ca',
    destino: '#d6ad55',
    ruta: '#3fb950',
    fallo: '#e5484d',
    solucion: '#d6ad55'
  };
  const COLORES_CONFETI = ['#3cc0ca', '#d6ad55', '#3fb950', '#e5484d', '#e8eef4', '#14808a'];

  const $ = (id) => document.getElementById(id);
  const el = {
    carga: $('carga'),
    actual: $('actual'),
    destino: $('destino'),
    buscador: $('buscador'),
    bandera: $('bandera'),
    sugerencias: $('sugerencias'),
    puntos: $('puntos'),
    contador: $('contador'),
    mensaje: $('mensaje'),
    etapa: $('etapa'),
    mapa: $('mapa'),
    estadoMapa: $('estado-mapa'),
    estadoMapaTexto: $('estado-mapa-texto'),
    reintentarMapa: $('reintentar-mapa'),
    pantalla: $('pantalla'),
    zoomMas: $('zoom-mas'),
    zoomMenos: $('zoom-menos'),
    norte: $('norte'),
    escala: $('escala'),
    menu: $('menu'),
    abrirMenu: $('abrir-menu'),
    cerrarMenu: $('cerrar-menu'),
    modoTexto: $('modo-texto'),
    deshacer: $('deshacer'),
    rendirse: $('rendirse'),
    nueva: $('nueva'),
    ranking: $('ranking'),
    resultado: $('resultado'),
    resTitulo: $('res-titulo'),
    resRuta: $('res-ruta'),
    resStats: $('res-stats'),
    resMejor: $('res-mejor'),
    resAhorro: $('res-ahorro'),
    resSiguiente: $('res-siguiente'),
    resCerrar: $('res-cerrar')
  };

  const NOMBRES = new Map(PAISES.map((p) => [p.codigo, p.nombre]));
  const POR_NUMERICO = new Map(PAISES.map((p) => [p.numerico, p.codigo]));
  const GRAFO = Juego.construirGrafo(PAISES.map((p) => p.codigo), FRONTERAS);

  const estado = {
    modo: 'facil',
    partida: null,
    features: [],
    mapa: null,
    geo: null,
    capa: null,
    lista: [],
    indice: 0
  };

  /* ---------- utilidades ---------- */

  function nombre(codigo) {
    return NOMBRES.get(codigo) || codigo;
  }

  function bandera(codigo) {
    return String.fromCodePoint(...[...codigo].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  }

  function normalizar(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function plural(n, uno, varios) {
    return `${n} ${n === 1 ? uno : varios}`;
  }

  function leer(clave, valor) {
    try {
      return localStorage.getItem(clave) ?? valor;
    } catch (e) {
      return valor;
    }
  }

  function guardar(clave, valor) {
    try {
      localStorage.setItem(clave, valor);
    } catch (e) {
      /* sin almacenamiento el juego sigue funcionando */
    }
  }

  function msg(texto, tipo) {
    el.mensaje.textContent = texto;
    el.mensaje.dataset.tipo = tipo || '';
  }

  /* ---------- carga de librerías y datos con respaldo ---------- */

  function cargarScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      const limite = setTimeout(() => {
        s.remove();
        reject(new Error(`tiempo agotado: ${url}`));
      }, 12000);
      s.src = url;
      s.onload = () => {
        clearTimeout(limite);
        resolve();
      };
      s.onerror = () => {
        clearTimeout(limite);
        s.remove();
        reject(new Error(url));
      };
      document.head.appendChild(s);
    });
  }

  async function primeroDisponible(urls, cargar) {
    let ultimo = new Error('sin fuentes');
    for (const url of urls) {
      try {
        return await cargar(url);
      } catch (e) {
        ultimo = e;
      }
    }
    throw ultimo;
  }

  async function descargarMundo() {
    return primeroDisponible(FUENTES_MUNDO, async (url) => {
      const control = new AbortController();
      const limite = setTimeout(() => control.abort(), 12000);
      try {
        const respuesta = await fetch(url, { signal: control.signal });
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        return await respuesta.json();
      } finally {
        clearTimeout(limite);
      }
    });
  }

  /* Los anillos que cruzan el meridiano 180 (Rusia, Fiyi…) se desenrollan
     para que no dibujen una franja a lo ancho del mapa. */
  function desenrollar(anillo) {
    let previo = anillo[0][0];
    return anillo.map(([x, y], i) => {
      let lon = x;
      if (i > 0) {
        while (lon - previo > 180) lon -= 360;
        while (lon - previo < -180) lon += 360;
      }
      previo = lon;
      return [lon, y];
    });
  }

  function desenrollarGeometria(geometria) {
    if (geometria.type === 'Polygon') {
      geometria.coordinates = geometria.coordinates.map(desenrollar);
    } else if (geometria.type === 'MultiPolygon') {
      geometria.coordinates = geometria.coordinates.map((poligono) => poligono.map(desenrollar));
    }
    return geometria;
  }

  function prepararPaises(topo) {
    return topojson
      .feature(topo, topo.objects.countries)
      .features.filter((f) => String(f.id).padStart(3, '0') !== '010')
      .map((f) => {
        f.codigo = POR_NUMERICO.get(String(f.id).padStart(3, '0'));
        f.geometry = desenrollarGeometria(f.geometry);
        return f;
      })
      .filter((f) => f.codigo);
  }

  /* Intenta cargar el mapa; si falla, lo reintenta una vez y muestra un aviso con botón
     en el propio mapa (así no se pierde entre los mensajes del juego). */
  async function cargarMapa(intento = 1) {
    el.estadoMapa.hidden = true;
    try {
      await primeroDisponible(FUENTES_LEAFLET, cargarScript);
      await primeroDisponible(FUENTES_TOPOJSON, cargarScript);
      const topo = await descargarMundo();
      estado.features = prepararPaises(topo);
      if (!estado.mapa) iniciarMapa();
      el.carga.hidden = true;
    } catch (e) {
      if (intento < 2) {
        setTimeout(() => cargarMapa(intento + 1), 1500);
        return;
      }
      el.carga.hidden = true;
      el.estadoMapaTexto.textContent = 'No se pudo cargar el mapa. Revisa la conexión.';
      el.estadoMapa.hidden = false;
    }
  }

  /* ---------- estilo de los países ---------- */

  function estadoDe(codigo) {
    const p = estado.partida;
    if (!p) return 'normal';
    if (codigo === p.origen) return 'origen';
    if (codigo === p.destino) return 'destino';
    if (p.ruta.includes(codigo)) return 'ruta';
    if (p.fallos.includes(codigo)) return 'fallo';
    if (p.terminada && p.solucion.includes(codigo)) return 'solucion';
    return 'normal';
  }

  function estiloMapa(codigo) {
    const e = estadoDe(codigo);
    const conMapaBase = estado.modo === 'facil';
    if (e === 'normal') {
      return conMapaBase
        ? { fillColor: '#1f3a52', fillOpacity: 0.35, color: '#6d8ba3', opacity: 0.9, weight: 0.6 }
        : { fillColor: '#1d3a57', fillOpacity: 1, color: '#3a6185', opacity: 1, weight: 0.8 };
    }
    if (e === 'solucion') {
      return { fillColor: COLOR.solucion, fillOpacity: 0.3, color: COLOR.solucion, opacity: 1, weight: 1.4, dashArray: '4 3' };
    }
    const visible = { fillColor: COLOR[e], fillOpacity: 0.92, color: '#0b1722', opacity: 1, weight: 0.8 };
    if (e === 'origen' || e === 'destino') visible.weight = 1.4;
    return visible;
  }

  function refrescarColores() {
    if (estado.geo) estado.geo.eachLayer((capa) => capa.setStyle(estiloMapa(capa.codigo)));
  }

  /* ---------- mapa ---------- */

  function iniciarMapa() {
    const mapa = L.map(el.mapa, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 2,
      maxZoom: 8,
      worldCopyJump: true,
      preferCanvas: true
    }).setView(CENTRO, 2);
    estado.mapa = mapa;

    estado.geo = L.geoJSON(estado.features, {
      style: (f) => estiloMapa(f.codigo),
      interactive: false,
      onEachFeature: (f, capa) => {
        capa.codigo = f.codigo;
      }
    }).addTo(mapa);

    const escala = L.control.scale({ metric: true, imperial: false, maxWidth: 110 }).addTo(mapa);
    el.escala.replaceChildren(escala.getContainer());
    if (estado.par) encuadrar(estado.par.origen, estado.par.destino);

    fijarCapaBase();
  }

  /* El mapa base oscuro solo se ve en el modo fácil. */
  function fijarCapaBase() {
    if (!estado.mapa) return;
    if (estado.capa) estado.mapa.removeLayer(estado.capa);
    estado.capa = null;
    if (estado.modo === 'facil') {
      estado.capa = L.tileLayer(MAPA_OSCURO.url, MAPA_OSCURO.opciones).addTo(estado.mapa);
    }
  }

  function fijarModo(modo) {
    estado.modo = modo;
    guardar(CLAVES.modo, modo);
    el.modoTexto.textContent = NOMBRE_CORTO[modo];
    document.body.classList.toggle('silueta', modo === 'dificil');
    document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    fijarCapaBase();
    refrescarColores();
  }

  function zoom(sentido) {
    if (!estado.mapa) return;
    if (sentido > 0) estado.mapa.zoomIn();
    else estado.mapa.zoomOut();
  }

  /* Encuadra el mapa para que se vean los dos países de la partida, sin tapar la tarjeta. */
  function encuadrar(origen, destino) {
    if (!estado.mapa || !estado.geo) return;
    const limites = L.latLngBounds([]);
    estado.geo.eachLayer((capa) => {
      if (capa.codigo === origen || capa.codigo === destino) limites.extend(capa.getBounds());
    });
    if (!limites.isValid()) return;
    estado.mapa.invalidateSize();
    estado.mapa.fitBounds(limites, {
      paddingTopLeft: [40, 250],
      paddingBottomRight: [40, 110],
      maxZoom: 6,
      animate: false
    });
  }

  function centrar() {
    if (estado.mapa) estado.mapa.setView(CENTRO, 2);
  }

  /* ---------- partida ---------- */

  function etapaActual() {
    const victorias = Number(leer(CLAVES.victorias, '0')) || 0;
    const indice = Math.min(ETAPAS.length - 1, Math.floor(victorias / 3));
    return { ...ETAPAS[indice], numero: indice + 1 };
  }

  /* Un par de países dentro de la región de la etapa; si no hay, sin límite de región. */
  function elegirParEnEtapa(etapa) {
    const region = etapa.paises();
    if (region) {
      const conjunto = new Set(region);
      const sub = new Map();
      conjunto.forEach((c) => sub.set(c, new Set([...GRAFO.get(c)].filter((v) => conjunto.has(v)))));
      const par = Juego.elegirPartida(sub, Math.random, etapa.min, etapa.max, null);
      if (par) return par;
    }
    return Juego.elegirPartida(GRAFO, Math.random, etapa.min, etapa.max, null);
  }

  function nuevaPartida() {
    const etapa = etapaActual();
    const par = elegirParEnEtapa(etapa);
    if (!par) {
      msg('No se pudo preparar una partida. Recarga la página.', 'error');
      return;
    }
    el.etapa.textContent = `Etapa ${etapa.numero} · ${etapa.nombre}`;
    estado.partida = new Juego.Partida(GRAFO, par.origen, par.destino);
    estado.par = par;
    encuadrar(par.origen, par.destino);
    el.resultado.classList.remove('abierto');
    el.resultado.hidden = true;
    el.buscador.value = '';
    cerrarSugerencias();
    msg(mensajeActual());
    refrescarColores();
    actualizar();
  }

  function mensajeActual() {
    const p = estado.partida;
    return p && !p.terminada ? `Busca un vecino de ${nombre(p.actual)}.` : '';
  }

  function elegir(codigo) {
    const p = estado.partida;
    if (!p || p.terminada) return;
    const r = p.proponer(codigo);
    el.buscador.value = '';
    cerrarSugerencias();
    if (r === 'ok') msg(`¡Conecta! ${nombre(codigo)} está en tu ruta.`, 'ok');
    else if (r === 'final') msg('¡Has llegado al destino!', 'ok');
    else if (r === 'no-vecino') msg(`${nombre(codigo)} no conecta con ${nombre(p.actual)}.`, 'error');
    else if (r === 'repetido') msg(`${nombre(codigo)} ya está en tu ruta.`, 'aviso');
    refrescarColores();
    actualizar();
    if (r === 'final') mostrarResultado();
  }

  function deshacer() {
    const p = estado.partida;
    if (!p || !p.deshacer()) return;
    msg(mensajeActual());
    refrescarColores();
    actualizar();
  }

  function rendirse() {
    const p = estado.partida;
    if (!p || p.terminada) return;
    p.rendirse();
    cerrarMenu();
    refrescarColores();
    actualizar();
    mostrarResultado();
  }

  function actualizar() {
    const p = estado.partida;
    if (!p) return;
    el.actual.textContent = `${bandera(p.actual)} ${nombre(p.actual)}`;
    el.destino.textContent = `${bandera(p.destino)} ${nombre(p.destino)}`;
    const puntos = p.intentos.map((i) => {
      const punto = document.createElement('span');
      punto.className = i.ok ? 'punto ok' : 'punto fallo';
      punto.title = nombre(i.codigo);
      return punto;
    });
    if (p.terminada && !p.rendida) {
      const final = document.createElement('span');
      final.className = 'punto final';
      puntos.push(final);
    }
    el.puntos.replaceChildren(...puntos);
    el.contador.textContent = `${plural(p.ruta.length, 'país', 'países')} · ${plural(p.errores, 'fallo', 'fallos')}`;
    el.deshacer.disabled = p.terminada || p.ruta.length < 2;
  }

  /* ---------- buscador con banderas ---------- */

  function buscar(texto) {
    const q = normalizar(texto);
    if (!q) return [];
    return PAISES.filter((p) => normalizar(p.nombre).includes(q))
      .sort((a, b) => {
        const ea = normalizar(a.nombre).startsWith(q) ? 0 : 1;
        const eb = normalizar(b.nombre).startsWith(q) ? 0 : 1;
        return ea - eb || a.nombre.localeCompare(b.nombre, 'es');
      })
      .slice(0, 8);
  }

  function pintarSugerencias() {
    const lista = buscar(el.buscador.value);
    estado.lista = lista;
    estado.indice = 0;
    const p = estado.partida;
    const items = lista.map((pais, i) => {
      const li = document.createElement('li');
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.dataset.codigo = pais.codigo;
      boton.setAttribute('role', 'option');
      if (i === 0) boton.classList.add('activa');
      if (p && (p.ruta.includes(pais.codigo) || p.fallos.includes(pais.codigo))) boton.classList.add('usado');
      const b = document.createElement('span');
      b.className = 'bandera';
      b.textContent = bandera(pais.codigo);
      const n = document.createElement('span');
      n.textContent = pais.nombre;
      boton.append(b, n);
      li.appendChild(boton);
      return li;
    });
    el.sugerencias.replaceChildren(...items);
    el.sugerencias.hidden = lista.length === 0;
    el.bandera.textContent = lista[0] ? bandera(lista[0].codigo) : '🌍';
  }

  function cerrarSugerencias() {
    el.sugerencias.hidden = true;
    el.sugerencias.replaceChildren();
    estado.lista = [];
    el.bandera.textContent = '🌍';
  }

  function marcarActiva(indice) {
    el.sugerencias.querySelectorAll('button').forEach((b, i) => b.classList.toggle('activa', i === indice));
    estado.indice = indice;
  }

  /* ---------- resultado, confeti y ranking ---------- */

  function cadena(codigos) {
    return codigos.map((c) => `${bandera(c)} ${nombre(c)}`).join(' → ');
  }

  function leerRanking() {
    try {
      return JSON.parse(leer(CLAVES.ranking, '[]'));
    } catch (e) {
      return [];
    }
  }

  function guardarRanking(p) {
    const lista = leerRanking();
    lista.push({
      puntos: p.puntos,
      origen: p.origen,
      destino: p.destino,
      pasos: p.ruta.length,
      optimo: p.solucion.length,
      fecha: Date.now()
    });
    lista.sort((a, b) => b.puntos - a.puntos || a.pasos - b.pasos || a.fecha - b.fecha);
    guardar(CLAVES.ranking, JSON.stringify(lista.slice(0, 10)));
  }

  function pintarRanking() {
    const lista = leerRanking();
    if (!lista.length) {
      const vacio = document.createElement('li');
      vacio.className = 'vacio';
      vacio.textContent = 'Aún no hay partidas completadas.';
      el.ranking.replaceChildren(vacio);
      return;
    }
    el.ranking.replaceChildren(
      ...lista.map((r) => {
        const li = document.createElement('li');
        li.textContent = `${r.puntos} pts · ${cadena([r.origen, r.destino])} · ${plural(r.pasos, 'país', 'países')}`;
        return li;
      })
    );
  }

  /* Confeti y banderas de la ruta que cae sobre la pantalla al ganar. */
  function celebrar(codigosRuta) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const capa = document.createElement('div');
    capa.className = 'confeti';
    capa.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 90; i++) {
      const pieza = document.createElement('span');
      pieza.className = 'pieza';
      pieza.style.left = `${Math.random() * 100}%`;
      pieza.style.background = COLORES_CONFETI[i % COLORES_CONFETI.length];
      pieza.style.animationDelay = `${Math.random() * 0.8}s`;
      pieza.style.animationDuration = `${2.4 + Math.random() * 1.8}s`;
      capa.appendChild(pieza);
    }
    codigosRuta.forEach((codigo, i) => {
      const bandera_ = document.createElement('span');
      bandera_.className = 'bandera-volando';
      bandera_.textContent = bandera(codigo);
      bandera_.style.left = `${5 + ((i * 37) % 88)}%`;
      bandera_.style.animationDelay = `${0.2 + i * 0.12}s`;
      bandera_.style.animationDuration = `${3 + (i % 3) * 0.5}s`;
      capa.appendChild(bandera_);
    });
    document.body.appendChild(capa);
    setTimeout(() => capa.remove(), 5200);
  }

  function mostrarResultado() {
    const p = estado.partida;
    if (!p) return;
    const ganada = !p.rendida;
    el.resTitulo.textContent = ganada ? '¡Ruta completada!' : 'Te has rendido';
    el.resRuta.textContent = cadena([p.origen, p.destino]);
    el.resStats.textContent = `${p.puntos} puntos · ${plural(p.ruta.length, 'país', 'países')} · óptimo ${p.solucion.length} · ${plural(p.errores, 'fallo', 'fallos')}`;
    el.resMejor.textContent = `La mejor ruta era: ${cadena(p.solucion)}`;
    if (!ganada) {
      el.resAhorro.textContent = '';
    } else if (p.ruta.length > p.solucion.length) {
      const ahorro = p.ruta.length - p.solucion.length;
      el.resAhorro.textContent = `Podrías haber ahorrado ${plural(ahorro, 'país', 'países')}.`;
    } else {
      el.resAhorro.textContent = '¡Has hecho la ruta óptima!';
    }
    if (ganada) {
      guardar(CLAVES.victorias, String((Number(leer(CLAVES.victorias, '0')) || 0) + 1));
      guardarRanking(p);
      celebrar(p.ruta);
    }
    cerrarMenu();
    el.resultado.hidden = false;
    el.resultado.classList.add('abierto');
  }

  function cerrarResultado() {
    el.resultado.classList.remove('abierto');
    el.resultado.hidden = true;
  }

  /* ---------- menú y pantalla completa ---------- */

  function abrirMenu() {
    pintarRanking();
    el.menu.classList.add('abierto');
    el.menu.setAttribute('aria-hidden', 'false');
    el.abrirMenu.setAttribute('aria-expanded', 'true');
  }

  function cerrarMenu() {
    el.menu.classList.remove('abierto');
    el.menu.setAttribute('aria-hidden', 'true');
    el.abrirMenu.setAttribute('aria-expanded', 'false');
  }

  function pantallaCompleta() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
      return;
    }
    if (document.documentElement.requestFullscreen && document.fullscreenEnabled) {
      document.documentElement.requestFullscreen().catch(() => {
        msg('Tu navegador no permite pantalla completa aquí.', 'aviso');
      });
    } else {
      msg('En iPhone, añade la web a la pantalla de inicio para verla a pantalla completa.', 'aviso');
    }
  }

  /* ---------- eventos ---------- */

  function enlazar() {
    el.abrirMenu.addEventListener('click', abrirMenu);
    el.cerrarMenu.addEventListener('click', cerrarMenu);
    el.pantalla.addEventListener('click', pantallaCompleta);
    el.zoomMas.addEventListener('click', () => zoom(1));
    el.zoomMenos.addEventListener('click', () => zoom(-1));
    el.norte.addEventListener('click', centrar);
    el.reintentarMapa.addEventListener('click', () => cargarMapa(1));

    document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => fijarModo(b.dataset.modo)));

    el.deshacer.addEventListener('click', () => {
      deshacer();
      cerrarMenu();
    });
    el.rendirse.addEventListener('click', rendirse);
    el.nueva.addEventListener('click', () => {
      nuevaPartida();
      cerrarMenu();
    });
    el.resSiguiente.addEventListener('click', nuevaPartida);
    el.resCerrar.addEventListener('click', cerrarResultado);

    el.buscador.addEventListener('input', pintarSugerencias);
    el.buscador.addEventListener('keydown', (e) => {
      const n = estado.lista.length;
      if (!n) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        marcarActiva((estado.indice + 1) % n);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        marcarActiva((estado.indice - 1 + n) % n);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        elegir(estado.lista[estado.indice].codigo);
      }
    });
    el.buscador.addEventListener('blur', () => setTimeout(cerrarSugerencias, 150));

    /* pointerdown elige al primer toque; mousedown evita que el campo pierda el foco. */
    el.sugerencias.addEventListener('pointerdown', (e) => {
      const boton = e.target.closest('button[data-codigo]');
      if (!boton) return;
      e.preventDefault();
      elegir(boton.dataset.codigo);
    });
    el.sugerencias.addEventListener('mousedown', (e) => e.preventDefault());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        cerrarMenu();
        cerrarResultado();
      }
    });

    window.addEventListener('resize', () => {
      if (estado.mapa) estado.mapa.invalidateSize();
    });
  }

  /* ---------- arranque ---------- */

  function iniciar() {
    const modoGuardado = leer(CLAVES.modo, 'facil');
    fijarModo(NOMBRE_CORTO[modoGuardado] ? modoGuardado : 'facil');
    enlazar();
    nuevaPartida();
    cargarMapa();
  }

  iniciar();
})();
