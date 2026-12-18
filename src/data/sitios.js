// Guion REAL de la Fase 1, tomado del documento de Claude Docs
// "Guion y preguntas - Ruta de la Libertad VR (Fase 1)" (19-nov-2026).
// Los datos vienen de prensa y fuentes públicas; lo dudoso está en docs/CONTENIDO.md.
// Los puntos informativos (hotspots) se reparten solos alrededor del visitante.
// Cada puerta tiene 2 preguntas con pista; la medalla se gana al acertar ambas.

// El guía de la ruta (rótulo de los paneles). Su modelo 3D: estilo 'calderon' en src/components/Avatar.jsx.
export const GUIA = 'Teniente Abdón Calderón'

export const FRASES = {
  entrada: 'Mira con calma. Apunta a los puntos brillantes y aprieta el gatillo para saber más.',
  regreso: 'Bienvenido de vuelta. Una pregunta antes de darte tu insignia.',
  falla: 'Ciertamente no es la respuesta, soldado. Te voy a dar una pista, a ver si así aciertas.',
  acierta: '¡Excelente, soldado!',
  bloqueada: 'Esa puerta sigue cerrada. Primero completa la anterior.',
  // afuera, frente al museo: Calderón espera al pie de las gradas y entra con el visitante
  invitar: 'Soy el teniente Abdón Calderón. Acompáñame, soldado: el museo te espera.',
}

export const BIENVENIDA = [
  'Bienvenido, soldado. Soy tu guía en la Ruta de la Libertad.',
  'Hoy recorrerás cinco lugares de Quito donde se decidió nuestra independencia.',
  'Aquel 24 de mayo de 1822 no peleó un solo país. Fue un ejército de muchos pueblos.',
  'Hubo ecuatorianos de Guayaquil, colombianos y venezolanos, peruanos, argentinos y chilenos.',
  'También voluntarios británicos e irlandeses del batallón Albión. Todos por una misma causa.',
  'En cada puerta gana una insignia. Al final, tu pasaporte quedará completo.',
  'Empecemos por la Puerta 1: el Museo de Cera. Adéntrate.',
]

export const CIERRE = [
  'Soldado, completaste la Ruta de la Libertad.',
  'Cinco lugares, cinco insignias y un solo mensaje: la libertad se construyó entre muchos.',
  'Ecuatorianos, venezolanos, colombianos, peruanos, argentinos, chilenos y británicos pelearon juntos.',
  'Hoy esa historia vive en ti. Cuéntala.',
  '¡Honor y gloria! Tu pasaporte está completo.',
]

