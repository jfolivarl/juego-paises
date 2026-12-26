'use strict';

/*
 * Lógica del juego: grafo de fronteras, rutas más cortas y partidas.
 * Se expone como window.Juego para que main.js lo use.
 */
(function () {
  function construirGrafo(codigos, fronteras) {
    const grafo = new Map(codigos.map((codigo) => [codigo, new Set()]));
    for (const [a, b] of fronteras) {
      if (!grafo.has(a) || !grafo.has(b)) continue;
      grafo.get(a).add(b);
      grafo.get(b).add(a);
    }
    return grafo;
  }

  function distancias(grafo, origen) {
    const dist = new Map([[origen, 0]]);
    const cola = [origen];
    for (let i = 0; i < cola.length; i++) {
      const actual = cola[i];
      for (const vecino of grafo.get(actual) || []) {
        if (!dist.has(vecino)) {
          dist.set(vecino, dist.get(actual) + 1);
          cola.push(vecino);
        }
      }
    }
    return dist;
  }

  function caminoMasCorto(grafo, origen, destino) {
    if (origen === destino) return [origen];
    const previo = new Map([[origen, null]]);
    const cola = [origen];
    for (let i = 0; i < cola.length; i++) {
      const actual = cola[i];
      for (const vecino of grafo.get(actual) || []) {
        if (previo.has(vecino)) continue;
        previo.set(vecino, actual);
        if (vecino === destino) {
          const ruta = [destino];
          let paso = actual;
          while (paso) {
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

  function elegirPartida(grafo, rng, minSaltos, maxSaltos, evitar) {
    const codigos = [...grafo.keys()].filter((c) => grafo.get(c).size > 0);
    for (let intento = 0; intento < 500; intento++) {
      const origen = codigos[Math.floor(rng() * codigos.length)];
      const candidatos = [...distancias(grafo, origen)]
        .filter(([c, d]) => c !== origen && c !== evitar && d >= minSaltos && d <= maxSaltos)
        .map(([c]) => c);
      if (candidatos.length) {
        return { origen, destino: candidatos[Math.floor(rng() * candidatos.length)] };
      }
    }
    return null;
  }

  /** Una partida: el jugador va encadenando países vecinos desde el origen. */
  class Partida {
    constructor(grafo, origen, destino) {
      this.grafo = grafo;
      this.origen = origen;
      this.destino = destino;
      this.ruta = [origen];
      this.intentos = []; // { codigo, ok } en el orden en que se juegan
      this.errores = 0;
      this.terminada = false;
      this.rendida = false;
      this.solucion = caminoMasCorto(grafo, origen, destino) || [origen, destino];
    }

    get actual() {
      return this.ruta[this.ruta.length - 1];
    }

    get fallos() {
      return [...new Set(this.intentos.filter((i) => !i.ok).map((i) => i.codigo))];
    }

    get puntos() {
      const extra = Math.max(0, this.ruta.length - this.solucion.length);
      return Math.max(0, 1000 - 80 * this.errores - 60 * extra);
    }

    proponer(codigo) {
      if (this.terminada) return 'terminada';
      if (this.ruta.includes(codigo)) return 'repetido';
      if (this.grafo.get(this.actual).has(codigo)) {
        this.ruta.push(codigo);
        this.intentos.push({ codigo, ok: true });
        if (codigo === this.destino) this.terminada = true;
        return this.terminada ? 'final' : 'ok';
      }
      this.errores++;
      this.intentos.push({ codigo, ok: false });
      return 'no-vecino';
    }

    deshacer() {
      if (this.terminada || this.ruta.length < 2) return false;
      this.ruta.pop();
      for (let i = this.intentos.length - 1; i >= 0; i--) {
        if (this.intentos[i].ok) {
          this.intentos.splice(i, 1);
          break;
        }
      }
      return true;
    }

    rendirse() {
      this.terminada = true;
      this.rendida = true;
    }
  }

  window.Juego = { construirGrafo, distancias, caminoMasCorto, elegirPartida, Partida };
})();
