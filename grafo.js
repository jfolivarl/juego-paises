'use strict';

/* Lógica pura del juego: grafo de fronteras, rutas más cortas y estado de la partida. */

/** Construye un mapa código -> Set de vecinos a partir de la lista de fronteras. */
function construirGrafo(codigos, fronteras) {
  const grafo = new Map(codigos.map((codigo) => [codigo, new Set()]));
  for (const [a, b] of fronteras) {
    if (!grafo.has(a) || !grafo.has(b)) continue;
    grafo.get(a).add(b);
    grafo.get(b).add(a);
  }
  return grafo;
}

/** Distancia en saltos desde un origen a cada país alcanzable (BFS). */
function distancias(grafo, origen) {
  const dist = new Map([[origen, 0]]);
  const cola = [origen];
  while (cola.length) {
    const actual = cola.shift();
    for (const vecino of grafo.get(actual)) {
      if (!dist.has(vecino)) {
        dist.set(vecino, dist.get(actual) + 1);
        cola.push(vecino);
      }
    }
  }
  return dist;
}

/** Ruta más corta como lista de códigos (incluye origen y destino) o null si no hay camino. */
function caminoMasCorto(grafo, origen, destino) {
  if (origen === destino) return [origen];
  const previo = new Map([[origen, null]]);
  const cola = [origen];
  while (cola.length) {
    const actual = cola.shift();
    for (const vecino of grafo.get(actual)) {
      if (previo.has(vecino)) continue;
      previo.set(vecino, actual);
      if (vecino === destino) {
        const ruta = [destino];
        let paso = actual;
        while (paso !== null) {
          ruta.unshift(paso);
          paso = previo.get(paso);
        }
        return ruta;
      }
      cola.push(vecino);
    }
  }
  return null;
}

/**
 * Elige un par de países con una distancia entre minSaltos y maxSaltos.
 * rng debe devolver un número en [0, 1).
 */
function elegirPartida(grafo, rng = Math.random, minSaltos = 3, maxSaltos = 6) {
  const codigos = [...grafo.keys()].filter((c) => grafo.get(c).size > 0);
  for (let intento = 0; intento < 500; intento++) {
    const origen = codigos[Math.floor(rng() * codigos.length)];
    const candidatos = [...distancias(grafo, origen)]
      .filter(([codigo, d]) => codigo !== origen && d >= minSaltos && d <= maxSaltos)
      .map(([codigo]) => codigo);
    if (candidatos.length) {
      const destino = candidatos[Math.floor(rng() * candidatos.length)];
      return { origen, destino };
    }
  }
  return null;
}

/** Estado de una partida: la ruta del jugador se construye país a país. */
class Partida {
  constructor(grafo, origen, destino) {
    this.grafo = grafo;
    this.origen = origen;
    this.destino = destino;
    this.ruta = [origen];
    this.fallos = new Set();
    this.errores = 0;
    this.terminada = false;
    this.solucion = caminoMasCorto(grafo, origen, destino);
  }

  get actual() {
    return this.ruta[this.ruta.length - 1];
  }

  /**
   * Propone un país. Devuelve { ok, motivo }.
   * motivo: 'ok' | 'final' | 'repetido' | 'terminada' | 'no-vecino'
   */
  proponer(codigo) {
    if (this.terminada) return { ok: false, motivo: 'terminada' };
    if (this.ruta.includes(codigo)) return { ok: false, motivo: 'repetido' };

    if (this.grafo.get(this.actual).has(codigo)) {
      this.ruta.push(codigo);
      this.fallos.delete(codigo);
      if (codigo === this.destino) {
        this.terminada = true;
        return { ok: true, motivo: 'final' };
      }
      return { ok: true, motivo: 'ok' };
    }

    this.errores++;
    this.fallos.add(codigo);
    return { ok: false, motivo: 'no-vecino' };
  }

  /** Quita el último país de la ruta del jugador. */
  deshacer() {
    if (this.terminada || this.ruta.length < 2) return false;
    this.ruta.pop();
    return true;
  }

  /** Da la partida por terminada sin llegar al destino. */
  rendirse() {
    this.terminada = true;
  }

  /** Saltos de la ruta del jugador (número de fronteras cruzadas). */
  get saltosJugador() {
    return this.ruta.length - 1;
  }

  /** Saltos de la ruta más corta. */
  get saltosOptimos() {
    return this.solucion ? this.solucion.length - 1 : null;
  }

  get haLlegado() {
    return this.ruta[this.ruta.length - 1] === this.destino;
  }
}

if (typeof module !== 'undefined') {
  module.exports = { construirGrafo, distancias, caminoMasCorto, elegirPartida, Partida };
}