export const SITIOS = [
  {
    id: 'museo-cera',
    nombre: 'Museo de Cera',
    lugar: 'Centro Histórico, Quito',
    color: '#8C5A3C',
    medalla: 'Insignia del Primer Grito',
    panorama: 'museo-cera.jpg',
    narracion: [
      'Estás en el Museo de Cera, en el antiguo Cuartel Real de Lima.',
      'Aquí se cuenta cómo Quito se alzó contra el poder español.',
      'El primer grito fue el 10 de agosto de 1809. Quito formó su propia junta.',
      'No duró mucho. Los patriotas fueron presos y, el 2 de agosto de 1810, los mataron.',
      'Esa sangre no fue en vano: encendió la lucha que terminaría en Pichincha.',
    ],
    hotspots: [
      { id: 'cera-figuras', titulo: 'Figuras de cera', texto: 'Estas figuras representan a los patriotas y escenas de la época.' },
      { id: 'cera-cuartel', titulo: 'Cuartel Real de Lima', texto: 'Fue cuartel de soldados; luego, cárcel de los patriotas de 1809.' },
      { id: 'cera-fecha', titulo: 'Fecha clave', texto: '10 de agosto de 1809: el Primer Grito de Independencia de Quito.' },
    ],
    preguntas: [
      {
        texto: '¿Qué se celebra cada 10 de agosto?',
        opciones: ['El Primer Grito de Independencia de Quito', 'La Batalla de Pichincha', 'La fundación de Guayaquil'],
        correcta: 0,
        pista: 'Fue trece años antes de Pichincha: el primer intento, no el definitivo.',
      },
      {
        texto: '¿Qué pasó con los patriotas presos del 1809?',
        opciones: ['Fueron liberados con honores', 'Fueron asesinados el 2 de agosto de 1810', 'Se fueron al exilio'],
        correcta: 1,
        pista: 'El 2 de agosto es día de recuerdo y de luto en Quito.',
      },
    ],
    alAcertar: '¡Excelente! Recibes la Insignia del Primer Grito. Te espera la Puerta 2: la Casa de Sucre.',
  },
  {
    id: 'casa-sucre',
    nombre: 'Casa Museo de Sucre',
    lugar: 'Venezuela y Sucre, Quito',
    color: '#3C6E8C',
    medalla: 'Insignia del Gran Mariscal',
    panorama: 'casa-sucre/patio.jpg',
    // Recorrido por la casa: panorámicas de 360° del celular (proyección cilíndrica, ~90° de alto) tomadas en el museo.
    // El patio es el centro: detrás del visitante (junto al muro) están las otras salas como cuadros para entrar.
    // Cada punto informativo dice en qué sala está (si no, va en la de inicio).
    recorrido: {
      inicio: 'patio',
      volver: 'Salir al patio',
      // intro: lo que dice Sucre al entrar a la sala. proporcion: alto/ancho de la foto (para ubicar los puntos).
      // narrador: quién aparece y habla en esa sala, si no es Sucre (estilo de Avatar.jsx).
      salas: [
        { id: 'patio', nombre: 'Patio', foto: 'casa-sucre/patio.jpg', cilindrica: true, proporcion: 0.333,
          intro: 'Este es el patio de mi casa. Detrás de ti están las salas: elige una.' },
        { id: 'operaciones', nombre: 'Sala de operaciones', foto: 'casa-sucre/operaciones.jpg', cilindrica: true, proporcion: 0.311,
          intro: 'Esta es la sala de operaciones. Aquí se recuerda la confianza que Bolívar puso en mí.' },
        { id: 'reuniones', nombre: 'Gran salón', foto: 'casa-sucre/reuniones.jpg', cilindrica: true, proporcion: 0.363,
          intro: 'Este es el gran salón, donde Mariana recibía a la sociedad quiteña.' },
        { id: 'calderon', nombre: 'Sala del retrato de Calderón', foto: 'casa-sucre/calderon.jpg', cilindrica: true, proporcion: 0.329,
          narrador: { nombre: 'Teniente Abdón Calderón', voz: 'guia', estilo: 'calderon' },
          intro: '¡Aquí me tienes otra vez! En la casa de mi general Sucre también está mi retrato. Ven, te lo muestro.' },
        { id: 'dormitorio', nombre: 'Dormitorio', foto: 'casa-sucre/dormitorio.jpg', cilindrica: true, proporcion: 0.318,
          intro: 'Este es el dormitorio de la casa. Mira las cartas de la pared.' },
        { id: 'capilla', nombre: 'Capilla', foto: 'casa-sucre/capilla.jpg', cilindrica: true, proporcion: 0.298,
          intro: 'Esta es la capilla, el oratorio de la familia.' },
      ],
    },
    // En su casa el narrador es Sucre (sentado en su silla, en cada sala), en primera persona.
    narrador: { nombre: 'Mariscal Antonio José de Sucre', voz: 'sucre' },
    narracion: [
      'Bienvenido a mi casa. Soy Antonio José de Sucre; aquí viví con mi esposa, Mariana Carcelén.',
      'Nací en Cumaná, Venezuela, en 1795. Luché por la libertad de muchos países.',
      'Dirigí la batalla de Pichincha, y después la de Ayacucho, el 9 de diciembre de 1824.',
      'Por Ayacucho me dieron el título de Gran Mariscal de Ayacucho.',
      'Mariana Carcelén, Marquesa de Solanda, se casó conmigo en 1828.',
      'Viví muy poco aquí: mis deberes me llamaban lejos. Me asesinaron en 1830.',
    ],
    // Textos de las placas del museo (fotos de Wilmer, 5-dic-2026). Ver docs/CONTENIDO.md.
    // Los cuenta Sucre en primera persona (voz: 'sucre'): lo hemos traído a la vida y él nos muestra su casa. foto: [x, y] = dónde está la placa en la panorámica (0 a 1); sin foto, se reparte solo.
    hotspots: [
      { id: 'sucre-armas', sala: 'patio', voz: 'sucre', titulo: 'Sala de armas', texto: 'Aquí ves quepis de combate, bayonetas, uniformes y monturas de mi época, como los que usaban mis soldados.' },
      { id: 'sucre-patio', sala: 'patio', voz: 'sucre', titulo: 'Patio andaluz', texto: 'Así eran las casas de las familias principales de Quito en mi tiempo, con su patio en el centro.' },
      { id: 'sucre-compra', sala: 'patio', voz: 'sucre', foto: [0.221, 0.46], titulo: 'La casa que compré',
        texto: 'Esta casa fue del Marqués de Solanda, el padre de Mariana. La compré cuando murió mi suegro y la mejoré con mi propio dinero: embellecí el patio, decoré puertas y ventanas y puse rejas en los balcones.' },
      { id: 'sucre-casa-azul', sala: 'patio', voz: 'sucre', titulo: 'La Casa Azul',
        texto: 'Años después, mi casa pasó a otras manos y, al repintar su fachada, la llamaron Casa Azul. Fue hotel: desde su balcón, Eloy Alfaro saludó a sus partidarios al llegar a Quito en 1895. Desde 1970 es el Museo de Sucre.' },
      { id: 'sucre-placa', sala: 'patio', voz: 'sucre', titulo: 'Placa de la casa', texto: 'Mi casa es de 1714, mucho antes de que yo naciera. Hoy la cuida el Ministerio de Defensa.' },
      { id: 'sucre-carta-bolivar', sala: 'operaciones', voz: 'sucre', titulo: 'Carta de Bolívar',
        texto: 'En 1829 Bolívar me nombró jefe absoluto del Sur. Esto me escribió: «Dirijo a usted estos pliegos, ellos contienen el nombramiento de jefe absoluto del Sur. Todos mis poderes buenos y malos los delego a usted; haga usted la guerra, haga la paz, salve o pierda el Sur; usted es el árbitro de sus destinos y en usted he confiado todas mis esperanzas. A usted le doy el ser de Simón Bolívar».' },
      { id: 'sucre-ideal', sala: 'operaciones', voz: 'sucre', titulo: 'Hacia un ideal de independencia',
        texto: 'Luchamos por la independencia: recuperar los territorios americanos. Nuestras batallas y nuestros héroes, como Bolívar, San Martín, el joven Abdón Calderón y también yo, quedaron en la memoria de todos.' },
      { id: 'sucre-salones', sala: 'reuniones', voz: 'sucre', titulo: 'Los tres salones',
        texto: 'En tiempos de mi esposa Mariana, la Marquesa de Solanda, este salón en forma de L se dividía en tres: el rojo, donde ella se reunía con la sociedad quiteña; el verde, para las reuniones civiles y militares; y el amarillo, para la familia.' },
      { id: 'sucre-marquesado', sala: 'reuniones', voz: 'sucre', foto: [0.321, 0.45], titulo: 'Marquesado de Solanda',
        texto: 'Mi esposa, Mariana Carcelén, era Marquesa de Solanda. Ese título de nobleza se creó el 27 de abril de 1700 y duró hasta 1835.' },
      { id: 'sucre-nobleza', sala: 'reuniones', voz: 'sucre', titulo: 'Títulos de nobleza en Quito',
        texto: 'Aquí en Quito, desde el siglo XVIII, muchas familias compraban títulos de nobleza para ganar prestigio. Costaban entre 22.000 y 30.000 pesos.' },
      { id: 'sucre-retrato-calderon', sala: 'calderon', voz: 'guia', foto: [0.13, 0.4], titulo: 'Ese del cuadro soy yo',
        texto: 'Mira el cuadro de la pared: dice «Abdón Calderón, héroe de Pichincha». Ese soy yo. En la casa de mi general Sucre también me recuerdan.' },
      { id: 'sucre-bareque', sala: 'calderon', voz: 'guia', titulo: 'Paredes de bareque',
        texto: 'Una pared se conservó intacta en la restauración. Muestra la técnica del bareque: una mezcla de chocoto, excremento seco de animal, carrizo y cal.' },
      { id: 'sucre-hogar', sala: 'dormitorio', voz: 'sucre', titulo: 'Objetos del hogar', texto: 'La cocina, los salones y el dormitorio muestran cómo vivíamos Mariana y yo.' },
      { id: 'sucre-carta-mariana', sala: 'dormitorio', voz: 'sucre', foto: [0.463, 0.475], titulo: 'Mi carta sobre Mariana',
        texto: 'En 1828 le escribí a Vicente Aguirre sobre Mariana: «A un tiempo complaciente y desagradable. Mariana es una mujer que me convendría porque su carácter con el mío se avienen, y porque es después de todo quiteña, y yo quiero una quiteña para compañera de mi vida».' },
      { id: 'sucre-carta-descanso', sala: 'dormitorio', voz: 'sucre', foto: [0.567, 0.42], titulo: 'Extraño a Mariana',
        texto: 'En otra carta a Vicente Aguirre le confesé: «A nadie pesa más que a mí, que desespero verla, reunirme a ella y descansar de fatigas y disgustos».' },
      { id: 'sucre-capilla', sala: 'capilla', voz: 'sucre', titulo: 'Capilla de la casa', texto: 'Este era el oratorio de mi familia, con su altar, sus reclinatorios y sus cuadros religiosos.' },
    ],
    preguntas: [
      {
        texto: '¿Qué título recibió Sucre por la victoria de Ayacucho?',
        opciones: ['Libertador', 'Gran Mariscal de Ayacucho', 'Protector del Perú'],
        correcta: 1,
        pista: 'El título lleva el nombre de la batalla donde ganó.',
      },
      {
        texto: '¿Quién fue Mariana Carcelén?',
        opciones: ['Una enfermera del ejército patriota', 'La Marquesa de Solanda, esposa de Sucre', 'Una hermana de Bolívar'],
        correcta: 1,
        pista: 'Era quiteña, de familia noble, y se casó con el Mariscal.',
      },
    ],
    alAcertar: '¡Bien hecho! Insignia del Gran Mariscal para ti. Ahora, subimos al Templo de la Patria.',
  },
  {
    id: 'templo-patria',
    nombre: 'Templo de la Patria',
    lugar: 'Cima de la Libertad, Quito',
    color: '#6E3C8C',
    medalla: 'Insignia del Soldado Desconocido',
    panorama: 'templo-patria.jpg',
    narracion: [
      'Este es el Templo de la Patria, sobre las laderas del Pichincha, a unos 3.200 metros.',
      'Se inauguró el 24 de mayo de 1982, justo donde se decidió la batalla.',
      'Dentro hay cinco salas que cuentan nuestra historia militar.',
      'Una guarda el recuerdo de los soldados que no conocemos por su nombre.',
      'Hoy los soldados somos nosotros. Mira con respeto.',
    ],
    hotspots: [
      { id: 'templo-canones', titulo: 'Cañones y banderas', texto: 'Cuatro cañones negros y las banderas de las provincias reciben al visitante.' },
      { id: 'templo-armas', titulo: 'Sala de Armas', texto: 'Fusiles ingleses y uniformes de unos veinte países.' },
      { id: 'templo-batalla', titulo: 'Sala de la Batalla', texto: 'Una maqueta muestra la ruta de Sucre hasta la Cima de la Libertad.' },
      { id: 'templo-libertadores', titulo: 'Sala de los Libertadores', texto: 'Aquí se recuerda a Bolívar y sus 33 batallas en 22 años.' },
      { id: 'templo-tumba', titulo: 'Tumba del Soldado Desconocido', texto: 'Una llama eterna honra a los soldados caídos que no tienen nombre.' },
    ],
    preguntas: [
      {
        texto: '¿A qué honra la Tumba del Soldado Desconocido?',
        opciones: ['A los héroes y soldados caídos sin nombre conocido', 'A un solo general famoso', 'A los turistas que visitan el templo'],
        correcta: 0,
        pista: 'Su nombre dice que no se sabe quién es: representa a todos.',
      },
      {
        texto: '¿Qué muestra la maqueta de la Sala de la Batalla?',
        opciones: ['La ruta de Sucre hasta la Cima de la Libertad', 'El mapa del Ecuador actual', 'La ciudad de Quito en el año 2000'],
        correcta: 0,
        pista: 'La maqueta está en la sala que lleva el nombre de la batalla.',
      },
    ],
    alAcertar: '¡Firme! Insignia del Soldado Desconocido. Falta poco para la cima: Puerta 4.',
  },
  {
    id: 'cima-libertad',
    nombre: 'Mirador Cima de la Libertad',
    lugar: 'Faldas del Pichincha, Quito',
    color: '#3C8C5A',
    medalla: 'Insignia de la Cima',
    panorama: 'cima-libertad.jpg',
    horizonte: 0.42, // el horizonte de la foto está al 42% desde arriba
    narracion: [
      'Estamos en la Cima de la Libertad, sobre Quito, a unos 3.200 metros.',
      'Aquí, en las faldas del Pichincha, se libró la batalla del 24 de mayo de 1822.',
      'Los patriotas subieron de noche, con lluvia y barro. El camino era muy duro.',
      'Hacia las ocho de la mañana empezó el combate. Duraron unas tres horas.',
      'El batallón Albión detuvo al batallón Aragón, el mejor del ejército realista.',
      'Al mediodía los realistas se retiraron. Al día siguiente, Quito era libre.',
    ],
    hotspots: [
      { id: 'cima-vista', titulo: 'Vista de Quito', texto: 'Desde aquí se ve la ciudad que Sucre quiso liberar.' },
      { id: 'cima-ruta', titulo: 'Ruta de ascenso', texto: 'Los soldados subieron en la noche del 23 al 24 de mayo.' },
      { id: 'cima-bandos', titulo: 'Los dos bandos', texto: 'Unos 2.900 patriotas contra casi 1.900 realistas. Las cifras varían según la fuente.' },
      { id: 'cima-capitulacion', titulo: 'Capitulación', texto: 'El 25 de mayo, Sucre entró a Quito y recibió la rendición española.' },
    ],
    preguntas: [
      {
        texto: '¿Qué batallón detuvo al Aragón en la batalla de Pichincha?',
        opciones: ['El Albión', 'El Yaguachi', 'El Trujillo'],
        correcta: 0,
        pista: 'Eran voluntarios de las islas británicas e Irlanda.',
      },
      {
        texto: '¿Qué fecha fue la Batalla de Pichincha?',
        opciones: ['10 de agosto de 1809', '24 de mayo de 1822', '9 de diciembre de 1824'],
        correcta: 1,
        pista: 'Es feriado nacional en Ecuador, a fines de mayo.',
      },
    ],
    alAcertar: '¡Excelente, soldado! Insignia de la Cima. Una última puerta: el Rucu Pichincha.',
    // Salón mirador: objetos 3D delante de la foto 360°. Los cuadros leen su imagen
    // de public/cuadros/<archivo>; si falta, muestran un marcador.
    escenario: {
      tipo: 'mirador',
      items: [
        { tipo: 'cuadro', id: 'cima-cuadro-1', archivo: 'cuadro-1.jpg', titulo: 'Cuadro 1', az: -58, r: 3.0, y: 1.35,
          texto: 'Aquí irá una imagen histórica. Pon el archivo en public/cuadros/cuadro-1.jpg y cambia este texto en sitios.js.' },
        { tipo: 'cuadro', id: 'cima-cuadro-2', archivo: 'cuadro-2.jpg', titulo: 'Cuadro 2', az: 58, r: 3.0, y: 1.35,
          texto: 'Aquí irá otra imagen histórica. Pon el archivo en public/cuadros/cuadro-2.jpg y cambia este texto en sitios.js.' },
        { tipo: 'cuadro', id: 'cima-cuadro-3', archivo: 'cuadro-3.jpg', titulo: 'Cuadro 3', az: 180, r: 3.0, y: 1.35,
          texto: 'Aquí irá una tercera imagen. Pon el archivo en public/cuadros/cuadro-3.jpg y cambia este texto en sitios.js.' },
        { tipo: 'avatar', id: 'cima-avatar-guia', estilo: 'calderon', voz: 'guia', nombre: 'Abdón Calderón', az: 38, r: 2.5,
          titulo: 'Teniente Abdón Calderón',
          texto: 'Soy tu guía. Toca los puntos amarillos para saber más de este lugar.' },
        { tipo: 'avatar', id: 'cima-avatar-sucre', estilo: 'sucre', nombre: 'Sucre (avatar provisional)', az: -38, r: 2.5,
          titulo: 'Antonio José de Sucre',
          texto: 'Nació en Cumaná, Venezuela, en 1795. Dirigió la batalla de Pichincha y después Ayacucho.' },
      ],
    },
  },
  {
    id: 'rucu-pichincha',
    nombre: 'Rucu Pichincha',
    lugar: 'Volcán Pichincha, Quito',
    color: '#8C3C4A',
    medalla: 'Insignia del Héroe Calderón',
    panorama: 'rucu-pichincha.jpg',
    narracion: [
      'Este es el Rucu Pichincha, una de las dos cumbres del volcán que cuida Quito.',
      'Rucu significa viejo en kichwa. Mide 4.698 metros y es un volcán extinto.',
      'Su vecino, el Guagua Pichincha, significa niño y es más alto: 4.784 metros.',
      'Desde estas faldas Quito vio nacer su libertad.',
      'Aquí recordamos a Abdón Calderón, joven teniente de Cuenca, de 17 años.',
      'Herido cuatro veces, no quiso dejar el combate. Su muerte se cuenta de dos formas.',
      'Con esto completaste la ruta. Regresa a la sala y recibe tu pasaporte completo.',
    ],
    hotspots: [
      { id: 'rucu-kichwa', titulo: 'Nombre kichwa', texto: 'Rucu: viejo. Guagua: niño. Dos cumbres, un mismo volcán.' },
      { id: 'rucu-cruzloma', titulo: 'Teleférico y Cruz Loma', texto: 'Desde Cruz Loma, a 4.050 metros, parte el camino a la cumbre del Rucu.' },
      { id: 'rucu-calderon', titulo: 'Abdón Calderón', texto: 'Nació en Cuenca en 1804. Tenía 17 años en Pichincha.' },
      { id: 'rucu-versiones', titulo: 'Las dos versiones de Calderón', texto: 'Versión clásica: murió en el campo el 24 de mayo. Versión documentada: murió en Quito el 7 de junio de 1822, por sus heridas.' },
    ],
    preguntas: [
      {
        texto: '¿Qué significa rucu en kichwa?',
        opciones: ['Viejo', 'Niño', 'Fuego'],
        correcta: 0,
        pista: 'Su vecino, el Guagua, significa lo contrario: niño.',
      },
      {
        texto: '¿Qué hizo el teniente Abdón Calderón en Pichincha?',
        opciones: ['Huyó del combate', 'Siguió combatiendo pese a cuatro heridas', 'Dirigió a todo el ejército'],
        correcta: 1,
        pista: 'Sucre lo destacó en su parte de guerra por su valor.',
      },
    ],
    alAcertar: '¡Lo lograste! Insignia del Héroe Calderón. Vuelve a la sala: tu ruta está completa.',
  },
]

