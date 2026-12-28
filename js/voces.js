// Cada voz tiene su propio vocabulario. Las réplicas con memoria requieren
// tanto un hecho anterior entre esos dos asientos como un saldo aún vigente.
(function (root) {
  const lines = {
    gondor: {
      attack: ['La sombra marcha hacia vuestra frontera.'], cut: ['Este cruce queda bajo nuestra guardia.'],
      lrRival: ['Vigilad los cruces de su nueva ruta.'], laRival: ['Doblad las guardias en la frontera.'],
      trade: ['Queda sellado el pacto.', 'Las puertas de la ciudad quedan abiertas.'],
      ally: ['Otra vez cumplís vuestra palabra.', 'Vuestros carros ya conocen la puerta.'],
      refuse: ['La ciudad necesita esas reservas.', 'El Consejo declina la oferta.'],
      refused: ['Respetamos vuestra decisión.', 'Retirad la embajada.'],
      raid: ['¡El Nazgûl sobre nuestras almenas!', '¡A cubierto, guardias del muro!'],
      block: ['Nos han cerrado el paso fronterizo.', 'Habrá que desviar la escolta.'],
      betrayal: ['¿Así honráis nuestro último trato?', 'Ayer socios, hoy bajo asedio.'],
      oldRaid: ['Aceptamos, pese a vuestra sombra alada.'],
      oldBlock: ['Hay trato. El paso cerrado sigue en la memoria.'],
      lr: ['Un solo camino une nuestras torres.', 'Los correos ya cruzan todo el reino.'],
      la: ['La guardia ha respondido en pleno.', '¡Alzad los estandartes de la guardia!'],
      near: ['Preparad la corona en la Ciudad Blanca.', 'Ya se oyen las campanas de la ciudad.'],
      threat: ['¡A los muros! Su triunfo está cerca.', 'La corona peligra. Reunid al Consejo.']
    },
    rohan: {
      attack: ['¡Que la sombra os frene el galope!'], cut: ['Buscad otro vado, jinetes.'],
      lrRival: ['¡Nos han ganado por varias leguas!'], laRival: ['¡Hay más lanzas que las nuestras!'],
      trade: ['¡Cargad las alforjas!', 'Trato hecho. ¡En marcha!'],
      ally: ['¡Otra buena carga, viejos amigos!', 'Da gusto volver a cabalgar juntos.'],
      refuse: ['Hoy no suelto las riendas.', 'Por eso ni ensillo el caballo.'],
      refused: ['¡Media vuelta, jinetes!', 'Buscaremos otra feria.'],
      raid: ['¡Esa sombra espanta a las monturas!', '¡Dispersaos por la llanura!'],
      block: ['¡Nos han cerrado la cañada!', 'Rodearemos su empalizada al galope.'],
      betrayal: ['¡Y yo que os abrí mis alforjas!', '¿Tan poco valió nuestro trato?'],
      oldRaid: ['Hay trato. Mi yegua aún teme a vuestro Nazgûl.'],
      oldBlock: ['Pasen las cargas, aunque nos cerrasteis la senda.'],
      lr: ['¡De punta a punta sin desmontar!', 'Donde hay cascos, hay camino.'],
      la: ['¡Qué trueno de cascos!', '¡Toda la caballería a una!'],
      near: ['¡Ya se ve la meta desde la silla!', '¡Un último galope!'],
      threat: ['¡Nos sacan un cuerpo de ventaja!', '¡Espuelas! Se nos escapa la victoria.']
    },
    mordor: {
      attack: ['Oíd el grito. Ya está sobre vosotros.'], cut: ['Vuestro camino termina aquí.'],
      lrRival: ['Su camino ya roza nuestras sombras.'], laRival: ['Dejad que presuman de sus filas.'],
      trade: ['Dejad la carga en la Puerta Negra.', 'El precio basta. Pasad.'],
      ally: ['Otra entrega puntual. Servís bien.', 'De nuevo nos sois útiles.'],
      refuse: ['Traed más. Mucho más.', 'Mordor no reparte limosnas.'],
      refused: ['Guardadlo. Por ahora.', 'Mal momento para negaros.'],
      raid: ['¿Contra nosotros enviáis a la sombra?', 'Ese grito debía oírse en otras tierras.'],
      block: ['Vuestro poblado estorba.', 'Una barrera más que rodear.'],
      betrayal: ['Ayer pagabais. Hoy desafiáis.', 'Nuestro trato no os ha enseñado prudencia.'],
      oldRaid: ['Acepto. Aún oigo el grito de vuestro espectro.'],
      oldBlock: ['Comerciad. Recordamos quién cortó la marcha.'],
      lr: ['Cada legua lleva nuestra marca.', 'Todos los caminos acaban en la sombra.'],
      la: ['Ya no se ve el suelo entre las filas.', 'Que tiemble la tierra bajo las botas.'],
      near: ['Hasta el horizonte se oscurece.', 'Ya casi se arrodillan todos.'],
      threat: ['Que no alcancen la corona.', 'Demasiado cerca. Cerrad filas.']
    },
    elfos: {
      attack: ['La sombra ha elegido vuestra ribera.'], cut: ['Aquí termina vuestro sendero.'],
      lrRival: ['Sus caminos llegan más allá del bosque.'], laRival: ['Su hueste oscurece la ribera.'],
      trade: ['Que el río lleve el trato a buen puerto.', 'Ambas orillas ganan hoy.'],
      ally: ['Volvéis, como el río tras el deshielo.', 'Otro buen fruto de aquella alianza.'],
      refuse: ['La oferta aún está verde.', 'Esperaremos otra marea.'],
      refused: ['El río hallará otro cauce.', 'Tal vez en otra luna.'],
      raid: ['Han callado las aves del bosque.', 'Una sombra cruza las copas.'],
      block: ['Donde hubo senda se alza un muro.', 'El sendero muere en vuestra aldea.'],
      betrayal: ['¿Ya se secó la tinta de nuestro pacto?', 'Aún resuena vuestra palabra en el bosque.'],
      oldRaid: ['Hay trato, aunque las aves recuerdan aquel grito.'],
      oldBlock: ['El trato florece pese a la senda que cerrasteis.'],
      lr: ['De raíz en raíz tejimos la gran senda.', 'Hasta el último valle recibe visitas.'],
      la: ['Un bosque de lanzas bajo la luna.', 'La hueste ha salido de la espesura.'],
      near: ['Ya asoma el alba de nuestra victoria.', 'Queda una estrofa para cerrar el canto.'],
      threat: ['Otra voz se acerca al último verso.', 'Su victoria ya se refleja en el agua.']
    },
    enanos: {
      attack: ['¡A ver cómo guardáis ahora los cofres!'], cut: ['Aquí va la primera piedra. Rodeadla.'],
      lrRival: ['¡Tanta calzada y ni un peaje para mí!'], laRival: ['¡Otra hueste mayor! Al yunque.'],
      trade: ['Peso justo. ¡Al almacén!', 'Cerrad el libro de cuentas.'],
      ally: ['¡Otro trato de ley!', 'Vuestra firma ya vale oro aquí.'],
      refuse: ['La balanza se inclina demasiado.', '¡Ni por una jarra más!'],
      refused: ['Pues de vuelta al cofre.', '¡Más para nuestra bodega!'],
      raid: ['¡Cerrad las bóvedas, viene el espectro!', '¡Hasta la roca tiembla con ese chillido!'],
      block: ['¡Un poblado en mitad de mi calzada!', 'Tocará picar otro paso.'],
      betrayal: ['¡Esto también va al libro de cuentas!', '¿Y así pagáis el buen precio de ayer?'],
      oldRaid: ['Acepto. Lo del Nazgûl sigue en el libro.'],
      oldBlock: ['Trato hecho. Aún me debéis un camino.'],
      lr: ['¡Ni una losa fuera de sitio!', 'Legua a legua, a golpe de pico.'],
      la: ['¡Más hachas que pelos en mi barba!', '¡Que resuenen los escudos en la montaña!'],
      near: ['¡Sacad la vajilla buena!', 'Ya casi encaja la última piedra.'],
      threat: ['¡Van a llevarse el tesoro!', '¡Por mi barba, casi lo tienen!']
    },
    isengard: {
      attack: ['Veamos cuánto produce esa región ahora.'], cut: ['Un poblado bien situado ahorra una guerra.'],
      lrRival: ['Su red supera la nuestra. Por ahora.'], laRival: ['Habrá que revisar el censo de tropas.'],
      trade: ['El margen es aceptable.', 'Una demora menos en los talleres.'],
      ally: ['Otra entrega sin fallos.', 'Volvéis a cuadrar mis cálculos.'],
      refuse: ['He hecho las cuentas. No.', 'El coste supera al rendimiento.'],
      refused: ['Recalcularé el suministro.', 'Prescindiremos de ese proveedor.'],
      raid: ['¡La sombra detiene los molinos!', 'Ese espectro altera mis plazos.'],
      block: ['Han cortado la línea de suministro.', 'Habrá que redibujar el trazado.'],
      betrayal: ['Un socio menos en mis previsiones.', 'Curiosa forma de saldar nuestro trato.'],
      oldRaid: ['Acepto. He descontado el daño del Nazgûl.'],
      oldBlock: ['Firmemos. Aquel desvío sigue en mis cuentas.'],
      lr: ['Cada tramo según el plano.', 'La red de transporte ya es la mayor.'],
      la: ['Una formación de precisión impecable.', 'La industria ha armado a toda una hueste.'],
      near: ['El plan entra en su última etapa.', 'Ya puedo calcular la hora del triunfo.'],
      threat: ['Su avance supera mis previsiones.', 'Queda poco margen para detenerlos.']
    }
  };

  function create(R, initial) {
    const facts = new Map(), recent = [], turns = new Map();
    let last = -Infinity, time = -Infinity;
    function snapshot(st) {
      return {
        seq: st.seq, evn: st.evn, cur: st.cur, turn: st.turn, players: st.players,
        offer: st.trade?.from, points: st.players.map((_, p) => R.vp(st, p, false)),
        relations: st.players.map((_, p) => ({...st.relations?.[p]}))
      };
    }
    let prev = snapshot(initial);
    return function observe(st, me, now, rejectedBy) {
      if (st.seq === prev.seq) return;
      const before = prev;
      prev = snapshot(st);
      if (st.phase === 'setup' || st.phase === 'over') return;
      const events = st.ev.filter(e => e.n > before.evn);
      const bot = p => st.players[p]?.ai && lines[st.players[p].faction];
      const rival = p => st.players.findIndex((_, i) => i !== p && bot(i));
      const options = [];
      function add(p, kind, q, priority) {
        if (!bot(p)) return;
        const key = p + '/' + q, fact = facts.get(key);
        const score = R.relation(before, p, q);
        let memory;
        // Tras cargar, solo un trato beneficioso puede explicar un saldo positivo.
        // Un saldo negativo no distingue Nazgûl de bloqueo.
        if (!fact && score >= .15 && kind === 'trade') memory = 'ally';
        if (fact && st.turn - fact.turn <= 4 * st.players.length) {
          if (score >= .15 && fact.kind === 'trade')
            memory = kind === 'trade' ? 'ally' : 'betrayal';
          if (score <= -.15 && kind === 'trade')
            memory = {raid:'oldRaid', block:'oldBlock'}[fact.kind];
        }
        if (['trade','raid','block'].includes(kind)) facts.set(key, {kind, turn:st.turn});
        options.push({p, kind, memory, priority:priority + Number(q === me)});
      }
      function harm(q, p, kind, priority) {
        if (q == null || q === p) return;
        if (q === me && bot(p))
          options.push({p, kind:kind === 'raid' ? 'attack' : 'cut', priority:7});
        else add(q, kind, p, priority);
      }
      for (const e of events) {
        if (e.k === 'badge') {
          if (bot(e.p)) add(e.p, e.b, undefined, 10);
          else options.push({p:rival(e.p), kind:e.b + 'Rival', priority:10});
        }
        if (e.k === 'trade') {
          add(e.b, 'trade', e.a, 2);
          add(e.a, 'trade', e.b, 2);
        }
        if (e.k === 'steal') harm(e.from, e.p, 'raid', 6);
        if (e.k === 'robber' && (R.TRES[st.hexes[e.hex].t] || st.hexes[e.hex].t === 'mithril')) {
          const victims = new Set(R.graph(st).H[e.hex].v.map(v => st.b[v]?.p));
          for (const q of victims) if (q !== before.cur && !events.some(x => x.k === 'steal' && x.from === q))
            harm(q, before.cur, 'raid', 5);
        }
        if (e.k === 'build' && e.kind === 's') {
          for (const q of new Set(R.graph(st).V[e.id].edges.map(i => st.r[i])))
            if (q !== e.p) harm(q, e.p, 'block', 6);
        }
      }
      if (before.offer === me && rejectedBy != null && !st.trade)
        options.push({p:rejectedBy, kind:'refuse', priority:1});
      if (rejectedBy === me && bot(before.offer))
        options.push({p:before.offer, kind:'refused', priority:1});
      prev.points.forEach((v,p) => {
        if (v >= R.target(st)-2 && before.points[p] < R.target(st)-2)
          options.push({p:bot(p) ? p : rival(p), kind:bot(p) ? 'near' : 'threat', priority:8});
      });
      // Sin cola ni azar compartido con el motor. Los hitos pueden saltar
      // el límite de turnos, nunca el tiempo mínimo de lectura.
      if (now - time < 5500) return;
      for (const {p,kind,memory,priority} of options.sort((a,b) => b.priority-a.priority)) {
        const voice = bot(p);
        if (!voice || (priority < 8 && st.turn - last < st.players.length)) continue;
        const key = p + '/' + kind;
        if (st.turn - (turns.get(key) ?? -Infinity) < 2 * st.players.length) continue;
        const pool = voice[kind];
        const start = (st.turn + st.evn + p) % pool.length;
        const phrase = [...(voice[memory] || []), ...pool.slice(start), ...pool.slice(0,start)]
          .find(s => !recent.includes(s));
        if (!phrase) continue;
        recent.push(phrase);
        if (recent.length > 10) recent.shift();
        turns.set(key, st.turn);
        last = st.turn;
        time = now;
        return {p, phrase, kind};
      }
    };
  }
  root.Voces = {create};
})(globalThis);
