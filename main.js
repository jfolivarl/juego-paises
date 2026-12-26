/* global L, topojson, PAISES, FRONTERAS, Juego */
'use strict';

(function () {
  const URL_MUNDO = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';
  const URL_GLOBO = 'https://cdn.jsdelivr.net/npm/globe.gl@2/dist/globe.gl.min.js';
  const CENTRO = [20, 10];
  const PIXEL = 0.22;
  const CLAVES = { modo: 'conexion-modo', vista: 'conexion-vista', base: 'conexion-base', ranking: 'conexion-ranking' };
  const NOMBRE_MODO = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil' };
  const BASES = {
    relieve: { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', opciones: { maxZoom: 17, subdomains: 'abc', attribution: '© OpenTopoMap' } },
    osm: { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', opciones: { maxZoom: 19, attribution: '© OpenStreetMap' } }
  };
  const COLOR = {
    normal: '#1f3a52',
    origen: '#3cc0ca',
    destino: '#d6ad55',
    ruta: '#3fb950',
    fallo: '#e5484d',
    solucion: '#d6ad55'
  };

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
    mapa: $('mapa'),
    globo: $('globo'),
    vistaBoton: $('vista-boton'),
    pantalla: $('pantalla'),
    zoomMas: $('zoom-mas'),
    zoomMenos: $('zoom-menos'),
    norte: $('norte'),
    escala: $('escala'),
    menu: $('menu'),
    abrirMenu: $('abrir-menu'),
    cerrarMenu: $('cerrar-menu'),
    modoTexto: $('modo-texto'),
    bloqueBase: $('bloque-base'),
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
    base: 'relieve',
    vista: 'plano',
    partida: null,
    features: [],
    mapa: null,
    geo: null,
    capa: null,
    globo: null,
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
      /* almacenamiento no disponible: el juego sigue funcionando */
    }
  }

  function cargarScript(url) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${url}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = url;
      s.onload = resolve;
      s.onerror = () => reject(new Error(url));
      document.head.appendChild(s);
    });
  }

  function plural(n, uno, varios) {
    return `${n} ${n === 1 ? uno : varios}`;
  }

  function msg(texto, tipo) {
    el.mensaje.textContent = texto;
    el.mensaje.dataset.tipo = tipo || '';
  }

  /* ---------- estado visual de cada país ---------- */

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
    if (e === 'normal') {
      if (estado.modo === 'facil') {
        return { fillColor: '#ffffff', fillOpacity: 0.05, color: '#ffffff', opacity: 0.45, weight: 0.6 };
      }
      if (estado.modo === 'dificil') {
        return { fillColor: '#000000', fillOpacity: 0, color: '#000000', opacity: 0, weight: 0 };
      }
      return { fillColor: COLOR.normal, fillOpacity: 0.92, color: '#0b1722', opacity: 1, weight: 0.6 };
    }
    if (e === 'solucion') {
      return { fillColor: COLOR.solucion, fillOpacity: 0.3, color: COLOR.solucion, opacity: 1, weight: 1.4, dashArray: '4 3' };
    }
    const visible = { fillColor: COLOR[e], fillOpacity: 0.92, color: '#0b1722', opacity: 1, weight: 0.8 };
    if (e === 'origen' || e === 'destino') visible.weight = 1.4;
    return visible;
  }

  function colorGlobo(codigo) {
    const e = estadoDe(codigo);
    if (e === 'normal') return estado.modo === 'dificil' ? 'rgba(0,0,0,0)' : 'rgba(31,58,82,0.95)';
    if (e === 'solucion') return 'rgba(214,173,85,0.35)';
    return COLOR[e];
  }

  function altitudGlobo(codigo) {
    const e = estadoDe(codigo);
    if (e === 'normal') return estado.modo === 'dificil' ? 0 : 0.006;
    if (e === 'origen' || e === 'destino' || e === 'ruta') return 0.02;
    return 0.012;
  }

  function refrescarColores() {
    if (estado.geo) estado.geo.eachLayer((capa) => capa.setStyle(estiloMapa(capa.codigo)));
    if (estado.globo) {
      estado.globo.polygonCapColor((d) => colorGlobo(d.codigo));
      estado.globo.polygonAltitude((d) => altitudGlobo(d.codigo));
    }
  }

  /* ---------- mapa plano (Leaflet) ---------- */

  function iniciarMapa() {
    const mapa = L.map(el.mapa, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 2,
      maxZoom: 8,
      worldCopyJump: true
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
    el.escala.appendChild(escala.getContainer());

    fijarBase(estado.base);
  }

  function fijarBase(base) {
    estado.base = base;
    guardar(CLAVES.base, base);
    document.querySelectorAll('[data-base]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === base)));
    if (!estado.mapa) return;
    if (estado.capa) estado.mapa.removeLayer(estado.capa);
    estado.capa = null;
    if (estado.modo === 'facil') {
      const { url, opciones } = BASES[base];
      estado.capa = L.tileLayer(url, opciones).addTo(estado.mapa);
    }
  }

  /* ---------- globo 3D (globe.gl, solo cuando se pide) ---------- */

  function texturaOscura() {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 4;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f1e2d';
    ctx.fillRect(0, 0, 4, 4);
    return c.toDataURL();
  }

  async function asegurarGlobo() {
    if (estado.globo) return estado.globo;
    await cargarScript(URL_GLOBO);
    const g = window.Globe()(el.globo)
      .width(window.innerWidth)
      .height(window.innerHeight)
      .backgroundColor('rgba(0,0,0,0)')
      .globeImageUrl(texturaOscura())
      .showAtmosphere(true)
      .atmosphereColor('#3cc0ca')
      .atmosphereAltitude(0.12)
      .polygonsData(estado.features)
      .polygonCapColor((d) => colorGlobo(d.codigo))
      .polygonSideColor(() => 'rgba(0,0,0,0)')
      .polygonStrokeColor(() => '#0b1722')
      .polygonAltitude((d) => altitudGlobo(d.codigo))
      .polygonsTransitionDuration(0);
    g.renderer().setPixelRatio(PIXEL);
    g.pointOfView({ lat: CENTRO[0], lng: CENTRO[1], altitude: 2.2 }, 0);
    estado.globo = g;
    return g;
  }

  async function fijarVista(vista) {
    estado.vista = vista;
    guardar(CLAVES.vista, vista);
    el.vistaBoton.textContent = vista === 'plano' ? '3D' : '2D';
    if (vista === 'globo') {
      el.mapa.hidden = true;
      el.globo.hidden = false;
      try {
        await asegurarGlobo();
      } catch (e) {
        msg('No se pudo cargar el globo 3D. Revisa la conexión.', 'error');
        fijarVista('plano');
      }
    } else {
      el.globo.hidden = true;
      el.mapa.hidden = false;
      if (estado.mapa) estado.mapa.invalidateSize();
    }
  }

  function zoom(sentido) {
    if (estado.vista === 'globo' && estado.globo) {
      const pov = estado.globo.pointOfView();
      const altitud = Math.min(4, Math.max(0.3, pov.altitude * (sentido > 0 ? 0.7 : 1.4)));
      estado.globo.pointOfView({ ...pov, altitude: altitud }, 300);
    } else if (estado.mapa) {
      if (sentido > 0) estado.mapa.zoomIn();
      else estado.mapa.zoomOut();
    }
  }

  function norte() {
    if (estado.vista === 'globo' && estado.globo) {
      estado.globo.pointOfView({ lat: 0, lng: 0, altitude: 2.2 }, 600);
    } else if (estado.mapa) {
      estado.mapa.setView(CENTRO, 2);
    }
  }

  /* ---------- modos de juego ---------- */

  function fijarModo(modo) {
    estado.modo = modo;
    guardar(CLAVES.modo, modo);
    el.modoTexto.textContent = NOMBRE_MODO[modo];
    document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    el.bloqueBase.hidden = modo !== 'facil';
    fijarBase(estado.base);
    refrescarColores();
  }

  /* ---------- partida ---------- */

  function nuevaPartida() {
    const par = Juego.elegirPartida(GRAFO, Math.random, 3, 6, null);
    if (!par) {
      msg('No se pudo preparar una partida. Recarga la página.', 'error');
      return;
    }
    estado.partida = new Juego.Partida(GRAFO, par.origen, par.destino);
    el.resultado.classList.remove('abierto');
    el.resultado.hidden = true;
    el.buscador.value = '';
    cerrarSugerencias();
    msg('');
    refrescarColores();
    actualizar();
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
    msg('');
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
    if (!el.mensaje.textContent && !p.terminada) {
      msg(`Busca un vecino de ${nombre(p.actual)}.`);
    }
  }

  /* ---------- buscador con banderas ---------- */

  function buscar(texto) {
    const q = normalizar(texto);
    if (!q) return [];
    const coinciden = PAISES.filter((p) => normalizar(p.nombre).includes(q));
    coinciden.sort((a, b) => {
      const ea = normalizar(a.nombre).startsWith(q) ? 0 : 1;
      const eb = normalizar(b.nombre).startsWith(q) ? 0 : 1;
      return ea - eb || a.nombre.localeCompare(b.nombre, 'es');
    });
    return coinciden.slice(0, 8);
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
      const usado = p && (p.ruta.includes(pais.codigo) || p.fallos.includes(pais.codigo));
      if (usado) boton.classList.add('usado');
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
    const botones = el.sugerencias.querySelectorAll('button');
    botones.forEach((b, i) => b.classList.toggle('activa', i === indice));
    estado.indice = indice;
  }

  /* ---------- resultado y ranking ---------- */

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
    if (ganada) guardarRanking(p);
    cerrarMenu();
    el.resultado.hidden = false;
    el.resultado.classList.add('abierto');
  }

  /* ---------- menú ---------- */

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

  function cerrarResultado() {
    el.resultado.classList.remove('abierto');
    el.resultado.hidden = true;
  }

  /* ---------- eventos ---------- */

  function enlazar() {
    el.abrirMenu.addEventListener('click', abrirMenu);
    el.cerrarMenu.addEventListener('click', cerrarMenu);
    el.vistaBoton.addEventListener('click', () => fijarVista(estado.vista === 'plano' ? 'globo' : 'plano'));
    el.zoomMas.addEventListener('click', () => zoom(1));
    el.zoomMenos.addEventListener('click', () => zoom(-1));
    el.norte.addEventListener('click', norte);

    document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => fijarModo(b.dataset.modo)));
    document.querySelectorAll('[data-base]').forEach((b) => b.addEventListener('click', () => fijarBase(b.dataset.base)));

    el.deshacer.addEventListener('click', () => {
      deshacer();
      cerrarMenu();
    });
    el.rendirse.addEventListener('click', rendirse);
    el.nueva.addEventListener('click', () => {
      nuevaPartida();
      cerrarMenu();
    });
    el.pantalla.addEventListener('click', pantallaCompleta);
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

    el.sugerencias.addEventListener('mousedown', (e) => {
      const boton = e.target.closest('button[data-codigo]');
      if (!boton) return;
      e.preventDefault();
      elegir(boton.dataset.codigo);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        cerrarMenu();
        cerrarResultado();
      }
    });

    window.addEventListener('resize', () => {
      if (estado.globo) {
        estado.globo.width(window.innerWidth).height(window.innerHeight);
      }
      if (estado.mapa) estado.mapa.invalidateSize();
    });
  }

  /* ---------- arranque ---------- */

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

  async function cargarMundo() {
    const respuesta = await fetch(URL_MUNDO);
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const topo = await respuesta.json();
    const paises = topojson.feature(topo, topo.objects.countries).features;
    estado.features = paises
      .filter((f) => String(f.id).padStart(3, '0') !== '010')
      .map((f) => {
        f.codigo = POR_NUMERICO.get(String(f.id).padStart(3, '0'));
        f.geometry = desenrollarGeometria(f.geometry);
        return f;
      })
      .filter((f) => f.codigo);
  }

  /* ---------- pantalla completa ---------- */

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
    cerrarMenu();
  }

  async function iniciar() {
    estado.modo = leer(CLAVES.modo, 'facil');
    estado.base = leer(CLAVES.base, 'relieve');
    el.modoTexto.textContent = NOMBRE_MODO[estado.modo] || 'Fácil';
    enlazar();
    nuevaPartida();

    try {
      await cargarMundo();
      iniciarMapa();
      fijarModo(estado.modo);
      if (leer(CLAVES.vista, 'plano') === 'globo') await fijarVista('globo');
    } catch (e) {
      msg('No se pudo cargar el mapa. Puedes seguir jugando con el buscador.', 'error');
    } finally {
      el.carga.hidden = true;
    }
  }

  iniciar();
})();