// Galería de la Sala de la Libertad: cuadros colgados en la pared de atrás (frente a las puertas).
// Imagen en public/cuadros/<archivo> (si falta, sale un marcador). Al tocarlos, el relator lee el texto.
// Los textos repiten datos que ya están en el guion de las puertas; no agregan cifras nuevas.
// az: grados alrededor de la sala (0 = puerta 3, 180 = atrás). Deja libre de -80 a 80 (las puertas).
export const MUSEO_CUADROS = [
  { id: 'museo-primer-grito', archivo: 'museo-primer-grito.jpg', az: 106, titulo: 'El Primer Grito', subtitulo: '10 de agosto de 1809',
    texto: 'Quito formó su propia junta de gobierno. Fue el primer grito de independencia, trece años antes de Pichincha.' },
  { id: 'museo-bolivar', archivo: 'museo-bolivar.jpg', az: 124.5, titulo: 'Simón Bolívar', subtitulo: 'El Libertador',
    texto: 'En 1829 le escribió a Sucre: «haga usted la guerra, haga la paz, salve o pierda el Sur». Así confiaba en él.' },
  // Las dos cartas las lee Sucre con la misma grabación de su casa (campo audio)
  { id: 'museo-carta-bolivar', archivo: 'museo-carta-bolivar.jpg', az: 143, titulo: 'Carta de Bolívar a Sucre', subtitulo: '1829',
    voz: 'sucre', audio: 'sucre-carta-bolivar.mp3',
    texto: 'En 1829 Bolívar me nombró jefe absoluto del Sur. Esto me escribió: «Dirijo a usted estos pliegos, ellos contienen el nombramiento de jefe absoluto del Sur. Todos mis poderes buenos y malos los delego a usted; haga usted la guerra, haga la paz, salve o pierda el Sur; usted es el árbitro de sus destinos y en usted he confiado todas mis esperanzas. A usted le doy el ser de Simón Bolívar».' },
  { id: 'museo-sucre', archivo: 'museo-sucre.jpg', az: 161.5, titulo: 'Antonio José de Sucre', subtitulo: 'Cumaná, Venezuela, 1795',
    texto: 'Dirigió la batalla de Pichincha y después Ayacucho, el 9 de diciembre de 1824. Por eso lo llamamos Gran Mariscal de Ayacucho. Este perfil copia un retrato de 1829, de José Sáez.' },
  { id: 'museo-carta-sucre', archivo: 'museo-carta-sucre.jpg', az: 180, titulo: 'Carta de Sucre a Vicente Aguirre', subtitulo: '1828',
    voz: 'sucre', audio: 'sucre-carta-mariana.mp3',
    texto: 'En 1828 le escribí a Vicente Aguirre sobre Mariana: «A un tiempo complaciente y desagradable. Mariana es una mujer que me convendría porque su carácter con el mío se avienen, y porque es después de todo quiteña, y yo quiero una quiteña para compañera de mi vida».' },
  { id: 'museo-carcelen', archivo: 'museo-carcelen.jpg', az: 198.5, titulo: 'Mariana Carcelén', subtitulo: 'Marquesa de Solanda',
    texto: 'Quiteña, de familia noble. Se casó con Sucre en 1828. Su casa hoy es la Casa Museo de Sucre.' },
  { id: 'museo-pichincha', archivo: 'museo-pichincha.jpg', az: 217, titulo: 'Batalla de Pichincha', subtitulo: '24 de mayo de 1822',
    texto: 'Los patriotas subieron de noche, con lluvia y barro. Al mediodía los realistas se retiraron; al día siguiente Quito era libre.' },
  { id: 'museo-albion', archivo: 'museo-albion.jpg', az: 235.5, titulo: 'Batallón Albión', subtitulo: 'Voluntarios británicos e irlandeses',
    texto: 'Detuvieron al batallón Aragón, el mejor del ejército realista. La libertad la ganó un ejército de muchos pueblos.' },
  { id: 'museo-calderon', archivo: 'museo-calderon.jpg', az: 254, titulo: 'Abdón Calderón', subtitulo: 'Cuenca, 1804',
    texto: 'Joven teniente de 17 años. Herido cuatro veces, no quiso dejar el combate. Su muerte se cuenta de dos formas.' },
]

