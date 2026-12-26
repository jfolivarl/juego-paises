'use strict';

(function () {
  const URL_FRONTERAS = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json';
  const ID_ANTARTIDA = '010';
  const PIXEL_GLOBO = 0.22;
  const CLAVE_VISTA = 'conexion-vista';
  const VISTA_INICIAL = { centro: [20, 10], zoom: 2 };

  const BASES = [
    { id: 'ninguno', nombre: 'Sin fondo', crear: null },
    {
      id: 'relieve',
      nombre: 'Relieve',
      crear: () => L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        subdomains: 'abc',
        attribution: '© OpenTopoMap (CC-BY-SA)',
      }),
    },
    {
      id: 'osm',
      nombre: 'OpenStreetMap',
      crear: () => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }),
    },
  ];

  const porCodigo = new Map(PAISES.map((p) => [p.codigo, p]));
  const porNumerico = new Map(PAISES.map((p) => [p.numerico, p.codigo]));
  const grafo = construirGrafo(PAISES.map((p) => p.codigo), FRONTERAS);

  const $ = (id) => document.getElementById(id);
  const el = {
    cargando: $('cargando'),
    abrirMenu: $('abrir-menu'),
    cerrarMenu: $('cerrar-menu'),
    menu: $('menu'),
    formulario: $('formulario'),
    buscador: $('buscador'),
    banderaBusqueda: $('bandera-busqueda'),
    sugerencias: $('sugerencias'),
    mensaje: $('mensaje'),
    origen: $('origen'),
    destino: $('destino'),
    saltos: $('saltos'),
    errores: $('errores'),
    ruta: $('ruta'),
    deshacer: $('deshacer'),
    rendirse: $('rendirse'),
    nueva: $('nueva'),
    pantalla: $('pantalla'),
    resumen: $('resumen'),
    veredicto: $('veredicto'),
    saltosJugador: $('saltos-jugador'),
    saltosOptimos: $('saltos-optimos'),
    rutaJugador: $('ruta-jugador'),
    rutaOptima: $('ruta-optima'),
    repetir: $('repetir'),
    botonesBase: Array.from(document.querySelectorAll('[data-base]')),
    botonesVista: Array.from(document.querySelectorAll('[data-vista]')),
    vistaBoton: $('vista-boton'),
    zoomMas: $('zoom-mas'),
    zoomMenos: $('zoom-menos'),
    escala: $('escala'),
    norte: $('norte'),
  };

  let partida = null;
  let coincidencias = [];
  let indiceSeleccion = -1;
  let visor = null;
  let capaBase = null;
  let globo = null;
  let geografia = [];
  let vista = 'plano';
  const capasPorCodigo = new Map();

  /* ---------- Presentación ---------- */

  function nombre(codigo) {
    return porCodigo.get(codigo).nombre;
  }

  function codigoDeFeature(feature) {
    return porNumerico.get(String(feature.id).padStart(3, '0'));
  }

  function banderaEmoji(codigo) {
    return String.fromCodePoint(...[...codigo.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  }

  function crearBandera(codigo) {
    const span = document.createElement('span');
    span.className = 'bandera';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = banderaEmoji(codigo);
    return span;
  }

  function crearChip(codigo) {
    const li = document.createElement('li');
    li.className = 'chip';
    const texto = document.createElement('span');
    texto.textContent = nombre(codigo);
    li.append(crearBandera(codigo), texto);
    return li;
  }

  function crearMarca(codigo) {
    const div = document.createElement('div');
    div.className = 'marca-pais';
    const texto = document.createElement('span');
    texto.textContent = nombre(codigo);
    div.append(crearBandera(codigo), texto);
    return div;
  }

  function mensaje(texto, tipo) {
    el.mensaje.textContent = texto;
    el.mensaje.className = tipo ? `mensaje ${tipo}` : 'mensaje';
  }

  function veredicto(llegado, jugador, optimo, errores) {
    if (!llegado) {
      return `No llegaste al destino. La ruta más corta tenía ${optimo} saltos.`;
    }
    if (jugador === optimo) {
      const fallos = errores === 0
        ? 'y sin fallos'
        : `y ${errores} ${errores === 1 ? 'fallo' : 'fallos'}`;
      return `¡Ruta óptima! Lo has hecho con el mínimo de ${optimo} saltos ${fallos}.`;
    }
    return `Llegaste con ${jugador} saltos. La ruta más corta tenía ${optimo}: ${jugador - optimo} más.`;
  }

  /* ---------- Mapa Leaflet ---------- */

  function base(extra) {
    return Object.assign(
      { color: '#0b1722', weight: 0.5, dashArray: null, fillColor: '#2a4a66', fillOpacity: 0.8 },
      extra
    );
  }

  const ESTILO = {
    normal: base({}),
    fuera: base({ fillColor: '#1b3145', fillOpacity: 0.35 }),
    origen: base({ fillColor: '#3cc0ca', fillOpacity: 0.95 }),
    destino: base({ fillColor: '#d6ad55', fillOpacity: 0.95 }),
    ruta: base({ fillColor: '#14808a', fillOpacity: 0.9 }),
    fallo: base({ color: '#9fb0c0', weight: 0.6, fillColor: '#9fb0c0', fillOpacity: 0.22 }),
    solucion: base({ color: '#d6ad55', weight: 1.6, dashArray: '4 3', fillColor: '#d6ad55', fillOpacity: 0.12 }),
  };

  function estiloDe(codigo) {
    if (!codigo) return ESTILO.fuera;
    if (!partida) return ESTILO.normal;
    if (codigo === partida.origen) return ESTILO.origen;
    if (codigo === partida.destino) return ESTILO.destino;
    if (partida.ruta.includes(codigo)) return ESTILO.ruta;
    if (partida.fallos.has(codigo)) return ESTILO.fallo;
    if (partida.terminada && partida.solucion && partida.solucion.includes(codigo)) return ESTILO.solucion;
    return ESTILO.normal;
  }

  function pintarMapa() {
    capasPorCodigo.forEach((capa, codigo) => capa.setStyle(estiloDe(codigo)));
  }

  /* ---------- Globo 3D ---------- */

  const GLOBO = {
    normal: { cap: 'rgba(42, 74, 102, 0.9)', alt: 0.004 },
    origen: { cap: 'rgba(60, 192, 202, 1)', alt: 0.02 },
    destino: { cap: 'rgba(214, 173, 85, 1)', alt: 0.02 },
    ruta: { cap: 'rgba(20, 128, 138, 1)', alt: 0.012 },
    fallo: { cap: 'rgba(159, 176, 192, 0.25)', alt: 0.002 },
    solucion: { cap: 'rgba(214, 173, 85, 0.25)', alt: 0.012 },
    fuera: { cap: 'rgba(27, 49, 69, 0.5)', alt: 0.001 },
  };

  function estadoGlobo(codigo) {
    if (!codigo) return 'fuera';
    if (!partida) return 'normal';
    if (codigo === partida.origen) return 'origen';
    if (codigo === partida.destino) return 'destino';
    if (partida.ruta.includes(codigo)) return 'ruta';
    if (partida.fallos.has(codigo)) return 'fallo';
    if (partida.terminada && partida.solucion && partida.solucion.includes(codigo)) return 'solucion';
    return 'normal';
  }

  function pintarGlobo() {
    if (!globo) return;
    globo
      .polygonCapColor((f) => GLOBO[estadoGlobo(codigoDeFeature(f))].cap)
      .polygonAltitude((f) => GLOBO[estadoGlobo(codigoDeFeature(f))].alt);
  }

  function iniciarGlobo() {
    if (globo) return true;
    if (!window.Globe) return false;
    globo = window.Globe()(document.getElementById('globo'))
      .backgroundColor('rgba(0,0,0,0)')
      .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-night.jpg')
      .showAtmosphere(true)
      .atmosphereColor('#3cc0ca')
      .polygonSideColor(() => 'rgba(0,0,0,0)')
      .polygonStrokeColor(() => '#0b1722')
      .polygonsTransitionDuration(300)
      .polygonsData(geografia)
      .onPolygonClick((f) => {
        const codigo = codigoDeFeature(f);
        if (codigo) elegirDesdeMapa(codigo);
      })
      .width(window.innerWidth)
      .height(window.innerHeight);
    globo.controls().autoRotate = false;
    // Render a baja resolución y escalado con píxeles visibles, como en el estilo de píxel de referencia.
    globo.renderer().setPixelRatio(PIXEL_GLOBO);
    pintarGlobo();
    return true;
  }

  function fijarVista(nueva) {
    if (nueva === 'globo' && !iniciarGlobo()) {
      mensaje('El globo 3D no está disponible. Revisa la conexión.', 'aviso');
      return;
    }
    vista = nueva;
    const esGlobo = nueva === 'globo';
    document.getElementById('mapa').hidden = esGlobo;
    document.getElementById('globo').hidden = !esGlobo;
    el.zoomMas.hidden = esGlobo;
    el.zoomMenos.hidden = esGlobo;
    el.escala.hidden = esGlobo;
    el.vistaBoton.textContent = esGlobo ? '2D' : '3D';
    el.vistaBoton.setAttribute('aria-label', esGlobo ? 'Cambiar a mapa 2D' : 'Cambiar a globo 3D');
    try {
      localStorage.setItem(CLAVE_VISTA, nueva);
    } catch (e) {
      /* Sin almacenamiento: la vista se recuerda solo durante la sesión */
    }
    if (esGlobo) {
      globo.width(window.innerWidth).height(window.innerHeight);
      pintarGlobo();
    } else if (visor) {
      visor.invalidateSize();
    }
    el.botonesVista.forEach((b) => {
      const activa = b.dataset.vista === nueva;
      b.classList.toggle('activo', activa);
      b.setAttribute('aria-pressed', String(activa));
    });
  }

  function fijarBase(id) {
    if (capaBase) {
      visor.removeLayer(capaBase);
      capaBase = null;
    }
    const elegida = BASES.find((b) => b.id === id);
    if (elegida && elegida.crear) {
      capaBase = elegida.crear().addTo(visor);
    }
    el.botonesBase.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.base === id)));
  }

  function iniciarVisor() {
    visor = L.map('mapa', {
      zoomControl: false,
      attributionControl: false,
      minZoom: 2,
      maxZoom: 8,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      worldCopyJump: true,
    }).setView(VISTA_INICIAL.centro, VISTA_INICIAL.zoom);

    const escala = L.control.scale({ imperial: false, maxWidth: 110 });
    escala._map = visor;
    el.escala.appendChild(escala.onAdd(visor));

    el.zoomMas.addEventListener('click', () => visor.zoomIn());
    el.zoomMenos.addEventListener('click', () => visor.zoomOut());
    el.norte.addEventListener('click', () => {
      if (vista === 'globo' && globo) globo.pointOfView({ lat: 0, lng: 0, altitude: 2.4 }, 800);
      else visor.setView(VISTA_INICIAL.centro, VISTA_INICIAL.zoom);
    });
    visor.on('zoomend', () => {
      el.zoomMas.disabled = visor.getZoom() >= visor.getMaxZoom();
      el.zoomMenos.disabled = visor.getZoom() <= visor.getMinZoom();
    });

    fijarBase('ninguno');
    visor.fire('zoomend');
  }

  function dibujarPaises(topo) {
    const coleccion = topojson.feature(topo, topo.objects.countries);
    geografia = coleccion.features.filter((f) => String(f.id).padStart(3, '0') !== ID_ANTARTIDA);
    if (globo) globo.polygonsData(geografia);
    const capa = L.geoJSON(coleccion, {
      filter: (feature) => String(feature.id).padStart(3, '0') !== ID_ANTARTIDA,
      style: (feature) => estiloDe(codigoDeFeature(feature)),
      onEachFeature: (feature, layer) => {
        const codigo = codigoDeFeature(feature);
        if (!codigo) return;
        capasPorCodigo.set(codigo, layer);
        layer.on('click', () => elegirDesdeMapa(codigo));
      },
    }).addTo(visor);

    capa.bringToFront();
    el.cargando.hidden = true;
    pintarMapa();
    pintarGlobo();
  }

  /* ---------- Buscador ---------- */

  function normalizar(texto) {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function buscar(texto) {
    const consulta = normalizar(texto);
    if (!consulta || !partida || partida.terminada) return [];
    const usados = new Set(partida.ruta);
    const empiezan = [];
    const contienen = [];
    for (const p of PAISES) {
      if (usados.has(p.codigo)) continue;
      const n = normalizar(p.nombre);
      if (n.startsWith(consulta)) empiezan.push(p);
      else if (n.includes(consulta)) contienen.push(p);
    }
    return [...empiezan, ...contienen].slice(0, 8);
  }

  function mostrarBandera(codigo) {
    el.banderaBusqueda.replaceChildren();
    if (!codigo) {
      el.banderaBusqueda.hidden = true;
      return;
    }
    el.banderaBusqueda.append(crearBandera(codigo));
    el.banderaBusqueda.hidden = false;
  }

  function cerrarSugerencias() {
    mostrarBandera(partida ? partida.actual : null);
    coincidencias = [];
    indiceSeleccion = -1;
    el.sugerencias.replaceChildren();
    el.sugerencias.hidden = true;
    el.buscador.setAttribute('aria-expanded', 'false');
    el.buscador.removeAttribute('aria-activedescendant');
  }

  function resaltarSugerencia() {
    const items = el.sugerencias.children;
    for (let i = 0; i < items.length; i++) {
      const activa = i === indiceSeleccion;
      items[i].classList.toggle('activa', activa);
      items[i].setAttribute('aria-selected', String(activa));
    }
    if (indiceSeleccion >= 0) {
      mostrarBandera(coincidencias[indiceSeleccion].codigo);
      el.buscador.setAttribute('aria-activedescendant', `opcion-${coincidencias[indiceSeleccion].codigo}`);
    } else {
      el.buscador.removeAttribute('aria-activedescendant');
    }
  }

  function mostrarSugerencias() {
    coincidencias = buscar(el.buscador.value);
    indiceSeleccion = coincidencias.length ? 0 : -1;

    const items = coincidencias.map((p) => {
      const li = document.createElement('li');
      li.id = `opcion-${p.codigo}`;
      li.className = 'opcion';
      li.setAttribute('role', 'option');
      const texto = document.createElement('span');
      texto.textContent = p.nombre;
      li.append(crearBandera(p.codigo), texto);
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        elegir(p.codigo);
      });
      return li;
    });

    el.sugerencias.replaceChildren(...items);
    el.sugerencias.hidden = items.length === 0;
    el.buscador.setAttribute('aria-expanded', String(items.length > 0));
    resaltarSugerencia();
  }

  /* ---------- Jugada ---------- */

  function actualizar() {
    pintarMapa();
    pintarGlobo();
    mostrarBandera(partida.actual);
    el.origen.replaceChildren(crearMarca(partida.origen));
    el.destino.replaceChildren(crearMarca(partida.destino));
    el.saltos.textContent = String(partida.saltosJugador);
    el.errores.textContent = String(partida.errores);
    el.ruta.replaceChildren(...partida.ruta.map(crearChip));
    el.deshacer.disabled = partida.terminada || partida.ruta.length < 2;
    el.rendirse.disabled = partida.terminada;
    el.buscador.disabled = partida.terminada;
  }

  function elegir(codigo) {
    if (!partida || partida.terminada) return;
    const anterior = partida.actual;
    const resultado = partida.proponer(codigo);
    el.buscador.value = '';
    cerrarSugerencias();

    switch (resultado.motivo) {
      case 'ok':
        mensaje(`${nombre(codigo)} conecta con ${nombre(anterior)}.`, 'ok');
        break;
      case 'final':
        mensaje(`¡Has llegado a ${nombre(codigo)}!`, 'ok');
        break;
      case 'no-vecino':
        mensaje(`${nombre(codigo)} no conecta con ${nombre(anterior)}.`, 'error');
        break;
      case 'repetido':
        mensaje('Ese país ya está en tu ruta.', 'aviso');
        break;
      default:
        break;
    }

    actualizar();
    if (resultado.motivo === 'final') mostrarResumen();
  }

  function elegirDesdeMapa(codigo) {
    if (!partida || partida.terminada) return;
    el.buscador.blur();
    elegir(codigo);
  }

  function nuevaPartida() {
    const par = elegirPartida(grafo);
    if (!par) {
      mensaje('No se pudo generar una partida. Recarga la página.', 'error');
      return;
    }
    partida = new Partida(grafo, par.origen, par.destino);
    el.resumen.hidden = true;
    cerrarSugerencias();
    mensaje(`Conecta ${nombre(par.origen)} con ${nombre(par.destino)}.`);
    actualizar();
  }

  function mostrarResumen() {
    el.veredicto.textContent = veredicto(
      partida.haLlegado,
      partida.saltosJugador,
      partida.saltosOptimos,
      partida.errores
    );
    el.saltosJugador.textContent = `${partida.saltosJugador} saltos`;
    el.saltosOptimos.textContent = `${partida.saltosOptimos} saltos`;
    el.rutaJugador.replaceChildren(...partida.ruta.map(crearChip));
    el.rutaOptima.replaceChildren(...partida.solucion.map(crearChip));
    el.resumen.hidden = false;
    abrirMenu();
  }

  /* ---------- Menú y pantalla completa ---------- */

  function abrirMenu() {
    el.menu.classList.add('abierto');
    el.menu.setAttribute('aria-hidden', 'false');
    el.abrirMenu.setAttribute('aria-expanded', 'true');
  }

  function cerrarMenu() {
    el.menu.classList.remove('abierto');
    el.menu.setAttribute('aria-hidden', 'true');
    el.abrirMenu.setAttribute('aria-expanded', 'false');
  }

  function alternarPantallaCompleta() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
      return;
    }
    document.documentElement.requestFullscreen().catch(() => {
      mensaje('La pantalla completa no está disponible aquí.', 'aviso');
    });
  }

  /* ---------- Eventos ---------- */

  el.buscador.addEventListener('input', mostrarSugerencias);

  el.buscador.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!coincidencias.length) return;
      e.preventDefault();
      const total = coincidencias.length;
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      indiceSeleccion = (indiceSeleccion + paso + total) % total;
      resaltarSugerencia();
    } else if (e.key === 'Escape') {
      cerrarSugerencias();
    }
  });

  el.buscador.addEventListener('blur', cerrarSugerencias);

  el.formulario.addEventListener('submit', (e) => {
    e.preventDefault();
    const elegido = coincidencias[indiceSeleccion] || coincidencias[0];
    if (elegido) {
      elegir(elegido.codigo);
    } else {
      mensaje('Escribe el nombre de un país de la lista.', 'aviso');
    }
  });

  el.deshacer.addEventListener('click', () => {
    if (partida.deshacer()) {
      mensaje('Último país retirado de la ruta.');
      actualizar();
    }
  });

  el.rendirse.addEventListener('click', () => {
    partida.rendirse();
    mensaje('Partida terminada. Aquí tienes la ruta más corta.', 'aviso');
    actualizar();
    mostrarResumen();
  });

  el.nueva.addEventListener('click', nuevaPartida);
  el.repetir.addEventListener('click', nuevaPartida);
  el.abrirMenu.addEventListener('click', () => {
    if (el.menu.classList.contains('abierto')) cerrarMenu();
    else abrirMenu();
  });
  el.cerrarMenu.addEventListener('click', cerrarMenu);
  el.pantalla.addEventListener('click', alternarPantallaCompleta);

  el.botonesBase.forEach((b) => {
    b.addEventListener('click', () => fijarBase(b.dataset.base));
  });

  el.botonesVista.forEach((b) => {
    b.addEventListener('click', () => fijarVista(b.dataset.vista));
  });

  el.vistaBoton.addEventListener('click', () => fijarVista(vista === 'globo' ? 'plano' : 'globo'));

  window.addEventListener('resize', () => {
    if (globo && vista === 'globo') globo.width(window.innerWidth).height(window.innerHeight);
  });

  document.addEventListener('fullscreenchange', () => {
    el.pantalla.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
    if (visor) visor.invalidateSize();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (el.sugerencias.hidden === false) cerrarSugerencias();
    else if (el.menu.classList.contains('abierto')) cerrarMenu();
  });

  /* ---------- Arranque ---------- */

  iniciarVisor();
  nuevaPartida();

  let vistaGuardada = null;
  try {
    vistaGuardada = localStorage.getItem(CLAVE_VISTA);
  } catch (e) {
    vistaGuardada = null;
  }
  if (vistaGuardada === 'globo') fijarVista('globo');

  fetch(URL_FRONTERAS)
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(dibujarPaises)
    .catch(() => {
      el.cargando.textContent = 'No se pudo cargar el mapa. Puedes seguir jugando con el buscador.';
    });
})();