// Sucre sentado junto a su retrato en la galería. Al tocarlo, habla.
// Mariana Carcelén, de pie junto a su retrato en la galería: al acercarte te saluda con esto (texto del guion en
// Claude Docs). Voz 'mariana'; audio grabado en public/audio/mariana-saludo.mp3.
export const MARIANA_MUSEO = {
  id: 'museo-mariana-saluda',
  voz: 'mariana',
  audio: 'mariana-saludo.mp3',
  soloTexto: true, // dice solo el texto, sin leer antes el título
  titulo: 'Mariana Carcelén',
  texto:
    '¡Hola! ¿Qué tal? Soy Mariana Carcelén, la marquesa de Solanda, y este es mi retrato. Nací en Quito, entre volcanes y campanas. Antonio José de Sucre escribió que quería una quiteña por compañera de su vida, y esa quiteña fui yo. Si visitas su casa, que antes fue de mi padre, detente junto a la pileta del patio: ahí todavía florece nuestra historia.',
}

// Manuela Sáenz, en su nicho de las Galerías de la Memoria, junto a Bolívar: al acercarte te saluda (texto del guion
// en Claude Docs). Voz 'manuela' (Piper es_AR-daniela-high); audio en public/audio/manuela-saludo.mp3.
export const MANUELA_MUSEO = {
  id: 'museo-manuela-saluda',
  voz: 'manuela',
  audio: 'manuela-saludo.mp3',
  soloTexto: true,
  titulo: 'Manuela Sáenz',
  texto:
    '¡Buenas! Soy Manuela Sáenz, quiteña como Mariana. Conocí a Simón Bolívar aquí en Quito, en 1822, poco después de la batalla de Pichincha, y desde entonces luché por la independencia. En 1828, en Bogotá, unos conspiradores entraron de noche a matarlo; yo los enfrenté y él pudo escapar por una ventana. Por eso me llamaron la Libertadora del Libertador.',
}

export const SUCRE_MUSEO = {
  id: 'museo-sucre-saluda',
  voz: 'sucre',
  titulo: 'Antonio José de Sucre',
  texto: 'Soy Antonio José de Sucre. Te espero en mi casa, detrás de la Puerta 2.',
}

// Cráneo de Sucre (representación en 3D), en la vitrina de la derecha. Fuente de las heridas: reconocimiento del
// cirujano Alejandro Floot, 6 de junio de 1830 (ver docs/CONTENIDO.md).
export const CRANEO_SUCRE = {
  id: 'museo-craneo-sucre',
  titulo: 'El cráneo de Sucre',
  subtitulo: 'Representación · Berruecos, 4 de junio de 1830',
  texto:
    'Esta es una representación del cráneo del mariscal Sucre. El 4 de junio de 1830 le dispararon en una emboscada, en la montaña de Berruecos, en la actual Colombia. El cráneo muestra un balazo, pero de eso no murió. El médico que revisó su cuerpo contó tres heridas: dos superficiales en la cabeza y una sobre el corazón, que le causó la muerte. Sus restos aparecieron en Quito en 1900, y hoy descansan en la Catedral.',
}

// Maqueta del Hemiciclo de la Rotonda, en el vestíbulo (MaquetaRotonda.jsx). Texto del guion en Claude Docs.
export const MAQUETA_ROTONDA = {
  id: 'museo-maqueta-rotonda',
  titulo: 'La Rotonda de Guayaquil',
  subtitulo: 'Maqueta · Bolívar y San Martín, julio de 1822',
  texto:
    'Esta maqueta muestra el Hemiciclo de la Rotonda, en el malecón de Guayaquil. Recuerda el encuentro de Simón Bolívar y José de San Martín, el 26 y 27 de julio de 1822, dos meses después de la batalla de Pichincha. Los dos libertadores hablaron a solas, y por eso todavía se discute qué se dijeron. Poco después, San Martín dejó el Perú, y Bolívar siguió la campaña.',
}

// Réplica de la espada de Bolívar: flota en su vitrina en el centro de la galería y se puede tomar con la mano
// (EspadaBolivar.jsx). El relator la cuenta la primera vez que la tomas. Texto del guion en Claude Docs.
export const ESPADA_BOLIVAR = {
  id: 'museo-espada-bolivar',
  titulo: 'La espada de Bolívar',
  subtitulo: 'Réplica · robada en 1974, devuelta en 1991',
  texto:
    'Esta es una réplica de una de las espadas de Simón Bolívar. El 17 de enero de 1974, la guerrilla colombiana M-19 la robó de la Quinta de Bolívar, en Bogotá, y dejó un mensaje: «Bolívar, tu espada vuelve a la lucha». La tuvo escondida diecisiete años. El 31 de enero de 1991, después de firmar la paz, el M-19 la devolvió. Hoy la original se guarda en Bogotá y casi nadie puede verla de cerca. Aquí la puedes tomar en tus manos.',
}

// Paseo bonus: se abre con el pasaporte completo (puerta dorada de la sala). No tiene preguntas ni insignia.
// Fotos de Wilmer (5-dic-2026). Los datos están por verificar: ver docs/CONTENIDO.md.
export const BONUS = {
  id: 'centro-historico',
  bonus: true,
  nombre: 'Paseo por el Centro Histórico',
  lugar: 'Quito, Patrimonio Cultural de la Humanidad',
  color: '#9a7b2f',
  panorama: 'centro-historico/plaza-grande.jpg',
  recorrido: {
    inicio: 'plaza-grande',
    volver: 'Volver a la Plaza Grande',
    salas: [
      { id: 'plaza-grande', nombre: 'Plaza Grande', foto: 'centro-historico/plaza-grande.jpg', cilindrica: true },
      { id: 'la-ronda', nombre: 'La Ronda', foto: 'centro-historico/la-ronda.jpg', cilindrica: true },
      { id: 'santo-domingo', nombre: 'Plaza de Santo Domingo', foto: 'centro-historico/santo-domingo.jpg', cilindrica: true },
      { id: 'sagrario', nombre: 'Iglesia de El Sagrario', foto: 'centro-historico/sagrario.jpg', cilindrica: true },
    ],
  },
  narracion: [
    'Ganaste tu pasaporte. Ahora te llevo a pasear por el Centro Histórico de Quito.',
    'Estamos en la Plaza Grande. Al frente está el Palacio de Carondelet, sede del Gobierno.',
    'En 1978 la UNESCO declaró a Quito Patrimonio Cultural de la Humanidad.',
    'Date la vuelta: detrás de ti hay más lugares para visitar.',
  ],
  hotspots: [
    { id: 'bonus-carondelet', sala: 'plaza-grande', titulo: 'Palacio de Carondelet',
      texto: 'Es la sede del Gobierno del Ecuador. Lleva el nombre del barón de Carondelet, presidente de la Real Audiencia de Quito.' },
    { id: 'bonus-monumento', sala: 'plaza-grande', titulo: 'Monumento a la Independencia',
      texto: 'En el centro de la Plaza Grande se honra a los héroes del 10 de agosto de 1809, el Primer Grito.' },
    { id: 'bonus-ronda', sala: 'la-ronda', titulo: 'La Ronda', texto: 'Una de las calles más antiguas de Quito, con casas de balcones, talleres y música.' },
    { id: 'bonus-morales', sala: 'la-ronda', titulo: 'Calle Juan de Dios Morales',
      texto: 'Es el nombre oficial de La Ronda. Juan de Dios Morales fue uno de los patriotas del 10 de agosto de 1809.' },
    { id: 'bonus-estatua-sucre', sala: 'santo-domingo', titulo: 'Sucre señala el Pichincha',
      texto: 'La estatua del centro de la plaza es del Mariscal Sucre. Su brazo apunta hacia el Pichincha, donde ganó la batalla.' },
    { id: 'bonus-santo-domingo', sala: 'santo-domingo', titulo: 'Iglesia de Santo Domingo', texto: 'Iglesia y convento de los dominicos, de la época colonial.' },
    { id: 'bonus-mampara', sala: 'sagrario', titulo: 'La mampara dorada',
      texto: 'Esta gran puerta tallada y cubierta de pan de oro se atribuye a Bernardo de Legarda, artista quiteño del siglo XVIII.' },
    { id: 'bonus-sagrario', sala: 'sagrario', titulo: 'Iglesia de El Sagrario',
      texto: 'Está junto a la Catedral, en la Plaza Grande. Es una joya del arte barroco de la Escuela Quiteña.' },
  ],
  preguntas: [],
}

export const getSitio = (id) => SITIOS.find((s) => s.id === id) ?? (id === BONUS.id ? BONUS : undefined)

// Puntos informativos de la sala que se está viendo (en un recorrido) o todos los del sitio.
export function hotspotsDeSala(sitio, salaId) {
  if (!sitio.recorrido) return sitio.hotspots
  const id = salaId ?? sitio.recorrido.inicio
  return sitio.hotspots.filter((h) => (h.sala ?? sitio.recorrido.inicio) === id)
}

// Altura del horizonte en las panorámicas del celular (fracción desde arriba). Un poco bajo la mitad:
// así la foto sube y no parece que se mira desde 2 m de alto.
export const HORIZONTE_CILINDRICA = 0.55

// Posición de un punto informativo. Si tiene `foto` (y la sala es una panorámica cilíndrica), va encima de la placa;
// si no, los demás se reparten alrededor del visitante (de -80° a +80°).
export function posicionHotspot(lista, i, sala) {
  const h = lista[i]
  if (h.foto && sala?.cilindrica) {
    const [x, y] = h.foto
    const altoRel = 2 * Math.PI * (sala.proporcion ?? 0.31) // alto de la foto / radio del cilindro
    const f = sala.horizonte ?? HORIZONTE_CILINDRICA
    return { az: (x - 0.5) * 360, el: THREE_DEG * Math.atan((f - y) * altoRel) }
  }
  const libres = lista.filter((x) => !(x.foto && sala?.cilindrica))
  const n = libres.length
  const j = libres.indexOf(h)
  const az = n === 1 ? 0 : -80 + (160 * j) / (n - 1)
  const el = j % 2 === 0 ? 4 : 12
  return { az, el }
}
const THREE_DEG = 180 / Math.PI
