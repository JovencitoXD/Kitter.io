import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import { avatarChoices, avatarColorFor } from "./public/avatars.js";
import { cleanWord, normalizeWord, validateWord } from "./public/word-rules.js";
import { createWordBank, selectWord } from "./public/word-bank.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const rooms = new Map();
const words = [
  "gato", "perro", "tortuga", "jirafa", "elefante", "pingüino", "mariposa", "delfín",
  "canguro", "pulpo", "manzana", "plátano", "pizza", "helado", "chocolate", "sandía",
  "zanahoria", "tortilla", "limón", "palomitas", "bicicleta", "avión", "cohete", "tren",
  "barco", "patinete", "submarino", "helicóptero", "autobús", "tractor", "casa", "castillo",
  "iglesia", "faro", "puente", "hospital", "escuela", "tienda", "estadio", "rascacielos",
  "sombrero", "guitarra", "reloj", "paraguas", "mochila", "teléfono", "cámara", "gafas",
  "cepillo", "lámpara", "montaña", "volcán", "isla", "playa", "bosque", "desierto",
  "cascada", "cueva", "arcoíris", "nube", "astronauta", "pirata", "payaso", "mago",
  "bombero", "detective", "robot", "vampiro", "fantasma", "superhéroe", "fútbol", "baloncesto",
  "tenis", "surf", "esquí", "patinaje", "ajedrez", "baile", "carrera", "escalada",
  "corona", "espada", "tesoro", "cofre", "cohete espacial", "casa del árbol", "montaña rusa", "gafas de sol",
  "caja sorpresa", "máquina del tiempo", "taza", "silla", "sofá", "cama", "mesa", "ventana",
  "puerta", "escalera", "refrigerador", "lavadora", "gallina", "caballo", "vaca", "oveja",
  "cerdo", "ratón", "ardilla", "murciélago", "serpiente", "rana", "estrella", "luna",
  "sol", "planeta", "cometa", "telescopio", "satélite", "nave espacial", "alienígena", "meteorito",
  "cuchara", "tenedor", "cuchillo", "plato", "sartén", "olla", "horno", "nevera",
  "botella", "jarrón", "calcetín", "zapato", "bota", "camiseta", "pantalón", "vestido",
  "falda", "guante", "bufanda", "corbata", "anillo", "collar", "pendiente", "pulsera",
  "correa", "maleta", "cartera", "monedero", "llave", "candado", "martillo", "destornillador",
  "llave inglesa", "tijeras", "serrucho", "escalera de mano", "cubo", "escoba", "rastrillo", "pala",
  "pincel", "lápiz", "goma", "cuaderno", "libro", "periódico", "carta", "regla",
  "pegamento", "naranja", "pera", "fresa", "cereza", "uva", "piña", "melocotón",
  "aguacate", "coco", "kiwi", "pan", "queso", "huevo", "hamburguesa", "perrito caliente",
  "donut", "galleta", "pastel", "sopa", "ensalada", "arroz", "pasta", "bocadillo",
  "café", "leche", "zumo", "limonada", "paleta", "caramelo", "cereales", "león",
  "tigre", "cebra", "mono", "gorila", "oso", "zorro", "lobo", "ciervo",
  "erizo", "koala", "camello", "cocodrilo", "lagarto", "dinosaurio", "tiburón", "ballena",
  "foca", "pingüino emperador", "loro", "águila", "búho", "pato", "cisne", "pavo",
  "pavo real", "abeja", "hormiga", "araña", "caracol", "flor", "árbol", "palmera",
  "cactus", "seta", "hoja", "bellota", "piña de pino", "trébol", "bambú", "río",
  "lago", "océano", "glaciar", "cima", "acantilado", "volcán en erupción", "charco", "fuente",
  "pozo", "nieve", "lluvia", "trueno", "rayo", "viento", "tornado", "huracán",
  "granizo", "ola", "tren de vapor", "tranvía", "camión", "furgoneta", "taxi", "moto",
  "coche de carreras", "ambulancia", "grúa", "caravana", "semáforo", "rotonda", "carretera", "túnel",
  "estación", "aeropuerto", "puerto", "garaje", "gasolinera", "parada de autobús", "panadero", "cocinero",
  "médico", "dentista", "veterinario", "profesor", "científico", "pintor", "fotógrafo", "músico",
  "cantante", "bailarina", "arquitecto", "jardinero", "cartero", "astrónomo", "mecánico", "peluquero",
  "policía", "corazón", "cerebro", "ojo", "nariz", "oreja", "mano", "pie",
  "diente", "bigote", "pelo", "fantasma con sábana", "monstruo", "dragón", "sirena", "hada",
  "duende", "bruja", "ogro", "esqueleto", "zombi", "cetro", "varita mágica", "alfombra voladora",
  "poción", "caldero", "trono", "armadura", "escudo", "casco", "antorcha", "tambor",
  "piano", "violín", "flauta", "trompeta", "acordeón", "maracas", "micrófono", "altavoz",
  "disco", "balón", "pelota de playa", "raqueta", "red", "patines", "monopatín", "casco de bicicleta",
  "trofeo", "medalla", "silbato", "tienda de campaña", "saco de dormir", "brújula", "mapa", "binoculares",
  "linterna", "cantimplora", "cuerda", "ancla", "remo", "reina", "rey", "princesa",
  "caballero", "robot gigante", "marciano", "payaso triste", "genio", "detective privado", "capitán", "caja fuerte",
  "reloj de arena", "globo terráqueo", "máquina expendedora", "paracaídas", "tiovivo", "montaña nevada", "casa encantada", "nido",
  "colmena", "faro encendido", "pirámide", "igloo", "molino", "carpa de circo", "tobogán", "columpio",
  "cama elástica", "barca", "molinillo de viento", "muñeco de nieve", "piñata", "tarta de cumpleaños", "bola de nieve", "máquina de escribir",
  "sello", "campana", "puerta giratoria", "ascensor", "papelera", "contenedor", "cajero automático", "banco",
  "taquilla", "pista de aterrizaje", "carrito de bebé", "silla de ruedas", "grúa de construcción", "excavadora", "cosechadora", "tractor rojo",
  "barredora", "monopatín eléctrico", "globo aerostático", "teleférico", "trineo", "canoa", "tabla de surf", "velero",
  "gaviota", "flamenco", "camaleón", "ornitorrinco", "medusa", "estrella de mar", "cangrejo", "langosta",
  "caballito de mar", "luciérnaga", "sandalia", "zapatilla", "sombrilla", "chaqueta", "impermeable", "delantal",
  "pijama", "corona de flores", "máscara", "disfraz", "batería", "guitarra eléctrica", "saxofón", "arpa",
  "violonchelo", "xilófono", "partitura", "metrónomo", "cascabel", "pandereta", "quesadilla", "churro",
  "croqueta", "taco", "paella", "sushi", "tostada", "tarta de manzana", "batido", "flan",
  "bufanda larga", "par de botas", "caja de herramientas", "radio antigua", "videoconsola", "teclado", "ratón de ordenador", "auriculares",
  "impresora", "cachivache", "zascandil", "mequetrefe", "gaznápiro", "tarambana", "botarate", "fantoche",
  "mamarracho", "chiquilicuatre", "chisgarabís", "papanatas", "alfeñique", "zangolotino", "tragaldabas", "paparrucha",
  "cuchufleta", "birlibirloque", "zurriburri", "badulaque", "mangurrián", "chirimbolo", "chanchullo", "gurruño",
  "chirimía", "zarandaja", "pachorra", "jolgorio", "algarabía", "barullo", "trifulca", "berrinche",
  "sarao", "cachiporra", "cascarrabias", "zangolotear", "zampabollos", "soplagaitas", "pelagatos", "perendengue",
  "trasto", "cacharro", "chisme", "trebejo", "cachivaches", "andarivel", "zarapito", "gazapo",
  "gazmoñería", "pataleta", "zambomba", "fandango", "chotis", "zarzuela", "cencerro", "cucurucho",
  "somormujo", "chotacabras", "alcaraván", "orondo", "patidifuso", "despistado", "ceporro", "lelo",
  "memo", "palurdo", "cateto", "tontaina", "majareta", "chiflado", "atolondrado", "zopenco",
  "zoquete", "zote", "pasmado", "boquiabierto", "cabezota", "cabezón", "pompón", "borborigmo",
  "zurrón", "aljibe", "alcachofa", "berberecho", "escabeche", "gazpacho", "pestiño", "buñuelo",
  "chirimoya", "albaricoque", "membrillo", "granadilla", "guanábana", "níspero", "madroño", "endrina",
  "arándano", "grosella", "petaca", "morralla", "menudillo", "mendrugo", "morcilla", "gachas",
  "puchero", "cazuela", "perol", "birria", "pizpireta", "revoltoso", "enredador", "zaramullo",
  "zarandillo", "esperpento", "zanguango", "zaragata", "molinillo", "matraca", "carraca", "cachivache volador",
  "zascandil bailarín", "mequetrefe espacial", "gaznápiro dormido", "tarambana veloz", "botarate musical", "fantoche elegante", "pato con sombrero", "gato en pijama",
  "tortilla voladora", "croqueta gigante", "cactus bailarín", "abuela astronauta", "perro detective", "vaca guitarrista", "jirafa en patinete", "pulpo panadero",
  "calcetín perdido", "silla nerviosa", "pijama invisible", "brócoli samurái", "tostadora cantante", "fantasma perezoso", "paloma detective", "caracol motero",
  "patata con bigote", "cabra influencer", "robot friolero", "rana con corona", "pavo presumido", "murciélago dormilón", "pingüino torero", "sofá volador",
  "paraguas enfadado", "reloj despistado", "cuchara elegante", "plátano detective", "monstruo tímido", "dragón vegetariano", "pirata miope", "mago sin varita",
  "guitarra llorona", "aspiradora fugitiva", "lavadora espacial", "lavavajillas rebelde", "microondas filosófico", "semáforo confuso", "montaña de churros", "castillo de almohadas",
  "isla de calcetines", "nube con gafas", "volcán de chocolate", "tren de babosas", "cama elástica lunar", "coche de sandías", "tienda de dinosaurios", "barco de papel",
  "cocodrilo peluquero", "erizo patinador", "koala dormilón", "gorila bailarín", "búho despistado", "tiburón dentista", "medusa con botas", "cangrejo pianista",
  "ardilla astronauta", "loro cotilla", "esqueleto bailarín", "zombi vegetariano", "sirena en prácticas", "hada con resaca", "duende mecánico", "ogro pastelero",
  "vampiro alérgico", "marciano perdido", "alienígena panadero", "fantasma con paraguas", "señor del musgo", "caja de chistes", "bigote postizo", "calcetín mágico",
  "cepillo fugitivo", "sombrero mordedor", "lámpara gruñona", "sopa de tornillos", "nido de calcetines", "cajón de misterios", "escoba supersónica", "armario secreto",
  "cortina dramática", "cortacésped cantante", "cabra en monopatín", "palmera con peluca", "luna de queso", "planeta de gelatina", "galleta con ruedas", "sandía astronauta",
  "internet", "web", "página web", "sitio web", "navegador", "buscador", "motor de búsqueda", "pestaña",
  "enlace", "hipervínculo", "dominio", "servidor", "hosting", "alojamiento web", "centro de datos", "base de datos",
  "red social", "dirección IP", "wifi", "router", "módem", "fibra óptica", "cable ethernet", "antena",
  "señal", "cortafuegos", "firewall", "DNS", "HTTP", "HTTPS", "HTML", "CSS",
  "JavaScript", "Python", "SQL", "API", "URL", "VPN", "USB", "SSD",
  "RAM", "CPU", "GPU", "NFC", "GPS", "PDF", "GIF", "QR",
  "código QR", "código fuente", "programación", "programador", "programadora", "desarrollador", "desarrolladora", "algoritmo",
  "aplicación", "app", "software", "hardware", "sistema operativo", "Windows", "Linux", "Android",
  "iOS", "macOS", "escritorio", "portátil", "ordenador", "computadora", "tableta", "móvil",
  "smartphone", "teléfono inteligente", "pantalla", "pantalla táctil", "monitor", "monitor curvo", "monitor ultrapanorámico", "teclado mecánico",
  "ratón gaming", "alfombrilla", "trackpad", "touchpad", "webcam", "cámara web", "escáner", "proyector",
  "memoria USB", "pendrive", "disco duro", "disco externo", "tarjeta gráfica", "procesador", "placa base", "memoria RAM",
  "fuente de alimentación", "ventilador", "refrigeración líquida", "circuito", "chip", "microchip", "placa electrónica", "cable",
  "adaptador", "cargador", "conector", "puerto USB", "pantalla OLED", "pantalla LCD", "pixel", "resolución",
  "frecuencia", "latencia", "ancho de banda", "descarga", "subida", "archivo", "carpeta", "documento",
  "hoja de cálculo", "presentación", "captura de pantalla", "copia de seguridad", "backup", "papelera de reciclaje", "actualización", "instalación",
  "desinstalación", "configuración", "ajustes", "interfaz", "menú", "icono", "acceso directo", "barra de tareas",
  "escritorio virtual", "ventana emergente", "notificación", "contraseña", "usuario", "cuenta", "perfil", "nombre de usuario",
  "correo electrónico", "email", "bandeja de entrada", "mensaje", "mensaje privado", "chat", "videollamada", "llamada",
  "grupo", "canal", "comunidad", "foro", "blog", "podcast", "boletín", "newsletter",
  "publicación", "comentario", "respuesta", "reacción", "me gusta", "like", "seguidor", "suscriptor",
  "suscripción", "influencer", "creador de contenido", "streamer", "youtuber", "tiktoker", "moderador", "administrador",
  "avatar", "foto de perfil", "foto de portada", "banner", "biografía", "historia", "story", "reel",
  "short", "directo", "streaming", "retransmisión", "transmisión en vivo", "clip", "vídeo", "miniatura",
  "subtítulo", "transcripción", "etiqueta", "hashtag", "mención", "etiqueta geográfica", "filtro", "efecto",
  "sticker", "pegatina digital", "emoji", "emoticono", "gif animado", "meme", "meme viral", "viral",
  "tendencia", "feed", "timeline", "algoritmo de recomendación", "publicidad", "anuncio", "patrocinio", "colaboración",
  "estadísticas", "analítica", "visita", "visualización", "impresión", "alcance", "engagement", "contenido",
  "contenido digital", "fotografía digital", "edición de vídeo", "editor de vídeo", "editor de fotos", "montaje", "transición", "fondo de pantalla",
  "fondo virtual", "pantalla verde", "croma", "marca de agua", "bucle", "lista de reproducción", "reproductor", "reproducción automática",
  "volumen", "calidad de imagen", "calidad de sonido", "stream", "buffer", "búfer", "retraso", "retraso de carga",
  "caché", "cookie", "cookies", "captcha", "captcha de imágenes", "inicio de sesión", "registro", "cerrar sesión",
  "verificación", "autenticación", "huella digital", "reconocimiento facial", "privacidad", "anonimato", "cifrado", "encriptación",
  "certificado digital", "firma digital", "token", "llave de seguridad", "gestor de contraseñas", "antivirus", "virus informático", "malware",
  "ransomware", "spyware", "phishing", "estafa online", "fraude digital", "suplantación", "robo de identidad", "ciberataque",
  "hacker", "pirata informático", "criptografía", "spam", "correo basura", "bot", "chatbot", "robot virtual",
  "inteligencia artificial", "asistente virtual", "modelo de lenguaje", "red neuronal", "aprendizaje automático", "aprendizaje profundo", "prompt", "generador de imágenes",
  "generador de texto", "imagen artificial", "voz sintética", "deepfake", "realidad virtual", "realidad aumentada", "metaverso", "mundo virtual",
  "avatar digital", "impresión digital", "reconocimiento de voz", "traducción automática", "robot conversacional", "automatización", "domótica", "casa inteligente",
  "altavoz inteligente", "reloj inteligente", "pulsera inteligente", "sensor", "impresora inalámbrica", "bluetooth", "conexión inalámbrica", "punto de acceso",
  "repetidor wifi", "router inalámbrico", "cable de red", "fibra", "servidor dedicado", "servidor privado", "servidor de juego", "servidor web",
  "servidor local", "hosting compartido", "alojamiento", "centro de control", "panel de control", "panel de administración", "consola de comandos", "terminal",
  "línea de comandos", "repositorio", "GitHub", "Git", "control de versiones", "rama", "commit", "pull request",
  "código abierto", "licencia", "base de código", "depuración", "error", "fallo", "bug", "glitch",
  "parche", "plugin", "extensión", "complemento", "paquete", "biblioteca", "framework", "plantilla",
  "componente", "módulo", "función", "variable", "bucle de código", "cadena de texto", "número", "dato",
  "datos", "metadatos", "formulario", "botón", "casilla", "menú desplegable", "barra de búsqueda", "buscador web",
  "motor gráfico", "motor de juego", "renderizado", "render", "renderización", "compilador", "intérprete", "lenguaje de programación",
  "programa", "programa informático", "aplicación móvil", "aplicación web", "página de inicio", "página principal", "panel lateral", "ventana de incógnito",
  "marcador", "favorito", "historial", "historial de búsqueda", "descargas", "barra de direcciones", "barra de navegación", "mapa web",
  "mapa del sitio", "diseño web", "diseñador web", "experiencia de usuario", "interfaz de usuario", "accesibilidad", "modo oscuro", "modo claro",
  "tema", "fuente tipográfica", "tipografía", "cursor", "puntero", "carga", "barra de progreso", "pantalla de carga",
  "pantalla azul", "pantalla completa", "modo ventana", "modo seguro", "modo avión", "modo ahorro", "modo rendimiento", "reinicio",
  "apagado", "arranque", "encendido", "suspensión", "hibernación", "formateo", "partición", "unidad de almacenamiento",
  "unidad externa", "lector de tarjetas", "tarjeta de memoria", "microSD", "tarjeta SIM", "eSIM", "banda ancha", "red móvil",
  "cobertura", "roaming", "operador", "proveedor", "proveedor de internet", "conexión", "desconexión", "cable submarino",
  "nodo", "protocolo", "paquete de datos", "paquete de red", "dirección MAC", "puerta de enlace", "dirección web", "código de barras",
  "servidor proxy", "proxy", "código hexadecimal", "lenguaje binario", "código binario", "almacenamiento", "sincronización", "sincronizar",
  "copia local", "versión", "versión beta", "versión alfa", "versión estable", "actualización automática", "parche de seguridad", "código malicioso",
  "enlace sospechoso", "enlace roto", "página caída", "caída del servidor", "mantenimiento", "migración", "despliegue", "deploy",
  "alojamiento gratuito", "dominio personalizado", "certificado SSL", "sitio seguro", "candado digital", "red privada", "red pública", "red local",
  "red informática", "ciberseguridad", "seguridad informática", "seguridad digital", "protección de datos", "bloqueo", "bloqueo de cuenta", "lista negra",
  "lista blanca", "moderación", "denuncia", "reporte", "restricción", "baneo", "ban", "verificación de edad",
  "control parental", "filtro de contenido", "contenido bloqueado", "marca personal", "perfil público", "perfil privado", "cuenta verificada", "insignia",
  "insignia azul", "insignia dorada", "suscriptor premium", "cuenta premium", "cuenta gratuita", "plan familiar", "pago online", "monedero digital",
  "billetera virtual", "cartera digital", "pasarela de pago", "código promocional", "cupón", "descuento", "tienda online", "comercio electrónico",
  "carrito", "carrito de compra", "lista de deseos", "pedido", "envío", "seguimiento", "reseña", "valoración",
  "devolución", "reembolso", "factura", "recibo", "producto digital", "microtransacción", "moneda virtual", "puntos de recompensa",
  "tarjeta regalo", "suscripción mensual", "suscripción anual", "cancelación", "renovación automática", "marketplace", "mercado digital", "anuncio clasificado",
  "subasta online", "chat de soporte", "soporte técnico", "centro de ayuda", "preguntas frecuentes", "tutorial", "manual", "guía",
  "curso online", "clase virtual", "videoconferencia", "aula virtual", "pizarra digital", "documento compartido", "trabajo colaborativo", "reunión online",
  "calendario digital", "agenda", "nota digital", "bloc de notas", "gestor de tareas", "lista de tareas", "recordatorio", "alarma",
  "temporizador", "reloj digital", "cronómetro", "mapa digital", "geolocalización", "ubicación", "navegación GPS", "ruta",
  "brújula digital", "código postal", "buscador de imágenes", "buscador de vídeos", "buscador de noticias", "noticia viral", "titular", "webcam en directo",
  "cámara de seguridad", "videovigilancia", "sensor de movimiento", "cámara IP", "timbre inteligente", "cerradura inteligente", "bombilla inteligente", "enchufe inteligente",
  "termostato inteligente", "asistente de voz", "mando inteligente", "televisión inteligente", "televisor inteligente", "televisión conectada", "consola", "consola portátil",
  "videojuego", "juego online", "multijugador", "juego cooperativo", "juego competitivo", "juego de navegador", "juego móvil", "gamer",
  "jugador", "partida", "sala", "sala privada", "sala pública", "lobby", "vestíbulo", "minimapa",
  "personaje", "avatar de juego", "skin", "aspecto", "traje", "cosmético", "emote", "gesto",
  "animación", "pase de batalla", "recompensa", "desafío", "misión", "logro", "nivel", "experiencia",
  "puntos de experiencia", "puntuación", "clasificación", "rango", "liga", "temporada", "evento", "torneo",
  "campeonato", "equipo", "escuadrón", "clan", "gremio", "amigo online", "lista de amigos", "invitación",
  "solicitud de amistad", "chat de voz", "chat de texto", "micrófono gaming", "auriculares gaming", "mando", "controlador", "joystick",
  "palanca", "volante", "pedal", "simulador", "simulación", "realismo", "juego de carreras", "carrera online",
  "coche virtual", "vehículo", "garaje virtual", "conducción", "vuelo virtual", "simulador de vuelo", "casco gaming", "gafas gaming",
  "alfombrilla gaming", "silla gaming", "escritorio gaming", "teclado gaming", "monitor gaming", "ordenador gaming", "portátil gaming", "procesador gaming",
  "refrigeración", "ventilador RGB", "iluminación RGB", "luces LED", "cableado", "capturadora", "tarjeta de captura", "captura de vídeo",
  "grabación", "repetición", "replay", "espectador", "modo espectador", "cámara libre", "punto de mira", "mira telescópica",
  "retícula", "inventario", "objeto", "objeto raro", "objeto legendario", "botín", "loot", "caja de botín",
  "cofre del tesoro", "recurso", "material", "construcción", "edificio", "estructura", "fortaleza", "refugio",
  "base", "zona segura", "zona de peligro", "tormenta", "círculo", "zona de juego", "tienda del juego", "moneda del juego",
  "cristal", "gema", "diamante", "oro", "plata", "salud", "energía", "munición",
  "recarga", "arma virtual", "espada virtual", "herramienta", "pico", "vehículo de juego", "montura", "mascota virtual",
  "compañero", "enemigo", "jefe final", "rival", "NPC", "IA enemiga", "respawn", "renacer",
  "reaparición", "eliminación", "victoria", "derrota", "empate", "abandono", "lag", "ping",
  "FPS", "fotograma", "tasa de refresco", "servidor lleno", "cola de espera", "emparejamiento", "matchmaking", "clasificatoria",
  "partida privada", "partida pública", "crossplay", "juego cruzado", "progresión", "progreso", "estadística", "racha",
  "racha de victorias", "temporada competitiva", "actualización del juego", "contenido descargable", "expansión", "DLC", "mod", "modificación",
  "modder", "comunidad modder", "creador de mapas", "mapa personalizado", "nivel personalizado", "servidor comunitario", "torneo online", "eSports",
  "deporte electrónico", "equipo profesional", "entrenador", "analista", "comentarista", "retransmisión gaming", "directo gaming", "streamer gaming",
  "plataforma de juegos", "tienda de videojuegos", "biblioteca de juegos", "lanzador", "launcher", "cliente", "actualizador", "parche del juego",
  "archivo guardado", "partida guardada", "nube de guardado", "logro desbloqueado", "trofeo platino", "juego gratuito", "juego de pago", "juego independiente",
  "desarrollador indie", "estudio de videojuegos", "diseñador de niveles", "diseñador de juegos", "guionista", "banda sonora", "efecto de sonido", "motor físico",
  "física del juego", "colisión", "hitbox", "caja de impacto", "animatrónico", "textura", "malla", "polígono",
  "iluminación", "sombra", "reflejo", "partículas", "efecto visual", "efecto especial", "pantalla partida", "pantalla de resultados",
  "pantalla de victoria", "pantalla de derrota", "menú principal", "menú de pausa", "menú de opciones", "configuración gráfica", "calidad baja", "calidad alta",
  "trazado de rayos", "ray tracing", "resolución dinámica", "escalado", "sincronización vertical", "modo pantalla completa", "tecla", "atajo de teclado",
  "combinación de teclas", "tecla rápida", "macro", "mando inalámbrico", "mando con cable", "volante de carreras", "asiento de simulación", "plataforma de movimiento",
  "cabina", "cockpit", "pedales", "cambio de marchas", "palanca de cambios", "freno de mano", "cámara de conducción", "mundo abierto",
  "sandbox", "aventura", "acción", "estrategia", "terror", "supervivencia", "rol", "carreras",
  "deportes", "puzle", "rompecabezas", "plataformas", "disparos", "battle royale", "mundo persistente", "juego de cartas",
  "juego de palabras", "juego de dibujo", "juego de adivinanzas", "Fortnite", "Minecraft", "Roblox", "Grand Theft Auto", "GTA",
  "PlayStation", "Xbox", "Nintendo", "Nintendo Switch", "Steam", "Epic Games", "Discord", "Twitch",
  "YouTube", "TikTok", "Instagram", "Facebook", "Reddit", "WhatsApp", "Telegram", "Snapchat",
  "Pinterest", "Spotify", "Netflix", "Prime Video", "HBO Max", "Disney Plus", "Crunchyroll", "Kick",
  "Threads", "Mastodon", "Bluesky", "LinkedIn", "Tumblr", "BeReal", "Google", "Google Maps",
  "Google Drive", "Google Chrome", "Mozilla Firefox", "Microsoft Edge", "Safari", "Opera", "Brave", "Wikipedia",
  "Amazon", "AliExpress", "Wallapop", "Vinted", "Etsy", "eBay", "PayPal", "Stripe",
  "Bizum", "Patreon", "Ko-fi", "OnlyFans", "Duolingo", "Zoom", "Teams", "Meet",
  "Slack", "Trello", "Notion", "Figma", "Canva", "Photoshop", "Premiere", "After Effects",
  "OBS", "Audacity", "Blender", "Unity", "Unreal Engine", "Godot", "Visual Studio Code", "Visual Studio",
  "GitLab", "Bitbucket", "Stack Overflow", "ChatGPT", "Copilot", "Gemini", "Claude", "Sora",
  "Midjourney", "Stable Diffusion", "Suno", "Shazam", "SoundCloud", "Bandcamp", "Last.fm", "iHeartRadio",
  "radio online", "emisora", "álbum digital", "canción", "videoclip", "videoclip musical", "letra", "portada",
  "carátula", "concierto virtual", "entrada digital", "evento online", "venta de entradas", "streaming musical", "música en directo", "podcast en directo",
  "canal de música", "canal de videojuegos", "canal de noticias", "canal educativo", "canal de cocina", "canal de viajes", "canal de tecnología", "canal de deportes",
  "canal de humor", "canal de reacciones", "canal de reseñas", "canal de tutoriales", "canal de memes", "miniatura viral", "vídeo corto", "vídeo vertical",
  "vídeo horizontal", "vídeo en bucle", "vídeo de reacción", "vídeo de presentación", "vídeo de unboxing", "unboxing", "review", "reseña de producto",
  "comparativa", "prueba de producto", "reacción en directo", "dueto", "remix", "edición", "montaje de vídeo", "transición viral",
  "filtro viral", "baile viral", "reto viral", "desafío viral", "broma", "prank", "troleo", "troll",
  "trol", "shitpost", "shitposting", "cringe", "random", "hype", "lowcost", "lowkey",
  "spoiler", "fanart", "cosplay", "speedrun", "tryhard", "noob", "pro", "pro player",
  "camper", "grindeo", "grind", "nerf", "buff", "meta", "meta de juego", "build",
  "combo", "clutch", "carry", "feedear", "tilt", "ragequit", "rage", "gg",
  "ggwp", "afk", "brb", "lol", "lmao", "omg", "xd", "mood",
  "flex", "fomo", "flame", "flamer", "toxicidad", "toxico", "toxicidad online", "banear",
  "baneado", "mute", "silencio", "silenciar", "bloquear", "desbloquear", "reportar", "denunciar",
  "filtrar", "seguir", "dejar de seguir", "suscribirse", "desuscribirse", "compartir", "reenviar", "publicar",
  "editar", "borrar", "eliminar", "guardar", "descargar", "subir", "cargar", "actualizar",
  "instalar", "iniciar", "reiniciar", "conectar", "desconectar", "transmitir", "reproducir", "pausar",
  "adelantar", "retroceder", "acelerar", "ralentizar", "recortar", "pegar", "copiar", "capturar",
  "grabar", "renderizar", "programar", "compilar", "depurar", "codificar", "descodificar", "cifrar",
  "descifrar", "autenticar", "verificar", "registrar", "iniciar sesión", "crear cuenta", "recuperar contraseña", "restablecer contraseña",
  "recuperar archivo", "restaurar sistema", "vaciar papelera", "formatear", "particionar", "comprimir", "descomprimir", "extraer archivo",
  "adjuntar archivo", "enviar archivo", "compartir archivo", "enlace de descarga", "archivo comprimido", "archivo ejecutable", "archivo temporal", "archivo oculto",
  "archivo corrupto", "archivo duplicado", "archivo multimedia", "archivo de audio", "archivo de vídeo", "archivo de imagen", "archivo de texto", "archivo PDF",
  "carpeta compartida", "carpeta comprimida", "carpeta de descargas", "escritorio remoto", "acceso remoto", "asistencia remota", "control remoto", "máquina virtual",
  "servidor virtual", "red virtual", "modelo generativo", "modelo de IA", "agente virtual", "agente inteligente", "asistente personal", "asistente de código",
  "programación asistida", "código generado", "imagen generada", "vídeo generado", "voz generada", "avatar generado", "personaje virtual", "influencer virtual",
  "presentador virtual", "robot humanoide", "robot doméstico", "robot aspirador", "robot de cocina", "coche autónomo", "dron", "dron con cámara",
  "cámara 360", "fotografía 360", "vídeo 360", "gafas inteligentes", "lente inteligente", "sensor inteligente", "reconocimiento óptico", "lector biométrico",
  "escáner facial", "escáner de huellas", "lector de pantalla", "asistente de lectura", "lector electrónico", "libro electrónico", "biblioteca digital", "revista digital",
  "periódico digital", "quiosco digital", "archivo digital", "museo virtual", "visita virtual", "tour virtual", "mapa interactivo", "gráfico interactivo",
  "infografía", "visualización de datos", "panel de métricas", "cuadro de mando", "informe digital", "encuesta digital", "votación online", "sorteo",
  "sorteo online", "rifa digital", "ranking", "tabla de clasificación", "contador de visitas", "contador de seguidores", "contador de likes", "reloj mundial",
  "conversor online", "calculadora online", "traductor online", "diccionario online", "enciclopedia", "buscador de vuelos", "reserva online", "hotel online",
  "repartidor", "aplicación de reparto", "mapa de reparto", "seguimiento de pedido", "código de descuento", "tarjeta virtual", "tarjeta bancaria", "pago sin contacto",
  "pago móvil", "pago con QR", "transferencia", "transferencia bancaria", "banco online", "banca digital", "criptomoneda", "bitcoin",
  "ethereum", "blockchain", "cadena de bloques", "billetera cripto", "monedero cripto", "minería de datos", "minería digital", "NFT",
  "coleccionable digital", "token digital", "contrato inteligente", "finanzas digitales", "bolsa online", "trading", "gráfico bursátil", "mercado de valores",
  "cotización", "puntos virtuales", "economía virtual", "subasta digital", "identidad digital", "reputación online", "reputación digital", "derechos digitales",
  "firma electrónica", "certificado electrónico", "documento electrónico", "expediente digital", "archivo en línea", "firma biométrica", "identificación electrónica", "carné digital",
  "entrada electrónica", "billete electrónico", "tarjeta de embarque", "reserva digital", "código de reserva", "código de acceso", "código de invitación", "código de amigo",
  "enlace de invitación", "sala de espera", "cola virtual", "evento en línea", "feria virtual", "exposición virtual", "congreso online", "seminario web",
  "webinar", "taller online", "tutoría virtual", "profesor virtual", "alumno virtual", "pizarra virtual", "examen online", "test online",
  "certificado online", "diploma digital", "plataforma educativa", "campus virtual", "aula digital", "videoclase", "clase grabada", "clase en directo",
  "biblioteca online", "repositorio académico", "apuntes digitales", "documento colaborativo", "presentación online", "diapositiva", "editor de texto", "procesador de texto",
  "tabla de datos", "fila", "columna", "celda", "gráfica", "gráfico de barras", "gráfico circular", "diagrama",
  "diagrama de flujo", "mapa mental", "tablero digital", "pizarra colaborativa", "gestor de proyectos", "gestor de archivos", "gestor de correo", "gestor de fotos",
  "gestor de vídeos", "galería", "galería de fotos", "carrete digital", "filtro fotográfico", "retoque fotográfico", "recorte", "marco",
  "lienzo digital", "tableta gráfica", "lápiz digital", "stylus", "dibujo digital", "pincel digital", "capa", "máscara de capa",
  "píxel art", "animación digital", "animador", "diseño gráfico", "diseñador gráfico", "ilustrador", "ilustración digital", "modelo tridimensional",
  "escultura digital", "impresora tridimensional", "realidad mixta", "espacio virtual", "sala virtual", "escenario virtual", "mundo digital", "ciudad virtual",
  "parque virtual", "montaña rusa virtual", "simulador de conducción", "simulador espacial", "simulador deportivo", "simulador de gestión", "juego de construcción", "juego de gestión",
  "juego de estrategia", "juego de simulación", "juego de supervivencia", "juego de rol", "juego de plataformas", "juego de terror", "juego de disparos", "juego de mesa",
  "juego multijugador", "juego asimétrico", "juego por turnos", "juego en línea", "juego sin conexión", "juego remoto", "juego por streaming", "servicio de juegos",
  "suscripción de juegos", "catálogo de juegos", "tienda digital", "tienda de aplicaciones", "tienda de apps", "tienda de skins", "mercado de objetos", "inventario digital",
  "colección digital", "coleccionista", "caja misteriosa", "caja de recompensa", "paquete de expansión", "pase de temporada", "pase premium", "moneda premium",
  "crédito virtual", "saldo virtual", "puntos de temporada", "ficha", "ficha de jugador", "carta de jugador", "carta coleccionable", "cromo digital",
  "álbum de cromos", "avatar personalizado", "personaje personalizado", "skin personalizada", "traje alternativo", "accesorio", "mochila virtual", "herramienta virtual",
  "vehículo virtual", "moto virtual", "avión virtual", "barco virtual", "casa virtual", "edificio virtual", "isla virtual", "mapa virtual",
  "zona de aterrizaje", "punto de aparición", "punto de control", "punto de guardado", "punto de reaparición", "checkpoint", "zona de combate", "zona de extracción",
  "zona de entrenamiento", "sala de entrenamiento", "campo de tiro", "campo de batalla", "arena", "arenas", "duelo", "combate",
  "batalla", "asalto", "misión diaria", "misión semanal", "misión especial", "desafío diario", "desafío semanal", "recompensa diaria",
  "recompensa semanal", "racha diaria", "racha semanal", "evento especial", "evento de temporada", "evento de comunidad", "torneo de temporada", "final de torneo",
  "fase clasificatoria", "fase eliminatoria", "eliminatoria", "gran final", "campeón", "subcampeón", "equipo ganador", "equipo rival",
  "capitán de equipo", "composición de equipo", "táctica", "entrenamiento", "práctica", "práctica libre", "partida personalizada", "partida rápida",
  "partida clasificatoria", "modo competitivo", "modo creativo", "modo supervivencia", "modo historia", "modo campaña", "modo cooperativo", "modo arcade",
  "modo realista", "modo foto", "modo repetición", "modo entrenamiento", "modo construcción", "modo carrera", "modo multijugador", "modo individual",
  "modo online", "modo offline", "modo local", "pantalla de inicio", "pantalla de selección", "pantalla de espera", "pantalla de juego", "pantalla de pausa",
  "pantalla de estadísticas", "pantalla de puntuación", "pantalla de clasificación", "pantalla de perfil", "pantalla de tienda", "pantalla de inventario", "pantalla de mapa", "pantalla de ajustes",
  "pantalla de opciones", "pantalla de créditos", "pantalla de bienvenida", "pantalla de error", "pantalla de conexión", "pantalla de actualización", "pantalla de descarga", "ventana de chat",
  "ventana de juego", "ventana flotante", "ventana de navegador", "ventana de terminal", "ventana de configuración", "ventana de búsqueda", "ventana privada", "ventana compartida",
  "barra de herramientas", "barra de carga", "barra lateral", "barra de menú", "barra de estado", "barra de título", "barra de desplazamiento", "barra de volumen",
  "barra de brillo", "barra de favoritos", "barra de marcadores", "barra de pestañas", "barra de notificaciones", "barra de chat", "barra de mensajes", "barra de escritura",
  "barra de reproducción", "barra de tiempo", "barra de vídeo", "barra de audio", "barra de color", "tecla de escape", "tecla de espacio", "tecla de borrar",
  "tecla de entrada", "tecla de función", "tecla de control", "tecla de mayúsculas", "tecla de bloqueo", "tecla de Windows", "tecla de inicio", "tecla de dirección",
  "tecla de flecha", "tecla de tabulación", "tecla de retroceso", "teclado numérico", "teclado inalámbrico", "teclado plegable", "teclado virtual", "teclado en pantalla",
  "ratón inalámbrico", "ratón óptico", "ratón láser", "ratón vertical", "ratón ergonómico", "ratón con cable", "ratón sin cable", "rueda del ratón",
  "botón derecho", "botón izquierdo", "botón central", "botón de encendido", "botón de reinicio", "botón de volumen", "botón de inicio", "botón de compartir",
  "botón de reproducir", "botón de pausa", "botón de grabar", "botón de descarga", "botón de subida", "botón de búsqueda", "botón de enviar", "botón de guardar",
  "botón de borrar", "botón de cerrar", "botón de minimizar", "botón de maximizar", "botón de menú", "botón de ajustes", "botón de ayuda", "botón de compra",
  "botón de suscripción", "botón de seguir", "botón de comentar", "botón de notificación", "botón de cámara", "botón de micrófono", "botón de silenciar", "botón de conexión",
  "botón de desconexión", "botón de apagado", "ser", "hacer", "hace", "hola", "sentir", "gente",
  "cosa", "día", "deber", "necesitar", "mamá", "doctor", "forma", "único",
  "acuerdo", "volver", "suponer", "toma", "siquiera", "chica", "idea", "ay",
  "dicho", "venir", "significar", "tomar", "señora", "primero", "llamar", "diablo",
  "maldito", "habla", "último", "lado", "razón", "amor", "justo", "chico",
  "llegar", "OK", "cinco", "valer", "problema", "familia", "viejo", "escuchar",
  "pasado", "cuidado", "persona", "caso", "pequeño", "encontrar", "quedar", "suerte",
  "feliz", "par", "igual", "cuatro", "clase", "tratar", "señorita", "hermano",
  "manera", "ciudad", "matar", "esposa", "camino", "cabeza", "conocer", "niño",
  "cariño", "vino", "jefe", "miedo", "medio", "entrar", "muerte", "acerca",
  "punto", "vivir", "realidad", "llevar", "guerra", "sangre", "rápido", "seis",
  "listo", "adiós", "entender", "minuto", "mayor", "semana", "agua", "hija",
  "haz", "ayuda", "tío", "auto", "difícil", "paso", "juego", "cuerpo",
  "demonio", "agente", "comida", "buscar", "muerto", "mil", "cara", "falta",
  "acabar", "probablemente", "pequeña", "comer", "recuerdo", "malo", "trabajar", "segundo",
  "final", "jugar", "poner", "amo", "importante", "dado", "odio", "sonar",
  "suficiente", "usar", "supuesto", "serio", "luz", "morir", "loco", "tierra",
  "diez", "resto", "vuelta", "alto", "culpa", "lamento", "preocupar", "fiesta",
  "joven", "cuarto", "fácil", "llamado", "perder", "sal", "bastar", "pregunta",
  "trato", "recordar", "oído", "exactamente", "arma", "propio", "temer", "adelante",
  "lista", "próximo", "abrir", "fuerte", "peor", "general", "andar", "frente",
  "mes", "gusto", "hermana", "millón", "pobre", "palabra", "seguridad", "sistema",
  "disculpar", "asunto", "nave", "plan", "sentido", "control", "cambiar", "traer",
  "presidente", "genial", "simplemente", "prueba", "perdido", "oportunidad", "conseguir", "pueblo",
  "veras", "puesto", "orden", "perdón", "atrás", "través", "mitad", "fuerza",
  "carajo", "ropa", "querido", "campo", "derecho", "calle", "callar", "encantar",
  "ayudar", "asesino", "centro", "pagar", "viaje", "oficial", "posible", "baja",
  "oficina", "modo", "dormir", "media", "salvar", "excepto", "fuego", "ojalá",
  "largo", "línea", "verdadero", "siete", "ganar", "james", "sitio", "comprar",
  "ejército", "país", "extraño", "niña", "dólar", "placer", "dolor", "sueño",
  "completamente", "totalmente", "coche", "bebé", "regresar", "bienvenido", "empezar", "terminar",
  "compañía", "pena", "sacar", "ataque", "caja", "suceder", "cielo", "información",
  "duro", "negocio", "noticia", "foto", "cerrar", "lindo", "paz", "deseo",
  "preguntar", "servicio", "aire", "tranquilo", "mente", "voz", "libre", "muchacho",
  "apostar", "especial", "jurar", "santo", "maestro", "habitación", "alegrar", "dejado",
  "música", "intento", "marido", "ocurrir", "futuro", "permiso", "situación", "edad",
  "atención", "aquel", "amiga", "demás", "dama", "club", "blanco", "negro",
  "tonto", "mantener", "causa", "raro", "boca", "finalmente", "película", "ocho",
  "mayoría", "pedir", "soler", "daño", "ley", "doctora", "gobierno", "correr",
  "siguiente", "regreso", "existir", "secreto", "bonito", "montón", "maldición", "teniente",
  "carne", "real", "don", "regalo", "disculpa", "salvo", "tocar", "lleno",
  "zona", "increíble", "vuelo", "idiota", "pelea", "encuentro", "hotel", "uh",
  "trasero", "preferir", "perfecto", "coronel", "honor", "capaz", "contacto", "confiar",
  "correcto", "mister", "esposo", "relación", "leer", "sargento", "comandante", "Jesús",
  "dulce", "vista", "piso", "sentar", "novio", "estúpido", "excelente", "código",
  "intentar", "hermoso", "departamento", "funcionar", "depender", "cita", "unidad", "seguramente",
  "especie", "pedazo", "abogado", "contar", "cena", "imposible", "reunión", "tía",
  "doble", "cargo", "príncipe", "personal", "especialmente", "espíritu", "papel", "decisión",
  "alma", "escribir", "obra", "corte", "accidente", "cuestión", "guardia", "mata",
  "soldado", "baño", "posición", "probar", "humano", "calma", "gana", "doler",
  "libertad", "aprender", "dirección", "pelear", "prometer", "director", "cumpleaños", "sur",
  "perra", "caer", "simple", "norte", "espacio", "diferente", "color", "bar",
  "parar", "terrible", "servir", "llenar", "consejo", "mar", "interesar", "destino",
  "volar", "basura", "respeto", "golpe", "normal", "paciente", "je", "bomba",
  "derecha", "evitar", "largar", "alta", "proteger", "navidad", "informe", "izquierda",
  "fe", "gracioso", "cuento", "abuelo", "amable", "bolsa", "ex", "arreglar",
  "bajar", "vera", "crimen", "área", "nena", "máquina", "peligro", "partir",
  "duda", "nota", "rojo", "acordar", "costar", "nueve", "brazo", "destruir",
  "absolutamente", "estilo", "oler", "definitivamente", "loca", "entrada", "radio", "investigación",
  "bienvenida", "valor", "muestra", "asesinato", "frío", "desear", "abuela", "tarjeta",
  "presentar", "acceso", "fondo", "divertido", "detener", "pistola", "tiro", "comenzar",
  "velocidad", "partido", "cuidar", "calmar", "obviamente", "uso", "escena", "despertar",
  "presión", "tercer", "echar", "sir", "roma", "imaginar", "beber", "enviar",
  "cenar", "horrible", "animal", "sección", "suelo", "bella", "piel", "perdonar",
  "pago", "proyecto", "defensa", "principio", "orgulloso", "metro", "precio", "mover",
  "patir", "bailar", "alejar", "propósito", "vos", "vender", "necesario", "molestar",
  "charles", "operación", "tv", "lord", "banda", "resultar", "miembro", "rico",
  "permitir", "diferencia", "salida", "triste", "azul", "robar", "hogar", "dueño",
  "pista", "puto", "memoria", "lucha", "cabo", "bala", "imagen", "toque",
  "sonido", "universidad", "tercera", "droga", "tamaño", "suficientemente", "olvidar", "agradecer",
  "peso", "coger", "pareja", "líder", "público", "cien", "calor", "recibir",
  "ey", "arte", "luchar", "respecto", "infierno", "recién", "héroe", "marca",
  "enfermo", "quitar", "sujeto", "maravilloso", "ciento", "sugerir", "lana", "opinión",
  "bola", "ama", "costa", "serie", "aceptar", "obtener", "torre", "prisión",
  "papi", "central", "cansar", "rato", "objetivo", "km", "referir", "asiento",
  "robo", "tropa", "enorme", "siglo", "manejar", "cantidad", "dedo", "interesante",
  "merecer", "cinta", "socio", "sorpresa", "riesgo", "recoger", "tirar", "milla",
  "averiguar", "peligroso", "crear", "romper", "prisa", "caminar", "decidir", "ganado",
  "limpiar", "gordo", "recuperar", "virus", "actuar", "verano", "inteligente", "dudar",
  "premio", "posibilidad", "faltar", "mami", "lástima", "ocupar", "acto", "caray",
  "controlar", "verde", "discutir", "unido", "liso", "agradable", "caliente", "aguantar",
  "meter", "escapar", "preparar", "levantar", "juez", "huella", "menor", "herida",
  "hambre", "enamorar", "piloto", "principal", "pierna", "show", "pulso", "primo",
  "sheriff", "cortar", "cerveza", "juicio", "brillante", "agarrar", "boda", "soltar",
  "cabello", "locura", "propiedad", "cárcel", "amenaza", "prensa", "voluntad", "medicina",
  "opción", "época", "cuán", "hielo", "disponer", "tratado", "inspector", "total",
  "lengua", "modelo", "EE.UU.", "cocina", "asegurar", "estudio", "motivo", "durar",
  "convertir", "víctima", "resolver", "truco", "menudo", "aparte", "puro", "normalmente",
  "enfermedad", "completo", "vacaciones", "tensión", "carro", "oeste", "éxito", "revisar",
  "beso", "veinte", "preocupado", "esperanza", "inglés", "flota", "firma", "cine",
  "ministro", "reino", "raza", "examen", "alerta", "naturaleza", "matrimonio", "pérdida",
  "famoso", "revista", "compra", "explicar", "necesidad", "criatura", "adorar", "exacto",
  "contrato", "evidencia", "justicia", "cuello", "construir", "curso", "responsable", "cura",
  "análisis", "sentimiento", "cadena", "atrapar", "directamente", "apoyo", "antiguo", "olor",
  "culpable", "senador", "doce", "movimiento", "parque", "interés", "roto", "visitar",
  "piedra", "intención", "agencia", "enfermero", "oscuro", "enviado", "vaso", "marcha",
  "confianza", "aparentemente", "mirada", "repetir", "laboratorio", "mercado", "corto", "pertenecer",
  "belleza", "ron", "clave", "búsqueda", "dirigir", "testigo", "ciencia", "sociedad",
  "copa", "bote", "aparecer", "salón", "restaurante", "nacer", "profundo", "leyenda",
  "América", "espalda", "descubrir", "viernes", "súper", "grandioso", "do", "resultado",
  "diario", "rock", "estudiante", "ángel", "hallar", "valiente", "colegio", "cruzar",
  "americano", "fecha", "despacio", "proceso", "pez", "ne", "herir", "adivinar",
  "oferta", "cumplir", "ruido", "responder", "poderoso", "saco", "barrio", "tumba",
  "gira", "respirar", "continuar", "común", "disparar", "elegir", "abierto", "sorprender",
  "pared", "limpio", "fantástico", "emergencia", "mandar", "parada", "turno", "política",
  "magia", "gas", "vistazo", "trago", "estupendo", "teoría", "rostro", "presencia",
  "copia", "muchacha", "interior", "grave", "conde", "odiar", "majestad", "mentira",
  "casado", "atacar", "firme", "apartamento", "fumar", "relajar", "lucir", "cantar",
  "harto", "enseñar", "contento", "pasada", "treinta", "distancia", "disparo", "apurar",
  "pelota", "camisa", "París", "rumbo", "entero", "tráfico", "emperador", "comprender",
  "pata", "débil", "planta", "permanecer", "ganador", "contado", "bromear", "apagar",
  "ira", "sábado", "vía", "campamento", "mina", "jueves", "protección", "esquina",
  "polvo", "abandonar", "temperatura", "sospechoso", "paseo", "nacional", "imperio", "ladrón",
  "jardín", "conducir", "unir", "equivocado", "pollo", "inteligencia", "grado", "detalle",
  "cáncer", "perfectamente", "asistente", "talento", "granja", "viajar", "motor", "cirugía",
  "verdaderamente", "tontería", "considerar", "actor", "ridículo", "alemán", "violencia", "ningún",
  "cheque", "página", "mostrar", "martes", "felicidad", "curioso", "sector", "empresa",
  "descanso", "atrapado", "desastre", "visión", "contrario", "militar", "Inglaterra", "entrega",
  "tarea", "huir", "corriente", "conversación", "capacidad", "bastardo", "Europa", "rogar",
  "orgullo", "habilidad", "gloria", "junta", "nación", "cristo", "trampa", "sobrevivir",
  "llorar", "firmar", "elección", "cadáver", "libra", "cubierto", "condado", "bravo",
  "trauma", "precisamente", "oscuridad", "lograr", "fortuna", "sucio", "kilómetro", "experto",
  "quieto", "conseguido", "descansar", "techo", "pecho", "explosión", "colega", "tripulación",
  "fijar", "pájaro", "cola", "invitado", "empleo", "incluir", "museo", "inocente",
  "sensación", "noble", "templo", "clima", "rose", "ciertamente", "agujero", "mate",
  "encargo", "seguido", "posiblemente", "lunes", "encargar", "defender", "sonrisa", "pintura",
  "claramente", "cerrado", "camioneta", "amar", "actitud", "jurado", "fiscal", "desaparecer",
  "punta", "sabor", "local", "estudiar", "televisión", "tubo", "rosa", "rata",
  "frontera", "correo", "hueso", "venganza", "pieza", "felicitación", "china", "vivo",
  "ritmo", "gobernador", "enojado", "parecido", "artículo", "tratamiento", "responsabilidad", "comité",
  "aprecio", "secuencia", "veneno", "trozo", "sufrir", "saltar", "placa", "amante",
  "feo", "criminal", "probable", "nervioso", "contestar", "autoridad", "almirante", "salsa",
  "bestia", "actividad", "estómago", "falla", "universo", "teatro", "presente", "palacio",
  "soportar", "conferencia", "bordo", "julio", "crema", "capítulo", "salvaje", "esfuerzo",
  "guerrero", "encender", "condición", "solución", "mundial", "precioso", "jugo", "francés",
  "instituto", "coma", "apuesta", "natural", "extra", "discurso", "quince", "honesto",
  "esperado", "básicamente", "entregar", "tecnología", "casar", "vigilancia", "conductor", "alcalde",
  "inútil", "cansado", "as", "interesado", "enamorado", "caído", "azúcar", "asustado",
  "rescate", "pensamiento", "labio", "cruz", "crisis", "prácticamente", "desgraciado", "caza",
  "requerir", "montar", "espectáculo", "aviso", "prisionero", "vigilar", "unión", "obvio",
  "extremadamente", "educación", "desayuno", "camarada", "crédito", "nacido", "cometido", "acusado",
  "máximo", "asesinado", "alcanzar", "lección", "últimamente", "transporte", "título", "borracho",
  "superior", "comportamiento", "admitir", "entrevista", "auxilio", "apuntar", "símbolo", "división",
  "territorio", "humor", "embajador", "celebrar", "indicar", "representar", "patrulla", "gracia",
  "ja", "chiste", "globo", "suave", "so", "excusa", "aquello", "tanque",
  "pagado", "fábrica", "disfrutar", "declaración", "cuartel", "vergüenza", "pescado", "Drácula",
  "Texas", "promesa", "procedimiento", "causar", "almuerzo", "venta", "útil", "descubierto",
  "talvez", "conejo", "terrorista", "expediente", "bello", "sufrido", "napoleón", "funeral",
  "voler", "muro", "cometer", "borde", "oxígeno", "milagro", "rueda", "rastro",
  "México", "logrado", "francamente", "ciego", "terapia", "industria", "incidente", "domingo",
  "profesional", "misterio", "empleado", "guapo", "fiebre", "ambiente", "quinto", "mejorar",
  "virgen", "diseño", "preparado", "negativo", "comprado", "coca", "bebida", "tocado",
  "monte", "destrucción", "incendio", "emoción", "ciudadano", "ADN", "saludo", "golpear",
  "célula", "alcohol", "gratis", "bandera", "sentado", "opinar", "condenado", "caramba",
  "ala", "patrón", "paciencia", "muñeca", "marino", "identidad", "echado", "devolver",
  "secretario", "explicación", "esposas", "ayudante", "salvado", "formar", "familiar", "alegría",
  "prohibido", "preciso", "fase", "original", "contener", "cero", "inmediatamente", "agradar",
  "burro", "ave", "tirado", "teta", "castigo", "sacerdote", "Francia", "celular",
  "asustar", "encargado", "subtitulado", "episodio", "deuda", "conocimiento", "traducción", "técnica",
  "apetecer", "lanza", "elegido", "bolso", "atravesar", "uniforme", "nuevamente", "límite",
  "invitar", "encantador", "bendecir", "humo", "cruel", "artista", "legal", "instrucción",
  "generalmente", "sobrino", "ruso", "cómodo", "cobra", "California", "atrever", "salto",
  "cazador", "admirar", "suicidio", "mortal", "lata", "efectivo", "comando", "acero",
  "demostrar", "chino", "pinta", "lío", "roca", "organización", "muchísimo", "madera",
  "honestamente", "saludar", "personalmente", "física", "disparado", "CIA", "amistad", "realizar",
  "depósito", "be", "altura", "señoría", "reconocer", "ofrecer", "despierto", "desafortunadamente",
  "arruinar", "privado", "pasión", "okay", "encantado", "embarazado", "conciencia", "cincuenta",
  "abrigo", "olvido", "ocupado", "miranda", "combustible", "arresto", "septiembre", "competencia",
  "charla", "cazar", "academia", "socorro", "pasillo", "lavar", "hierba", "dosis",
  "vega", "reputación", "plaza", "nadar", "abandonado", "lento", "Corea", "rubio",
  "llegada", "diversión", "lanzar", "invierno", "cubrir", "traducido", "sexual", "negar",
  "lealtad", "valle", "pecado", "palo", "kilo", "desgracia", "residencia", "extrañar",
  "espejo", "medida", "importancia", "cirujano", "terreno", "sostén", "priorato", "ventaja",
  "infección", "encerrar", "caída", "arreglo", "típico", "semejante", "detestar", "clínica",
  "sagrado", "hígado", "ducha", "deprisa", "crecer", "conque", "alteza", "aldea",
  "utilizar", "respiración", "figura", "compañera", "casino", "producto", "piscina", "octubre",
  "cobarde", "docena", "cortado", "rumor", "molesto", "mencionar", "humanidad", "gritar",
  "esconder", "enfrentar", "amado", "aceite", "guau", "cinturón", "besar", "vecino",
  "distinto", "prima", "pesa", "armada", "aproximadamente", "quemar", "escondido", "congreso",
  "sesión", "onda", "espacial", "colección", "bein", "metal", "impacto", "coraje",
  "hoyo", "escape", "asociación", "juguete", "fingir", "enterrado", "sucedido", "senado",
  "pasaporte", "pánico", "mentiroso", "ganando", "arco", "tele", "gimnasio", "ejercicio",
  "cuadro", "consciente", "vendedor", "renunciar", "afectar", "lenguaje", "desaparecido", "comisario",
  "abril", "tono", "paro", "investigar", "falsa", "transmisión", "concepto", "carácter",
  "tribunal", "planeado", "junio", "identificación", "gerente", "escoger", "elle", "alejado",
  "tradición", "cigarrillo", "ordenar", "lanzamiento", "judío", "digno", "cultura", "conducta",
  "are", "aburrido", "tercero", "lógica", "increíblemente", "escala", "causado", "patio",
  "federal", "delta", "costado", "aéreo", "advertir", "absoluto", "secundario", "rollo",
  "pasaje", "once", "liberar", "alianza", "romano", "pleno", "miserable", "concurso",
  "comercial", "Alemania", "origen", "oficialmente", "garganta", "can", "barra", "villa",
  "período", "izquierdo", "interrumpir", "chofer", "África", "tina", "primavera", "obispo",
  "curiosidad", "técnicamente", "identificar", "cementerio", "anterior", "voto", "porquería", "piedad",
  "magnífico", "falso", "cabaña", "misil", "incapaz", "gay", "furia", "frase",
  "ce", "atender", "paraíso", "billete", "apellido", "signo", "secuestro", "potencia",
  "pega", "mentir", "afortunado", "vencer", "planear", "ocasión", "fiel", "Boston",
  "aparato", "biblia", "fresco", "civil", "social", "Japón", "existencia", "vacío",
  "trabajador", "sabio", "medir", "lavado", "escenario", "cañón", "vela", "gigante",
  "desnudo", "popular", "nacimiento", "joya", "involucrado", "homicidio", "aguja", "química",
  "internacional", "dieta", "conocido", "sincero", "productor", "practicar", "poli", "población",
  "lectura", "ilegal", "horario", "gravedad", "gasolina", "diosa", "comunicación", "Carla",
  "asumir", "prestar", "personalidad", "ocultar", "estelar", "ayudado", "sospecha", "sencillo",
  "ronda", "rifle", "posesión", "pesadilla", "impresionante", "cuero", "concierto", "cole",
  "Arabia", "tragedia", "hierro", "despacho", "clara", "cercano", "casualidad", "audiencia",
  "administración", "revolución", "profesora", "plataforma", "inmediato", "exposición", "experimento", "caos",
  "retiro", "moda", "ministerio", "estatua", "distrito", "dedicado", "amanecer", "usualmente",
  "heleno", "excelencia", "breve", "bendito", "afueras", "actuación", "sano", "moneda",
  "mínimo", "florido", "corporación", "convencer", "considerado", "dispositivo", "brigada", "actriz",
  "plano", "centavo", "zorra", "tremendo", "manejo", "concentrar", "calidad", "actual",
  "sacrificio", "reparar", "miel", "limpieza", "influencia", "heredero", "expresión", "esencia",
  "adulto", "violación", "rodilla", "objeción", "junior", "jugado", "igualmente", "espía",
  "escritor", "ceremonia", "autorización", "aterrizar", "asesinar", "acercar", "talla", "superar",
  "mayo", "fenómeno", "extremo", "detenido", "descuidar", "contratar", "cogido", "anteriormente",
  "suma", "lágrima", "gastar", "dibujo", "despedida", "conflicto", "Rita", "resistencia",
  "quitado", "periodista", "herido", "cuarenta", "compromiso", "complicado", "basado", "tapa",
  "relacionado", "prestado", "petróleo", "indio", "caber", "avenida", "rodeado", "órgano",
  "lastimar", "fama", "engañar", "alfa", "aclarar", "superficie", "proponer", "pasear",
  "data", "advertencia", "producción", "medianoche", "hacho", "grito", "desarrollo", "caro",
  "tardar", "muelle", "instinto", "hechizo", "embajada", "colina", "cartel", "bolsillo",
  "apestar", "aceptado", "rezar", "representante", "deporte", "conversar", "boleto", "asombroso",
  "armario", "sexto", "producir", "monje", "ideal", "arriesgar", "temor", "significado",
  "Jesucristo", "hemorragia", "enfadado", "diciembre", "británico", "masaje", "masa", "humilde",
  "aumentar", "alguacil", "término", "patada", "mutante", "instante", "giro", "enano",
  "berlín", "sumamente", "rancho", "pandilla", "palma", "malvado", "bate", "oculto",
  "notado", "moral", "corredor", "certeza", "apretar", "síndrome", "Rusia", "rápidamente",
  "gral.", "garantizar", "arrestado", "armado", "acostumbrado", "sufrimiento", "hueco", "flecha",
  "eco", "custodia", "circo", "adicto", "supuestamente", "pastor", "miércoles", "método",
  "hombro", "global", "encanto", "complejo", "permitido", "mancha", "esclavo", "elegante",
  "dispuesto", "culpar", "avisar", "vendido", "reverendo", "rescatar", "juzgar", "fotografía",
  "combinación", "autopista", "república", "rebelde", "jefa", "crecido", "comisión", "antecedente",
  "mantequilla", "mandado", "informado", "grano", "circunstancia", "bebido", "misa", "fractura",
  "engaño", "deshacer", "conectado", "candidato", "asistencia", "agosto", "reserva", "reconocimiento",
  "nuclear", "griego", "chance", "portar", "oh", "na", "motel", "exterior",
  "confirmar", "capital", "bahía", "Afganistán", "regresado", "petición", "organizar", "ooh",
  "mental", "aliento", "perla", "marihuana", "DJ", "comparado", "bárbaro", "tribu",
  "solar", "cocinar", "altamente", "afortunadamente", "observar", "apartar", "adorable", "pesado",
  "perseguir", "naturalmente", "japonés", "ensayo", "em", "despedido", "demanda", "conquistar",
  "particularmente", "lidiar", "enterado", "cm", "saturación", "Miami", "leal", "jaula",
  "guardián", "equivocar", "derrotar", "curar", "consejero", "beneficio", "testimonio", "secretaria",
  "reunir", "prometido", "portal", "pastilla", "materia", "aumento", "acceder", "pintar",
  "obligado", "noviembre", "disponible", "continuo", "calibre", "urgencia", "subido", "pegado",
  "panel", "dormitorio", "doblar", "cortina", "arruinado", "poema", "mecanismo", "kg",
  "costo", "cobrar", "celoso", "paliza", "gris", "cruce", "coordenado", "césar",
  "atraer", "tinta", "negociar", "maldad", "litro", "construido", "alimentar", "prostituta",
  "patear", "gota", "explotar", "enterar", "destruido", "criar", "conservar", "abrazar",
  "tira", "tabaco", "respetar", "recientemente", "quinta", "profundamente", "impedir", "gusano",
  "grasa", "golf", "cancelar", "sinceramente", "refuerzo", "recomendar", "recepción", "morar",
  "Grecia", "español", "enterrar", "convenir", "coincidencia", "beca", "sueldo", "solitario",
  "masacre", "decente", "balboa", "alfombra", "urgente", "propuesta", "perdedor", "mansión",
  "localizar", "fusión", "entrenar", "asqueroso", "arreglado", "ánimo", "anciano", "rutina",
  "radar", "potencial", "polo", "mona", "electricidad", "colgar", "cicatriz", "asesina",
  "vodka", "sed", "protegido", "pasajero", "barón", "bajado", "atacado", "solucionar",
  "nene", "mmm", "impuesto", "declarar", "médica", "heroína", "firmado", "desfile",
  "desagradable", "cumplido", "comprobar", "aterrizaje", "preso", "poseer", "obsesionado", "mezcla",
  "maravilla", "jugada", "jinete", "gasto", "estupidez", "cortesía", "alumno", "múltiple",
  "marzo", "jodido", "inventar", "guión", "ceniza", "acostado", "Vaticano", "lance",
  "justamente", "generación", "fracaso", "fabuloso", "debilidad", "contactar", "plus", "núcleo",
  "mafia", "honorable", "entregado", "colocar", "canciller", "billón", "sable", "puño",
  "lente", "intercambio", "elemento", "confirmado", "autor", "amarillo", "residente", "preocupación",
  "positivo", "informar", "confundido", "sentencia", "morder", "mercancía", "flujo", "estadounidense",
  "enseñado", "alquilar", "actualmente", "político", "notar", "norma", "criado", "cosecha",
  "juventud", "ido", "entrenado", "convencido", "vidrio", "Sydney", "síntoma", "hilo",
  "tejido", "religión", "metido", "lentamente", "Italia", "físico", "fantasía", "despedir",
  "ángulo", "resistir", "profundidad", "encajar", "desorden", "consecuencia", "compasión", "cargado",
  "brindar", "atmósfera", "abuso", "val", "invasión", "formación", "danza", "atado",
  "patata", "pacto", "hallado", "complacer", "avanzar", "alcanzado", "perfume", "pelotón",
  "niñera", "lava", "enero", "terriblemente", "sospechar", "seriamente", "probabilidad", "presentimiento",
  "multitud", "imaginación", "fruta", "cretino", "receta", "protector", "jodidamente", "discusión",
  "despejar", "cruzado", "cosmos", "cojo", "cocaína", "canto", "asesor", "apropiado",
  "aniversario", "almorzar", "solicitar", "risa", "músculo", "marcar", "Jen", "idioma",
  "examinar", "empujar", "editor", "brindis", "arrancar", "pulmón", "mirado", "infeliz",
  "individuo", "gobernar", "factor", "divorcio", "crítica", "consulta", "traidor", "servido",
  "provocar", "particular", "mel", "invertir", "engañado", "colonia", "auténtico", "sótano",
  "queja", "pariente", "emocionante", "creación", "avance", "ansioso", "romance", "reunido",
  "persecución", "pendejo", "almacén", "ahh", "traición", "sierra", "sangrar", "quienquiera",
  "nervio", "muñeco", "girar", "flanco", "fianza", "eterno", "escapado", "crucero",
  "arrestar", "provenir", "investigador", "impulso", "descripción", "confesión", "sobra", "mm",
  "juntar", "generador", "equipaje", "despejado", "completar", "competir", "acento", "niebla",
  "literalmente", "dañar", "Asia", "acostar", "acoso", "vito", "reír", "prioridad",
  "participar", "obedecer", "mascota", "maíz", "estimado", "desgraciadamente", "atractivo", "visa",
  "viajado", "retirado", "pita", "patético", "lejano", "caridad", "callejón", "ausencia",
  "apoyar", "apariencia", "aguardar", "vital", "tonelada", "seda", "furioso", "explosivo",
  "evidente", "escrito", "tranquilizar", "tabla", "samurai", "retirar", "presionar", "post",
  "pescar", "niñita", "ilusión", "fascinante", "delito", "definir", "alegre", "sustancia",
  "sorprendente", "hermandad", "evacuar", "condesa", "brillo", "barato", "babe", "austin",
  "alquiler", "ácido", "vencido", "sabiduría", "rudo", "remedio", "pentágono", "jersey",
  "condena", "colgado", "boy", "tristeza", "sonreír", "reto", "macho", "festival",
  "establecer", "combatir", "tiroteo", "psiquiatra", "Judas", "fácilmente", "exigir", "creído",
  "costumbre", "contratado", "bendición", "teresa", "susto", "sirviente", "radiación", "pm",
  "mueble", "mordido", "lamentablemente", "feria", "dondequiera", "convención", "claudia", "choque",
  "adolescente", "timar", "romántico", "licor", "importe", "guardaespaldas", "fundación", "calentamiento",
  "béisbol", "aprovechar", "trece", "soporte", "simón", "programado", "perspectiva", "pamela",
  "musical", "mismísimo", "identificado", "especialista", "disciplina", "dedicar", "atracción", "activo",
  "yacer", "toalla", "selva", "santuario", "sábana", "revisión", "pretender", "pito",
  "ordenado", "ingeniero", "deseado", "calzón", "agarre", "agalla", "salario", "pluma",
  "nieto", "lila", "drama", "chocar", "bloque", "vecindario", "valioso", "traficante",
  "retrato", "recuperado", "filosofía", "cráneo", "asco", "alternativa", "alivio", "timón",
  "soñado", "reciente", "quemado", "privilegio", "molestia", "lujo", "diseñado", "clásico",
  "violar", "seco", "localizado", "jazz", "jabón", "interno", "inicio", "felicitar",
  "corresponder", "computador", "bicho", "armar", "aconsejar", "surgir", "suelto", "solicitud",
  "renta", "ramera", "granjero", "economía", "dueña", "acusación", "tela", "sostener",
  "rehén", "plaga", "perímetro", "instrumento", "forense", "desarrollar", "boxeador", "barrera",
  "aplauso", "amenazar", "taller", "satisfecho", "rodar", "record", "generoso", "fallar",
  "facultad", "etapa", "egoísta", "cuadra", "cajón", "cagar", "vagón", "totenkopf",
  "tatuaje", "tarta", "roja", "remoto", "margen", "huh", "gatillo", "ganancia",
  "fatal", "boxeo", "bondad", "batallón", "tumor", "rincón", "reducir", "profesión",
  "maletín", "inyección", "inconsciente", "envuelto", "determinar", "caballería", "barba", "sindicato",
  "séptimo", "sensible", "mamita", "filete", "diana", "comunicar", "puñado", "policial",
  "lesión", "jovencita", "extranjero", "excepción", "eventualmente", "doloroso", "destinado", "comedor",
  "cavar", "bandeja", "alimento", "activar", "revelar", "plástico", "obligar", "marine",
  "literatura", "fraude", "chef", "cerebral", "celo", "apreciar", "vicepresidente", "mrs",
  "mantenido", "filmar", "conclusión", "audición", "asistir", "arder", "Vietnam", "veloz",
  "similar", "quemadura", "nazi", "marchar", "luchado", "exceso", "directora", "descubrimiento",
  "delicioso", "constante", "artillería", "algodón", "abismo", "técnico", "semilla", "riqueza",
  "revisado", "recuperación", "rastrear", "presentado", "pa", "orina", "operar", "navegar",
  "modal", "implicar", "reclamar", "píldora", "pila", "jamón", "italiano", "garra",
  "franco", "certificado", "órbita", "mudar", "mariscal", "arteria", "ahorrar", "región",
  "preferido", "novela", "lino", "hembra", "equilibrio", "desayunar", "conjunto", "catorce",
  "an", "sonda", "sobrina", "letrero", "guardado", "grabado", "gentil", "galaxia",
  "flotar", "evolución", "demostración", "civilización", "arriesgado", "víspera", "violento", "vengar",
  "Sidney", "sencillamente", "raya", "ofender", "Moscú", "mini", "inclusive", "estrictamente",
  "comisaría", "cojón", "champaña", "capturado", "aliado", "agradecido", "viuda", "verónica",
  "vago", "fuga", "fax", "extraordinario", "enfermera", "desperdicio", "capilla", "cafetería",
  "reconstruir", "misterioso", "mg", "horror", "enrique", "ejecución", "bata", "autopsia",
  "animar", "vaquero", "soga", "previamente", "peleado", "insistir", "incluido", "film",
  "duque", "declarado", "astuto", "arrojar", "afirmativo", "venda", "sorprendido", "sordo",
  "sándwich", "pesca", "obsesión", "mensajero", "huésped", "estatal", "derribar", "controlado",
  "conspiración", "vientre", "transmisor", "sendero", "rezo", "reportero", "obligación", "mc",
  "marica", "ligero", "láser", "labor", "febrero", "callado", "cacería", "caca",
  "alabado", "tortura", "soltero", "regimiento", "recorrer", "pum", "mentido", "líquido",
  "infantería", "España", "equívoco", "enojar", "ejecutivo", "desperdiciar", "bóveda", "afecto",
  "volado", "turista", "tímido", "senadora", "sacrificar", "reliquia", "reactor", "padrino",
  "orilla", "ofrecido", "leve", "ignorar", "gym", "doscientos", "dominar", "crítico",
  "asilo", "testamento", "terrorismo", "soplar", "shh", "roman", "realizado", "postal",
  "poesía", "pacífico", "orco", "observación", "muralla", "misericordia", "menelao", "luchador",
  "ingeniería", "guarida", "ginebra", "gemelo", "garantía", "federación", "expresar", "despegue",
  "desconocido", "bono", "bandar", "temporal", "sajón", "retrasado", "póliza", "pasto",
  "pantano", "obtenido", "lógico", "inversión", "gramo", "fijado", "esfera", "ejecutar",
  "difunto", "cosita", "contador", "artefacto", "arrogante", "Anakin", "votar", "pensión",
  "organizado", "mito", "infarto", "gancho", "expedición", "espiritual", "ego", "dignidad",
  "definición", "confiado", "chi", "torpedo", "toro", "salchicha", "revés", "morfina",
  "magneto", "liberado", "escándalo", "cuerno", "cartucho", "apestoso", "agresión", "abortar",
  "vestir", "resuelto", "recorrido", "nate", "infancia", "indicado", "fu", "evaluación",
  "especialidad", "congresista", "Canadá", "suplicar", "separado", "propietario", "porcentaje", "picnic",
  "peste", "nono", "mostrado", "mecánica", "maquillaje", "maniobra", "genética", "comparar",
  "capullo", "anunciar", "visual", "traido", "traicionar", "raíz", "pobreza", "matrícula",
  "liberación", "jade", "iris", "estrellar", "estacar", "detención", "dañado", "corrupción",
  "botar", "álbum", "torta", "Tokio", "supervisor", "prudente", "presupuesto", "orinar",
  "lastimado", "juramento", "huevón", "halcón", "führer", "divino", "despertado", "confesar",
  "chupar", "brillar", "basar", "abuelita", "varón", "texto", "reno", "rebelión",
  "razonable", "procurar", "pabellón", "metrópolis", "gene", "estacionamiento", "corregir", "carbón",
  "avanzado", "alambre", "acompañar", "velo", "semental", "quirófano", "novato", "mudo",
  "mear", "juzgado", "gen", "documental", "divertir", "culto", "cálculo", "tórax",
  "ruptura", "referencia", "rechazar", "promedio", "noventa", "melodía", "institución", "huelga",
  "hábil", "experimentar", "evacuación", "debate", "carolino", "cargamento", "camarero", "alias",
  "ajustar", "admirador", "saludable", "respiro", "por favor", "plasma", "otoño", "novia",
  "infantil", "escogido", "doncella", "cristiano", "comercio", "champán", "bell", "baúl",
  "anual", "alérgico", "absurdo", "zeus", "supremo", "polis", "lazo", "describir",
  "continuación", "conteo", "consistir", "cifra", "ciclo", "Brooklyn", "asignado", "acta",
  "yegua", "triple", "SIDA", "saudita", "ritual", "principalmente", "octavo", "milo",
  "herencia", "halloween", "fanático", "extender", "explorar", "eternidad", "estirar", "estable",
  "envidia", "crecimiento", "clérigo", "bobo", "banquete", "atlántico", "abordar", "taquicardia",
  "nigel", "navaja", "mágico", "levantado", "honrado", "estudiado", "estrés", "burla",
  "bandido", "Australia", "ataúd", "arar", "abdomen", "vomitar", "sesenta", "reportera",
  "renuncia", "rabia", "pudrir", "prevenir", "invento", "integridad", "inspección", "gastado",
  "escolta", "dibujar", "demorar", "defecto", "Dallas", "avergonzado", "adecuado", "únicamente",
  "percepción", "mosca", "mejorado", "impresionar", "llama", "fórmula", "estallar", "escopeta",
  "epidemia", "enhorabuena", "demostrado", "democracia", "delicado", "costilla", "corteza", "consulado",
  "conforme", "alterar", "afectado", "abogada", "torpe", "prince", "plazo", "marinero",
  "linaje", "insecto", "delincuente", "concentración", "charlar", "tobillo", "patricio", "hmm",
  "frito", "Einstein", "dirigido", "detector", "daga", "cría", "corregido", "comisionado",
  "buque", "automóvil", "atlantic", "sid", "salvador", "queen", "prender", "poeta",
  "po", "pañuelo", "migaja", "martín", "lanzado", "jala", "irlandés", "indicio",
  "independiente", "imitación", "escondite", "diagnóstico", "criada", "comedia", "arca", "triángulo",
  "tardado", "separar", "multa", "manta", "justificar", "graduación", "fallado", "embarazo",
  "diseñar", "desesperado", "desarrollado", "confirmación", "coalición", "burlar", "tripa", "romeo",
  "peinado", "mediodía", "masivo", "lóbulo", "inspiración", "inferior", "golfo", "fino",
  "determinado", "depresión", "césped", "captura", "bingo", "bay", "avisado", "autorizado",
  "utilizado", "recado", "pupila", "psicópata", "portaaviones", "parado", "oriente", "lucio",
  "grandeza", "gol", "estropear", "Escocia", "detectar", "destrozado", "curva", "constantemente",
  "atento", "ascenso", "vice", "víbora", "sumar", "recto", "palomita", "KGB",
  "jungla", "granado", "calvo", "aprendiz", "analizar", "analítico", "aliviar", "yarda",
  "torno", "sujetar", "satisfacción", "químico", "presidenta", "observador", "mojado", "insignificante",
  "enojo", "dividir", "Detroit", "cápsula", "bastón", "barril", "vestuario", "traicionado",
  "tierno", "sede", "resumen", "religioso", "rastreo", "predecir", "operadora", "mu",
  "Michigan", "madrina", "honra", "grosero", "exquisito", "experta", "evidentemente", "etiquetar",
  "aficionado", "abe", "vaciar", "tubería", "tango", "soltera", "ruina", "ran",
  "puerco", "procedimientos", "portado", "pese", "Morfeo", "mobile", "marcado", "librar",
  "expulsado", "esencial", "educado", "dormido", "demandar", "conducto", "arrecife", "aproximar",
  "usado", "tragar", "telegrama", "revivir", "pizca", "oficio", "limosina", "inmenso",
  "ingreso", "hospitalidad", "hector", "frágil", "eléctrica", "ebrio", "devuelto", "desafiar",
  "calendario", "apresurar", "acusa", "vulgar", "velada", "tender", "suministro", "reservado",
  "profecía", "papito", "non", "neo", "mandato", "exhibición", "dificultad", "descenso",
  "desaparición", "consuelo", "confusión", "chaval", "chau", "centímetro", "cabra", "billar",
  "ambición", "alumna", "yoyo", "yate", "visitante", "tirador", "reportaje", "repartir",
  "provisión", "postura", "mencionado", "marea", "lote", "llover", "invitada", "invertido",
  "índice", "hartar", "freno", "fragmento", "escritura", "drogado", "despido", "defensor",
  "chaleco", "camarera", "bang", "asegurado", "añadir", "acusar", "portero", "organismo",
  "nudo", "negado", "naval", "interruptor", "hacha", "forzado", "ético", "cuadrante",
  "coro", "colapso", "caloría", "cachorro", "bombardero", "aparecido", "acudir", "zero",
  "suero", "setenta", "reposar", "reemplazar", "producido", "préstamo", "permanente", "job",
  "Irlanda", "inventado", "impresionado", "habitante", "guiar", "granada", "explorador", "euro",
  "espantoso", "entidad", "emocional", "emocionar", "deprimido", "coincidir", "calzoncillo", "aplicar",
  "aguante", "agachar", "vapor", "triunfo", "tramar", "timbre", "seso", "quinientos",
  "pañal", "matón", "hacienda", "granero", "glorioso", "entierro", "der", "creencia",
  "atascar", "arsenio", "arquero", "acera", "virtud", "tronco", "tasa", "suceso",
  "separación", "seno", "salmón", "registrado", "potente", "postre", "pedo", "mai",
  "invadir", "hábito", "escocés", "enfoque", "derrotado", "conserva", "cigarro", "chimenea",
  "canalla", "válvula", "suicida", "salvación", "patria", "merced", "matriz", "marqués",
  "hum", "hambriento", "espina", "distribución", "cuervo", "cosmo", "carmen", "cancha",
  "aprobación", "antídoto", "transportar", "trágico", "telefónico", "saudito", "rodear", "riñón",
  "miseria", "marte", "latir", "kelvin", "jeque", "ingresar", "frasco", "fracasado",
  "físicamente", "cuñado", "Cuba", "conquista", "congelado", "concilio", "castigado", "borg",
  "artificial", "vena", "trayectoria", "tentación", "sugerencia", "simpático", "primario", "latín",
  "insulto", "inicial", "gala", "estancia", "escalar", "encerrado", "empuje", "distinguir",
  "diseñador", "cómplice", "aroma", "apoyado", "ancestro", "valla", "siesta", "satisfacer",
  "saga", "regalar", "pronóstico", "preparación", "portador", "orbe", "manda", "lau",
  "interferencia", "insultar", "inscripción", "inevitable", "fallecer", "desactivar", "cuna", "cierre",
  "atajo", "asado", "aprobar", "alienígeno", "adicción", "wild", "voluntario", "vara",
  "uma", "sanguíneo", "revólver", "reflejar", "propina", "nombrar", "marge", "inusual",
  "imaginado", "habitual", "frijol", "excitante", "empacar", "disposición", "cómico", "billetera",
  "aprisa", "apetito", "almohada", "umbrella", "terminado", "tarado", "soplón", "roble",
  "reventar", "monumento", "moi", "moderno", "lunar", "lecho", "jaque", "injusto",
  "fugitivo", "eternamente", "escotilla", "escolar", "cualidad", "comprendido", "codo", "bruto",
  "brisa", "aterrador", "armamento", "amiguito", "amenazado", "sudor", "restaurar", "renuncio",
  "rechazado", "occidental", "obsequio", "necesariamente", "matemática", "manipular", "legión", "legalmente",
  "incómodo", "hipoteca", "hemisferio", "hal", "fundar", "faz", "extraer", "destrozar",
  "descendiente", "cardíaco", "vs", "violado", "tomado", "tablero", "suspendido", "sobrevivido",
  "selección", "ringo", "régimen", "rechazo", "rastreador", "plantar", "pis", "onu",
  "medicamento", "maní", "lunático", "levante", "jr", "jovencito", "invisible", "hot",
  "Hawai", "gripe", "encontrado", "crío", "cordero", "conveniente", "colorado", "bombardear",
  "bilbo", "veredicto", "tomografía", "taxista", "sirvienta", "rabino", "pope", "partícula",
  "obrero", "movida", "montado", "intercambiar", "honrar", "fastidiar", "escoria", "Egipto",
  "disfrutado", "devon", "deducir", "contrabando", "catéter", "barro", "balance", "Arizona",
  "ardiente", "afirmar", "zoológico", "yankee", "viviente", "vecina", "transplante", "tequila",
  "sobreviviente", "sexualmente", "semestre", "prof", "pipa", "oponente", "national", "morgue",
  "milicia", "jet", "jeep", "homosexual", "fluido", "fijo", "enorgullecer", "eliminado",
  "cooperación", "concernir", "comunicado", "bienestar", "argumento", "amber", "altitud", "agotado",
  "acontecimiento", "veterano", "soledad", "sermón", "secuestrador", "regular", "reemplazo", "lema",
  "introducir", "interpretar", "infectado", "guerrera", "fuertemente", "cruzada", "corrección", "cordón",
  "columbine", "cálido", "cadera", "brutal", "brecha", "atraído", "vínculo", "vagabundo",
  "transmite", "supón", "sincronizado", "rendir", "relato", "reconocido", "ramón", "patán",
  "paranoia", "oración", "nobel", "nasa", "inocencia", "implante", "ídolo", "hockey",
  "ficción", "elfo", "díaz", "cuota", "copiado", "confuso", "bus", "bristol",
  "boya", "apertura", "anular", "anfitrión", "tolerar", "tirada", "profeta", "ocupación",
  "novedad", "ninja", "mutación", "ms", "mentar", "madam", "ligeramente", "leña",
  "júpiter", "inesperado", "gorra", "femenino", "ele", "dorado", "donación", "discípulo",
  "diecisiete", "chistoso", "caviar", "categoría", "cajero", "brear", "balazo", "apartado",
  "agradecimiento", "activado", "ace", "trío", "trama", "templario", "sobredosis", "sake",
  "pujar", "martini", "manada", "legítimo", "hondo", "fiscalía", "despegar", "cuestionar",
  "colchón", "clásica", "cavidad", "calmado", "básico", "arrastrar", "yang", "tocino",
  "sobretodo", "repugnante", "quebrar", "proceder", "proa", "privados", "ofenda", "negociación",
  "grandote", "gabinete", "fruto", "forzar", "escuadra", "descartar", "cuántico", "cotton",
  "comprensión", "canasta", "bolo", "bailarín", "apuro", "afrontar", "ultra", "ton",
  "team", "suicidar", "secuestrado", "retorno", "residir", "pegue", "opuesto", "moisés",
  "matanza", "marrón", "lanzando", "intimidad", "gratitud", "excavación", "eléctrico", "disturbio",
  "décimo", "decena", "county", "corleone", "cooperar", "cereal", "cazado", "bombardeo",
  "bistec", "apunte", "actuado", "variedad", "vano", "tic", "refresco", "paradero",
  "odisea", "observado", "movido", "mostaza", "jurisdicción", "involucrar", "hermanito", "financiera",
  "familiarizado", "doña", "diablos", "creados", "creador", "constantino", "comunista", "compuesto",
  "coartada", "científica", "chicle", "cerradura", "cera", "burger", "anotar", "agregar",
  "vil", "vigilante", "troyano", "televisor", "refugiado", "posada", "pésimo", "nombrado",
  "necesitado", "monja", "molestado", "mérito", "manteca", "maduro", "luca", "libreta",
  "intervención", "funcionario", "esclava", "elevar", "directiva", "desesperación", "comportar", "compensar",
  "capitana", "burbuja", "bodega", "avaricia", "atrasado", "alba", "tradicional", "tac",
  "suéter", "secuestrar", "revelado", "respetado", "raramente", "precisión", "precaución", "panza",
  "norteamericano", "nocturno", "noción", "imperial", "hayes", "gaseosa", "frontal", "formado",
  "farsa", "estafa", "espartar", "empeorar", "diputado", "devoción", "destacamento", "convoy",
  "compuerta", "chequear", "buzón", "asaltar", "arrepentir", "apodo", "aislamiento", "adjunto",
  "abusar", "volador", "vainilla", "traslado", "terminación", "superado", "soda", "sato",
  "republicano", "reparto", "rellenar", "recogido", "peregrin", "participación", "obstrucción", "numeroso",
  "mocoso", "mexicano", "marla", "irónico", "interferir", "intenso", "hundir", "horizonte",
  "homo", "francotirador", "feroz", "exploración", "estimar", "espectro", "empleada", "empire",
  "domina", "cóctel", "carver", "cardenal", "azar", "autógrafo", "atentado", "arzobispo",
  "anima", "ajo", "vudú", "villano", "tributo", "temblar", "sao", "repasar",
  "reinado", "provocado", "pinche", "picar", "pervertido", "parlamento", "mongo", "mandíbula",
  "legado", "instructor", "generar", "enfermería", "consumar", "conceder", "clon", "cesta",
  "cedar", "bloqueado", "bitácora", "basurero", "aumentado", "aplastar", "androide", "aah",
  "viena", "tope", "suizo", "realeza", "noticiero", "maya", "marcial", "manchester",
  "interrogar", "intelectual", "hermanita", "halar", "galo", "exitoso", "existido", "evadir",
  "estanque", "entraña", "encubierto", "efectivamente", "disfrazado", "concreto", "clementina", "clavo",
  "chispa", "chester", "ampolla", "amabilidad", "yoda", "yanqui", "viajero", "valentía",
  "vagar", "universal", "terremoto", "tãº", "siervo", "saltado", "rotación", "reaccionar",
  "pulgar", "plomo", "pegaso", "pegados", "paisaje", "pagano", "ochenta", "niñito",
  "médula", "lamentar", "lamer", "jarra", "intestino", "intensidad", "fumado", "fabricar",
  "estreno", "establecido", "entrevistar", "ejecutado", "donante", "disputa", "diabetes", "despreciable",
  "desafortunado", "curado", "cuidadosamente", "constitución", "católico", "castigar", "campesino", "burdel",
  "brazalete", "banana", "avergonzar", "aula", "amén", "amargo", "ahorro", "ahogar",
  "aduana", "vergonzoso", "sustituto", "suspender", "suavemente", "sellar", "quebrado", "protesta",
  "promoción", "poste", "pillar", "paramédicos", "ordinario", "miligramo", "medicación", "mayormente",
  "maquinaria", "maletero", "independencia", "imitar", "extraterrestre", "experimentado", "estribor", "específicamente",
  "equivalente", "emisión", "emboscada", "crucial", "contactado", "chatarra", "blusa", "aumentando",
  "atardecer", "atar", "asociado", "amenazando", "ajuste", "vitamina", "veinticinco", "transferido",
  "tenso", "tacto", "puré", "procurador", "porche", "mozo", "manga", "locus",
  "inconveniente", "hip", "haleh", "gimnasia", "flaco", "exclusiva", "esquivar", "espléndido",
  "elevador", "decepcionado", "cuarentena", "crack", "chao", "carnada", "caminata", "blues",
  "bailado", "Atlanta", "arquitectura", "árabe", "vulnerable", "regar", "pulgada", "protesto",
  "pisar", "papeleo", "pacer", "orar", "operativo", "ofensiva", "monasterio", "masón",
  "malentendido", "Kaplan", "esponja", "entusiasmo", "droide", "dinamita", "difícilmente", "determinación",
  "desviar", "cuidadoso", "carroza", "captar", "calentar", "babor", "ausente", "arbusto",
  "ahorrado", "adrenalina", "violador", "vigilado", "tesis", "terapeuta", "subasta", "saldar",
  "puramente", "psicología", "porción", "pilotear", "orquesta", "mercenario", "marchado", "llanta",
  "internado", "ignorancia", "hostil", "guardería", "espiar", "dividido", "desesperadamente", "delgado",
  "continente", "comprobado", "comerciante", "Columbia", "colesterol", "centinela", "característico", "banca",
  "apocalipsis", "alférez", "verga", "transformación", "solicitado", "sentimental", "ripear", "recontar",
  "pausa", "patriota", "millonario", "lancha", "ladrillo", "laberinto", "intruso", "insolente",
  "inauguración", "iluminar", "gravemente", "gorro", "gata", "farmacia", "exponer", "estacionar",
  "entorno", "ensayar", "electrónico", "delantero", "comprador", "claridad", "carpa", "carnet",
  "calcular", "beta", "audio", "arsenal", "aparición", "adquirir", "aceptable", "trapo",
  "torturado", "ticket", "testificar", "terrestre", "royal", "proyectil", "pronunciar", "popa",
  "nuca", "navegación", "micro", "maníaco", "manar", "génesis", "fundamental", "funcionamiento",
  "estufa", "estropeado", "espuma", "eslabón", "equipamiento", "desprecio", "derrame", "cuadrado",
  "compartimiento", "cómic", "carruaje", "camilla", "caligrafía", "búfalo", "banquero", "automático",
  "atraco", "agresivo", "agitado", "abordo", "turbulencia", "suciedad", "soberano", "sensibilidad",
  "puntería", "psiquiátrico", "preservar", "pop", "pi", "pecador", "panqueque", "librería",
  "khan", "judicial", "informante", "huérfano", "financiero", "filo", "explicado", "editorial",
  "editora", "drogadicto", "digital", "descender", "demente", "coser", "condón", "chivo",
  "casamiento", "cancelado", "aspirar", "altar", "aislado", "accidentalmente", "tránsito", "sentenciado",
  "respetable", "rencor", "relleno", "provecho", "precrimen", "poseído", "pillado", "nativo",
  "mitología", "mezclado", "mendigo", "medallón", "mafioso", "limusina", "legendario", "implicado",
  "honestidad", "graduado", "exagerar", "estebar", "espectacular", "dramático", "dpto.", "detectado",
  "coñac", "comprometido", "colocado", "ceder", "carreta", "apretón", "apretado", "antro",
  "adelantado", "whiskey", "wai", "visitado", "usual", "taberna", "surgido", "sres.",
  "santificado", "remover", "recordado", "provincia", "optimista", "okey", "nalga", "milord",
  "mediado", "liquidar", "lector", "Interpol", "holograma", "heredar", "genéticamente", "fundador",
  "fotografiar", "evacuado", "estrecho", "enfadar", "donar", "cumbre", "consumo", "consentimiento",
  "concordar", "concha", "cebolla", "braga", "borrado", "bledo", "bici", "ballet",
  "atropellar", "asamblea", "apuñalar", "apoderar", "amuleto", "amplio", "alterado", "abdominal",
  "western", "voltear", "transformar", "todopoderoso", "talón", "sarcófago", "sangriento", "sacudir",
  "relativamente", "reconstrucción", "reclutar", "peón", "paranormal", "orientación", "ofrendar", "moretón",
  "mayordomo", "llanto", "inmortalidad", "himno", "hangar", "firmemente", "envidiar", "engendro",
  "emitir", "embarque", "dinastía", "dimensión", "dieciséis", "cultural", "coquetear", "campus",
  "caluroso", "Bagdad", "azafata", "atrevido", "anteojos", "administrar", "votante", "vegetal",
  "temible", "tampa", "simio", "severo", "secta", "resurrección", "ramo", "ración",
  "publicista", "proposición", "previo", "pólvora", "orfanato", "opio", "occidente", "nieta",
  "muslo", "lotería", "inmunidad", "imponer", "extracción", "éxtasis", "estadístico", "espionaje",
  "envenenado", "dulzura", "distinguido", "disminuir", "dictador", "destellar", "descortés", "década",
  "cultivo", "creada", "bulto", "bolsón", "besado", "bañera", "angustia", "aleta",
  "alcaide", "vacuna", "trasladado", "tibio", "taha", "sueco", "sudeste", "sellado",
  "sádico", "rodaje", "retrete", "realista", "púrpura", "picado", "pescador", "perfección",
  "panorama", "panda", "nuez", "noroeste", "nevada", "mentalidad", "macedonio", "longitud",
  "ingle", "idéntico", "estatura", "estante", "estacionado", "deriva", "deportivo", "cultivar",
  "convento", "conmoción", "cobre", "circulación", "celebridad", "carnicero", "canadiense", "Bretaña",
  "atún", "arrogancia", "árbitro", "vector", "señalar", "sella", "recluta", "psíquico",
  "prototipo", "propulsor", "pezón", "mapache", "manicomio", "lmpiar", "intuición", "interponer",
  "inmortal", "ingenioso", "honorar", "fusil", "frustrado", "fiar", "financiar", "escupir",
  "emocionado", "distante", "decepción", "decano", "composición", "combinar", "babilonio", "arrodillar",
  "armonía", "anomalía", "amnesia", "alucinación", "alimentación", "aislar", "acuario", "virginidad",
  "umbral", "turco", "tarifa", "suburbio", "silencioso", "saborear", "ro", "repentinamente",
  "renunciado", "rampa", "radiografía", "pionero", "persa", "oriental", "neumático", "mero",
  "mayonesa", "maneje", "magnético", "latido", "infiltrado", "gil", "gelatina", "fresno",
  "fabricante", "emocionalmente", "elevado", "electro", "densidad", "demolición", "demencia", "consideración",
  "carril", "cal", "balde", "balcón", "anormal", "agarrado", "acordado", "tristemente",
  "tregua", "tranquilidad", "toar", "tacón", "spray", "siquiatra", "silo", "sensacional",
  "Salomón", "rehacer", "reducción", "recta", "receptor", "quejar", "precisar", "posterior",
  "podrido", "peluca", "peli", "omega", "merecido", "mentalmente", "maldecir", "lisiar",
  "laguna", "investigado", "ignorante", "humedad", "generosidad", "galáctico", "foso", "fosa",
  "feto", "fallecido", "excursión", "defendido", "decencia", "debidamente", "cosquilla", "concentrado",
  "comodidad", "chile", "celebración", "casero", "característica", "cabalgar", "bufón", "brutalidad",
  "bando", "asombrar", "antepasado", "alquilado", "alergia", "aleluya", "vómito", "tolerancia",
  "tarro", "senda", "satanás", "resonancia", "previsto", "prescindir", "preciado", "pimienta",
  "pertenencia", "perseguido", "peludo", "ofendido", "noveno", "noreste", "niñez", "Merlín",
  "manto", "magdalena", "maese", "lodo", "localización", "limpiado", "liderazgo", "igualdad",
  "homenaje", "grabadora", "fundido", "frenar", "flexible", "favela", "expuesto", "ente",
  "enigma", "enfermar", "encendedor", "encadenado", "elemental", "distribuidor", "detonar", "crueldad",
  "consultar", "cónsul", "congelar", "comodoro", "chulo", "caldera", "buró", "batear",
  "aura", "atorado", "apostado", "anticipo", "antibiótico", "anti", "andén", "visible",
  "virrey", "torturar", "tiniebla", "tendido", "talentoso", "suegra", "sudar", "sor",
  "salino", "retener", "residuo", "rehabilitación", "reanudar", "rasgo", "radical", "psicológico",
  "proteína", "periodismo", "percibir", "pediatría", "pedacito", "parce", "paloma", "ofensa",
  "némesis", "narcótico", "merodear", "mediano", "manager", "luto", "ligar", "lesbiana",
  "iraquí", "interrogatorio", "interpretación", "fracción", "finar", "específico", "entretenimiento", "convencdo",
  "contención", "conserje", "confundir", "complot", "clavar", "che", "bocado", "boa",
  "baseball", "arrasar", "aorta", "ancho", "aleación", "adopción", "Venecia", "veinticuatro",
  "vanidad", "Valium", "titar", "sutil", "simulacro", "semen", "robado", "reservar",
  "reproducción", "punción", "plutonio", "pergamino", "paranoico", "parabrisas", "pálido", "padrastro",
  "padecer", "modus", "medieval", "madrugada", "landó", "ironía", "intervenir", "inspirar",
  "inodoro", "iniciativa", "infinito", "hongo", "grieta", "fluir", "ferrocarril", "fenomenal",
  "encarcelado", "embarazoso", "diarrea", "desempleo", "ciclón", "crudo", "cresta", "constar",
  "comprometida", "compatriota", "cintura", "camarón", "calculado", "brote", "barriga", "apurado",
  "agudo", "acostumbrar", "zurdo", "versículo", "Valentina", "universitario", "tutor", "trepar",
  "títere", "tipa", "temblor", "Tailandia", "remolque", "reja", "regalado", "recomendación",
  "razonar", "rapidez", "proyección", "penetrar", "patinar", "oposición", "natal", "nana",
  "miga", "mártir", "margarita", "Maldonado", "limitado", "Irán", "infiel", "humillación",
  "húmedo", "gozar", "galán", "fumador", "dialecto", "desvío", "creciente", "cortés",
  "coordinación", "completado", "Colombia", "cimiento", "castaño", "cantinero", "Barbie", "bah",
  "atropellado", "ansiedad", "alzar", "alérgica", "albergue", "acondicionado", "aborto", "vulcano",
  "votación", "violeta", "vibración", "trinchera", "trescientos", "trazar", "transbordador", "tazón",
  "taladro", "táctico", "subestimado", "soportado", "sinfonía", "simular", "rosado", "renovar",
  "reducido", "recobrar", "recinto", "proveer", "propaganda", "prohibir", "plancha", "perforar",
  "paralelar", "mortalidad", "malditamente", "invencible", "íntimo", "incisión", "hippy", "helada",
  "hedor", "freír", "Filadelfia", "extremidad", "expectativa", "escalón", "empresario", "edema",
  "discutido", "cuchilla", "creatividad", "contribución", "contratista", "conducido", "combinado", "champagne",
  "casita", "calavera", "batir", "averiguado", "auxiliar", "audaz", "atravesado", "aluminio",
  "alce", "agonía", "adoptar", "activación", "voltio", "verbal", "vals", "tapar",
  "tamar", "supervisión", "status", "robótica", "retomar", "respondido", "repleto", "puñetazo",
  "púa", "presenciar", "prejuicio", "parálisis", "oponer", "olido", "neutral", "mezclar",
  "jaba", "inmigración", "impostor", "idiotez", "hurra", "grato", "facilitar", "exhausto",
  "exclusivamente", "evitado", "destructor", "desarme", "dental", "dedicación", "costero", "correctamente",
  "corazonada", "contemplar", "consolar", "confidencial", "condicional", "cólera", "cocinado", "ca",
  "blindado", "arrancado", "amnistía", "amigable", "Afrodita", "adaptar", "acelerador", "vencdo",
  "transferir", "ternera", "temido", "supervisar", "sofisticado", "salado", "retardado", "rasguño",
  "ranger", "pradera", "practicado", "póquer", "póker", "pío", "oráculo", "navío",
  "náusea", "mutuamente", "minero", "luche", "limpiador", "lima", "interrogado", "insoportable",
  "inmune", "ingenio", "infame", "igualar", "histórico", "hallazgo", "gruñón", "fósforo",
  "finca", "ficus", "epa", "durmiente", "diabólico", "desventaja", "desarmar", "deletrear",
  "dardo", "criterio", "compartido", "celeste", "castrar", "carpintero", "carnaval", "carecer",
  "Baltimore", "argentino", "apuntado", "aprobado", "aparentar", "anónimo", "anestesia", "ajá",
  "africano", "aerolínea", "vocabulario", "visibilidad", "virtualmente", "vinagre", "ubicar", "tos",
  "tickets", "tercio", "suboficial", "soborno", "sobornar", "sen", "reparte", "renacimiento",
  "reclamo", "realización", "preparativo", "potro", "posponer", "pistolero", "pintado", "peculiar",
  "paja", "osar", "nitrógeno", "mula", "monto", "molécula", "Jorge", "insensible",
  "industrial", "indiano", "incendiar", "graduar", "glóbulo", "Gestapo", "gemela", "excitar",
  "excesivo", "evangelio", "envejecer", "enseñanza", "eclipse", "DVD", "discreción", "dique",
  "dilema", "dieciocho", "correspondencia", "convicto", "contracción", "consejera", "competente", "cerda",
  "celia", "caña", "calcio", "bioquímico", "alucinar", "buey", "útero", "tirano",
  "tejado", "sólido", "sobrio", "seña", "sangrado", "salvavidas", "reprobar", "reportado",
  "relámpago", "pulga", "perpetuo", "pelvis", "patience", "Oregón", "obstáculo", "moro",
  "mesero", "masculino", "manejado", "manantial", "karate", "jirachi", "Jamaica", "inversor",
  "inmoral", "inmigrante", "infante", "indicación", "imán", "goteo", "gigantesco", "gallo",
  "Fran", "fénix", "evaluar", "estándar", "equipado", "entretener", "enloquecer", "eminencia",
  "ejercer", "eje", "diverso", "desacuerdo", "definitivo", "cráter", "corrido", "constituir",
  "concedido", "cemento", "castor", "capataz", "bondadoso", "baba", "aventón", "atracar",
  "apiadar", "Amsterdam", "amablemente", "alteración", "allanamiento", "Alabama", "admirable", "acercamiento",
  "trastorno", "tomate", "suposición", "succión", "seminario", "sapo", "sacerdotisa", "rodeo",
  "respiratorio", "resaca", "puñalada", "perversión", "Patroclo", "Pasadena", "oprimir", "odiado",
  "notable", "mostrador", "maligno", "loción", "llevado", "lero", "leno", "laceración",
  "jeans", "jarabe", "jab", "Israel", "instalado", "inspeccionar", "incursión", "huido",
  "horriblemente", "histeria", "harina", "halagar", "genético", "fraile", "folleto", "faraón",
  "escombro", "encarar", "disminuido", "detonación", "despega", "desactivo", "delirio", "contestador",
  "contaminación", "concejal", "compensación", "cobertizo", "citar", "choza", "carguero", "Bronx",
  "aro", "apto", "alfiler", "alboroto", "ajustado", "aguantado", "adversario", "adelentar",
  "adaptado", "verdura", "Utah", "suprimir", "súbdito", "subdedicado", "socialmente", "señuelo",
  "sedante", "rebaño", "racional", "rabo", "psiquiatría", "psicólogo", "primitivo", "presa",
  "pose", "ponche", "pino", "parcialmente", "pantera", "nadador", "muscular", "manuscrito",
  "lugarteniente", "lavandería", "lateral", "lapso", "lamentable", "justar", "irónicamente", "intacto",
  "inestable", "homicida", "hematoma", "fogata", "enzima", "egipcio", "diplomático", "deshecho",
  "derramar", "denso", "delegación", "culpabilidad", "cuerdo", "corral", "concejo", "colón",
  "ceja", "autorizar", "arrastrado", "apasionado", "ansiar", "amazona", "adquisición", "adán",
  "votado", "vocación", "vigésimo", "vicio", "tumbado", "tropezar", "tragado", "superficial",
  "sobras", "seducir", "santidad", "rompehuesos", "robotic", "reptil", "representación", "repentino",
  "reparación", "recaudar", "presidencia", "predicador", "práctico", "popularidad", "pony", "pisado",
  "pija", "peleador", "Oxford", "mármol", "manguera", "lombriz", "Jerusalén", "inspirado",
  "inmersión", "inhalador", "hoguera", "hematocrito", "grueso", "fragata", "fijamente", "felizmente",
  "faltado", "examinado", "estéreo", "estela", "escorpión", "drenaje", "deshonra", "descaro",
  "currículum", "cucaracha", "credibilidad", "corporal", "constelación", "chips", "chequeo", "casillero",
  "cariñoso", "carbono", "camuflaje", "buscado", "búnker", "bronceado", "atómico", "ascender",
  "arroyo", "aparcamiento", "ametralladora", "acertijo", "vallar", "trigo", "traumatismo", "tracción",
  "tornillo", "topar", "tinto", "superintendente", "sobrecarga", "sillón", "sastre", "saliva",
  "recolectar", "presumir", "prefecto", "perforación", "penetración", "párrafo", "orificio", "oral",
  "olfato", "Nilo", "moreno", "moco", "masajista", "jugoso", "inyectar", "ingrediente",
  "impaciente", "idear", "heil", "hanzo", "guarnición", "glucosa", "gitano", "garage",
  "funda", "formidable", "fideo", "festejar", "facilidad", "extrañamente", "excusar", "excremento",
  "excavar", "espécimen", "especializar", "esgrima", "envenenar", "entretanto", "entendimiento", "elegancia",
  "educar", "distorsión", "desmayar", "descuidado", "deliberadamente", "craso", "convocar", "contribuir",
  "closet", "chantaje", "calabozo", "cagado", "Brasil", "benefactor", "bañado", "atleta",
  "aniquilar", "amarrado", "almacenar", "acompañado", "aburrir", "yeso", "virar", "vasto",
  "trucha", "tiranía", "rugir", "rondar", "renal", "regional", "reclutado", "recipiente",
  "radiología", "radiante", "publicado", "prefijo", "pillo", "perdonado", "peine", "patraña",
  "parásito", "nova", "milenio", "mesera", "mentón", "manifestación", "Madrid", "jabalí",
  "inclinar", "hobby", "hidrógeno", "forjado", "etc.", "estatus", "establecimiento", "especia",
  "emprender", "emparedado", "domicilio", "devoto", "descuido", "desactivado", "demo", "decoración",
  "cosquilleo", "comparación", "cenicienta", "casualmente", "caño", "calefacción", "bypass", "bordar",
  "biológico", "biología", "bikini", "autodestrucción", "asno", "aplastado", "anticipación", "anochecer",
  "anatomía", "aldeano", "ahogado", "advertido", "abrochar", "vello", "totalidad", "torcer",
  "temerario", "subterráneo", "sabueso", "resfriado", "resbalar", "rentar", "redondo", "Redmond",
  "redada", "pureza", "presidencial", "prenda", "potencialmente", "posar", "porrista", "pinza",
  "partidario", "onza", "nicotina", "nevar", "mujeriego", "mineral", "menta", "mejilla",
  "mateo", "malestar", "latino", "intersección", "influir", "humillado", "holanda", "gruta",
  "formal", "finanza", "filósofo", "fachada", "estricto", "erección", "directorio", "desmayo",
  "coronación", "complacido", "colmillo", "codicia", "civilizado", "chapa", "catedral", "casual",
  "bufete", "buceo", "brujo", "benjamín", "bacteria", "asombro", "arribar", "arrepentido",
  "arre", "aproximación", "apenado", "adamar", "acercado", "vórtice", "vip", "ventanilla",
  "tropical", "tremendamente", "transformado", "soltado", "sinapsis", "sensual", "secretamente", "rotura",
  "reparado", "preparatorio", "predicción", "pool", "políticamente", "persuadir", "paralizado", "óseo",
  "obediencia", "norcoreano", "motocicleta", "mojar", "moción", "Mississippi", "meteoro", "may day",
  "mango", "liderar", "libremente", "invadido", "insulta", "incumbir", "hundido", "hormona",
  "hércules", "genocidio", "galón", "feiiz", "expulsar", "establo", "envejecido", "enmendar",
  "doctorado", "divinidad", "devastado", "desecho", "descendencia", "decreto", "decorado", "cripta",
  "conjuro", "condenar", "comportado", "clasificado", "circular", "cerro", "candidata", "bronce",
  "barraca", "baraja", "ático", "Astérix", "asistenta", "arcilla", "aneurisma", "ambicioso",
  "aflojar", "acompañante", "acampar", "traducir", "traba", "terco", "soviético", "solemnemente",
  "rienda", "retornar", "resucitar", "reforma", "recluto", "proclama", "primar", "plegaria",
  "perverso", "pellejo", "palito", "orquídea", "originalmente", "motivación", "moralidad", "localizador",
  "limar", "lanzada", "invernadero", "intrusión", "integración", "infinitamente", "infernal", "improbable",
  "implacable", "impecable", "hostia", "hélice", "heladero", "gráfico", "gaje", "etcétera",
  "estallido", "enteramente", "empujado", "emplear", "eficiencia", "duquesa", "dopamina", "documentación",
  "doctrina", "diploma", "desviado", "desviación", "derretir", "derramamiento", "delegado", "corrupto",
  "corcel", "consultorio", "comunismo", "compadre", "clemencia", "cerrojo", "cebo", "cantina",
  "cañería", "Cairo", "Bangkok", "atuendo", "atentamente", "anunciado", "alga", "alcohólico",
  "agrado", "agitar", "afán", "yen", "vertical", "vertebral", "ventilación", "transacción",
  "testículo", "ternura", "Tennessee", "supresión", "sorprendentemente", "sonoro", "satán", "salina",
  "rezado", "reservación", "relacionar", "proyectar", "proverbio", "pizarra", "perturbado", "pascua",
  "pasatiempo", "ocultado", "mutuo", "morada", "Milán", "Littleton", "letal", "jalar",
  "irrumpir", "interrupción", "insertar", "inquisición", "ingenuo", "indefenso", "impulsor", "imprimir",
  "ilustre", "ignorado", "gentileza", "fidelidad", "fa", "excepcional", "esperma", "escultura",
  "envenenamiento", "enfrentado", "empaque", "destreza", "desplegar", "desempeño", "demócrata", "crash",
  "coyote", "concluir", "comentar", "coleccionar", "chacal", "centenar", "caspasian", "carita",
  "capricho", "cáliz", "cagada", "botiquín", "blando", "biopsia", "barrer", "bacón",
  "automáticamente", "aspirina", "asar", "apreciado", "apelación", "animado", "Alejandría", "Albania",
  "Alaska", "afeitar", "aeronave", "adquirido", "adorado", "acontecer", "Winchester", "valorar",
  "tifón", "Suecia", "sucesor", "spa", "soprano", "simbolizar", "sexualidad", "segmento",
  "saturno", "sándwiches", "retorcido", "remotamente", "referente", "progresado", "prior", "prieto",
  "presionado", "preferencia", "poblado", "plenamente", "ozono", "orgasmo", "mosquito", "mensual",
  "ligado", "latitud", "insulina", "insinuar", "horrendo", "Hoover", "hipótesis", "híbrido",
  "hazaña", "habitualmente", "guineo", "ganso", "frecuentemente", "fraternidad", "forastero", "fascinar",
  "evolucionar", "estuche", "esteroide", "envolver", "enredo", "encubrir", "encore", "eludir",
  "ejecutiva", "dúo", "distracción", "diccionario", "detonador", "criticar", "coral", "consumido",
  "concuerdo", "comarca", "clemente", "clavado", "cláusula", "chusma", "cervical", "CD",
  "Caspio", "cajita", "cafeína", "bolígrafo", "bocina", "bisturí", "bajada", "ayuntamiento",
  "aspiradora", "ascendido", "arrebato", "anhelar", "alfil", "vicioso", "vejiga", "tritio",
  "topado", "terraza", "tenista", "supermercado", "Sión", "Singapur", "servilleta", "rejilla",
  "procesar", "previa", "preferible", "Praga", "porte", "Pompeyo", "Polonia", "polar",
  "polaco", "plantado", "panadería", "neblina", "modificar", "metete", "metáfora", "marioneta",
  "marina", "manchado", "malta", "Maine", "locamente", "limosna", "lámina", "labial",
  "juvenil", "Islandia", "irracional", "interestatal", "inexplicable", "incrementar", "impedido", "hectárea",
  "gótico", "fulano", "fango", "falto", "falsificar", "extorsión", "europeo", "esquizofrenia",
  "escaneo", "enormemente", "embrujar", "descargado", "derribado", "defectuoso", "curry", "cúpula",
  "coordinar", "convincente", "convertible", "contribuyente", "consumir", "concederé", "compadecer", "cisterna",
  "ciao", "cesto", "carnicería", "brujería", "bromista", "Brighton", "balsa", "aviación",
  "avda.", "aterrizado", "astronave", "astilla", "aparente", "amoroso", "aguijón", "admiración",
  "zanja", "yakuza", "Turquía", "túnica", "triunfar", "toxina", "tirón", "subestimar",
  "Siria", "serena", "sarcasmo", "runa", "remera", "remar", "rehusar", "regulación",
  "recurrir", "recargar", "razonamiento", "rabioso", "protestar", "proporción", "prestigio", "pocilga",
  "Persia", "penoso", "parrilla", "ofensivo", "nochebuena", "neumonía", "necio", "mordedura",
  "molecular", "modesto", "metálico", "mecha", "mazo", "Marruecos", "maratón", "malgastar",
  "levar", "lechuga", "lasaña", "inestabilidad", "he", "gradualmente", "género", "garza",
  "Frankenstein", "franja", "foco", "filmación", "fatiga", "facial", "excitado", "estafador",
  "estadía", "espeluznante", "esencialmente", "entusiasmado", "ejemplar", "eficiente", "diálogo", "descubierta",
  "desconocer", "derechazo", "cundir", "craneal", "costal", "convencional", "compartimento", "citación",
  "célebre", "caseta", "bucear", "atrocidad", "asiático", "apagón", "adorador", "acorde",
  "vocero", "vigor", "vayáis", "vanguardia", "valiosos", "usabas", "tripulantes", "traumas",
  "transportador", "transcurso", "tornar", "titanio", "teóricamente", "someter", "soleado", "sistólico",
  "sensato", "seductor", "rito", "rizar", "revelación", "reconocerlo", "recogida", "procesamiento",
  "prematuro", "pepinillo", "penique", "penal", "ordenanza", "odioso", "obesidad", "negligencia",
  "negación", "napalm", "manipulación", "manía", "malinterpretar", "madriguera", "llevad", "liza",
  "liebre", "intubación", "intelecto", "inmobiliaria", "incomodar", "inapropiado", "holandés", "histérico",
  "garfio", "fabricación", "expulsión", "estornudo", "estimulante", "Estambul", "escasez", "enganchado",
  "enfriar", "dorar", "distraer", "directos", "detectando", "destroza", "deshonrado", "deseará",
  "derrumbar", "deprimente", "defensivo", "coraza", "copiloto", "continuidad", "considerable", "Congo",
  "conformar", "complicación", "colmo", "calificado", "baterista", "bañar", "bachillerato", "avería",
  "artístico", "apenar", "anuario", "anticipado", "anal", "álamo", "afirmación", "adorno",
  "virtual", "vasija", "vascular", "variación", "úlcera", "trazado", "travieso", "traductor",
  "sustento", "susceptible", "severamente", "secar", "sanar", "resistente", "requisito", "representado",
  "reo", "regresivo", "reglamento", "recreo", "proveniente", "proporcionar", "precinto", "pinocho",
  "persistente", "penicilina", "pelusa", "ojeada", "ocaso", "nobleza", "muchedumbre", "mortero",
  "molde", "merienda", "mentirosos", "mediocre", "mariana", "maravillosamente", "maquinas", "magnate",
  "madrastra", "mach", "lomo", "llegarían", "levantaré", "lavarse", "langostas", "ladrar",
  "krypton", "ketchup", "junté", "juno", "jornada", "jalea", "jacuzzi", "intravenosa",
  "intoxicación", "interrogaron", "insuficiencia", "indigno", "inaceptable", "húngaro", "higiene", "gritaré",
  "gritado", "grama", "goles", "glándulas", "gángster", "ganaban", "fusiles", "fumaba",
  "frustración", "fria", "francesas", "flojo", "favorece", "farsante", "explotará", "existiera",
  "estresado", "estrangulado", "estofado", "españoles", "escucharé", "escribirán", "esclavitud", "entenderé",
  "ensuciar", "engañarte", "encubierta", "encomendamos", "ecografía", "divorciado", "distraído", "diantres",
  "devuelven", "destrozada", "desplazamiento", "despidan", "desiertos", "desenterrar", "desata", "desalojen",
  "dénos", "deciros", "dártelo", "cuéntamelo", "cúbranse", "cruzados", "creativo", "coste",
  "corrida", "convulsiones", "conviertan", "convencerte", "continuas", "contexto", "contemos", "consiguiente",
  "conoceremos", "confesiones", "comunión", "comprare", "coeficiente", "cochino", "cleitos", "chupo",
  "chuletas", "chucha", "ceti", "cerremos", "cerraremos", "casaras", "cansas", "campeona",
  "calificaciones", "caeré", "burlan", "budín", "brutalmente", "bourbon", "borrón", "bits",
  "bisabuelo", "bazo", "bastoche", "barin", "bajito", "autores", "aumentaron", "atroz",
  "atravesé", "atestiguar", "asiste", "asesinas", "arrancaron", "arrancan", "arme", "aprueba",
  "aproximan", "apreté", "apoderó", "aplicaciones", "apariciones", "apago", "anfitriona", "ampliar",
  "amplia", "almorzamos", "alejense", "aldeas", "ahogando", "agradaba", "admisión", "admira",
  "activas", "acostumbrarse", "acompañara", "aceptaba", "absurda", "abrirla", "abrazos", "abarca",
  "volveran", "visitaba", "vikingos", "vigilarlo", "viéndolo", "vestimenta", "vendimos", "vayase",
  "uvas", "utilidad", "utilicen", "usarse", "urbana", "uniré", "turbo", "turbina",
  "trailer", "tostadora", "tiemblo", "terrestres", "tentado", "tendriamos", "temporalmente", "tabletas",
  "sustituir", "suspiro", "supuestos", "supervivientes", "sostenido", "sinceros", "sinceridad", "serviste",
  "separó", "sentia", "sabríamos", "rosquillas", "rogamos", "rima", "rieron", "riéndose",
  "rie", "ría", "revertir", "retaguardia", "resume", "resuelven", "respondiendo", "responderán",
  "respaldo", "resistirá", "repetiré", "renunciaste", "rendirme", "relajado", "reían", "registraron",
  "reforzar", "recuperando", "recuéstate", "recrear", "recogemos", "recibiremos", "recados", "ramada",
  "radiografías", "quítateme", "quítatelo", "quiebra", "quererme", "pueblito", "provocaron", "problemita",
  "primitiva", "preséntese", "precisan", "portón", "porra", "poniéndome", "planearon", "pinchó",
  "pianista", "permitiendo", "percibí", "peleaban", "patrimonio", "pateare", "pateado", "pasame",
  "pareciendo", "parecéis", "paradoja", "pandillero", "panamá", "paine", "pagarían", "ostras",
  "orleáns", "organizo", "ordenaré", "ordenada", "opresión", "olvidarán", "olvidara", "ocasionalmente",
  "obtendremos", "obsesionados", "noruegos", "necesitabamos", "mostrarse", "morían", "mordidas", "montada",
  "monde", "mola", "modificados", "modestia", "micropunto", "métase", "mesías", "memorizar",
  "manuales", "mantuvimos", "mandes", "mandaran", "magistrado", "mágicos", "luchaba", "llamaran",
  "lidocaína", "liberarme", "leyeron", "lechero", "largarse", "lanzan", "lanchas", "joderme",
  "iqué", "inventamos", "intervalo", "instaló", "infelices", "inclinación", "importaria", "identificados",
  "humildad", "hipócrita", "hambrienta", "hala", "gurú", "grietas", "gobernado", "ghetto",
  "genitales", "gaste", "ganga", "fumaste", "fulana", "franqueza", "formo", "finjas",
  "famosas", "fallaron", "express", "expresado", "exorcismo", "existo", "excesiva", "evacuando",
  "europea", "estacioné", "esquiar", "escuchara", "entregaste", "entregando", "entregan", "entierra",
  "enfureció", "encontraban", "encantados", "enamorando", "elementales", "electrones", "échalo", "dramática",
  "distribuir", "discriminación", "dinámica", "detenerla", "destruirán", "despiértate", "despiden", "despiadado",
  "describa", "desaparecerán", "desafiante", "demosle", "demoler", "declararon", "decidida", "decepcionar",
  "dance", "daña", "curó", "cuñada", "cubanos", "cubano", "cruzas", "creíble",
  "creadores", "correctas", "corramos", "contrólate", "continuamente", "contestaste", "conquistado", "conocerán",
  "congelando", "confundiendo", "conecte", "condenó", "compitiendo", "comparta", "cocacola", "clubs",
  "chilena", "casinos", "casaron", "capto", "cansaste", "camines", "calmarme", "callados",
  "calambre", "caerme", "cadete", "buenísimo", "bribón", "bollos", "beneficia", "barbilla",
  "barbacoa", "bájense", "bajarme", "avisarles", "avergüences", "auténticos", "aurora", "augusto",
  "atrapas", "atacaré", "asumió", "asesores", "ascensores", "arruinan", "arrojé", "arriesgo",
  "arranquen", "aprietes", "apareciera", "apagando", "animadora", "anduve", "amores", "amenazan",
  "agota", "agarralo", "adoptado", "acostaré", "aconseja", "abundante", "abrirán", "yacía",
  "volarte", "visitarlo", "vietnamitas", "vendremos", "venado", "variar", "vaina", "truenos",
  "trillón", "traicionaron", "traicionan", "tragedias", "traficando", "tráelos", "tocaremos", "tocarás",
  "tiraban", "tardaría", "tápate", "tambores", "sutura", "supuso", "suplente", "superan",
  "sufrimientos", "sueltame", "subtitulador", "sírveme", "sermones", "seriedad", "separen", "semejantes",
  "seguirías", "rumorea", "revisan", "reunieron", "retrasar", "retiraron", "reservada", "relevo",
  "registramos", "redonda", "recuperen", "rector", "reconsiderar", "recibio", "recepcionista", "rebanada",
  "ratito", "quepa", "proteges", "protegerlos", "protegerá", "príncipes", "preséntense", "presentaremos",
  "prendido", "preliminar", "prejuicios", "preguntarán", "prefiera", "ponerles", "pociones", "pittsburgh",
  "pitón", "pipí", "pilotar", "pesadas", "permití", "pensáis", "pegará", "pegajoso",
  "patrullando", "patente", "patee", "patearle", "pásate", "partirle", "pararte", "pandilleros",
  "palmas", "pagues", "operado", "ofende", "odiseo", "ocupé", "ocupate", "obstruye",
  "observan", "obedezca", "norteamérica", "niegue", "negando", "nápoles", "mutaciones", "muchachito",
  "motín", "moralmente", "morado", "metedle", "mermelada", "marcharé", "manojo", "manejaré",
  "manejamos", "luciendo", "llanura", "llamáis", "líquidos", "limpiarme", "latina", "látigo",
  "largarme", "juran", "jugadas", "inyecciones", "involucró", "involucrada", "inventor", "invadió",
  "intriga", "interrumpimos", "interrumpas", "interrumpa", "interrogantes", "instancia", "inquilino", "inminente",
  "inicien", "iniciado", "incorrecto", "huracanes", "húmeda", "hocico", "históricamente", "herodes",
  "háblanos", "habíais", "guiso", "guárdame", "grabaciones", "gaseosas", "fueramos", "fracasa",
  "flote", "firmando", "fingí", "finalizar", "filetes", "fijación", "fallan", "facción",
  "extremistas", "extrañe", "externa", "exilio", "estuviesen", "estubo", "estímulo", "estatales",
  "estándares", "esperarás", "escoltas", "escalofriante", "envíale", "entablar", "enseñaremos", "ensayando",
  "encontrarían", "encargate", "encaje", "emplea", "elite", "educada", "dudes", "doren",
  "domador", "dividiremos", "dispone", "dispararemos", "discoteca", "dirigí", "dinamarca", "dicta",
  "devine", "deten", "despediste", "deshaga", "descubriré", "descubrirá", "descansan", "déjele",
  "dándose", "cuidarlo", "cuestionando", "cuéntenos", "cortaremos", "cortadas", "corrían", "copio",
  "cool", "convertiremos", "convertimos", "consumiendo", "consiguio", "considerados", "confundas", "confiable",
  "conciertos", "concepción", "compartiremos", "comenta", "coloqué", "coje", "cobija", "chupe",
  "chili", "chequeando", "cenaré", "cataratas", "caparazón", "calmo", "cagaste", "caerte",
  "burlándose", "brillaba", "boxear", "bloqueen", "biológica", "besamos", "balística", "atropina",
  "até", "asustaba", "asignaron", "aseguraron", "arrancando", "ardor", "arden", "apéndice",
  "apagué", "amarrar", "amarás", "alcohólicos", "ajusten", "agregado", "adornada", "adorables",
  "adicionales", "acusas", "acertado", "abrirme", "abrázame", "abono", "zumbido", "wisconsin",
  "vizconde", "viese", "viajaremos", "venderla", "vencerme", "valora", "vajilla", "tribunales",
  "trátalo", "tranquilamente", "tramposo", "trabajaras", "torso", "tallas", "sureste", "suponen",
  "supiéramos", "superó", "superioridad", "sueltan", "suegro", "suavidad", "sras", "sostenlo",
  "sometido", "soltarlo", "soltamos", "solicitudes", "solicitamos", "sodio", "socia", "sobreviven",
  "sobran", "siniestro", "simpatía", "seúl", "señorito", "segundas", "secuestran", "saltas",
  "salones", "sabores", "rompiera", "romperse", "riña", "revolucionario", "reverencia", "retírese",
  "resultaba", "resplandor", "reinará", "reinar", "reflexión", "refiriendo", "recorrí", "recital",
  "recibos", "rápidas", "ráfaga", "purificar", "prométame", "prohibidas", "probaron", "prioridades",
  "preguntarás", "prefirió", "portaré", "pondrías", "platino", "platillo", "planificación", "pintan",
  "piénsenlo", "pétalos", "pescados", "pertenecemos", "permitía", "perciben", "pelirroja", "partiría",
  "parecerte", "óyeme", "orgánico", "oportuno", "oponentes", "olvidaremos", "oleada", "ojiva",
  "ofreciste", "oda", "océanos", "obteniendo", "obligan", "nombraron", "nombramiento", "negativas",
  "nacionalidad", "nacionales", "muéstrenme", "mostrarán", "mirará", "millar", "mienta", "maternidad",
  "materna", "materias", "mataban", "mascarilla", "marcados", "manténgame", "manchaste", "madurez",
  "macarrones", "localicé", "lntenté", "llené", "llámenos", "ligada", "leopardo", "leerme",
  "leerle", "lavabo", "ladrona", "korea", "jugarás", "judios", "jerga", "interrogue",
  "inténtelo", "instantáneamente", "inmigrantes", "inicie", "imperios", "ilimitado", "historiadores", "hechicera",
  "haciéndonos", "hacés", "grandiosos", "gozo", "fusibles", "fumé", "fotógrafos", "fotografiando",
  "firmarme", "fingía", "financia", "fibrilación", "fémur", "fastidia", "fascista", "extrañado",
  "extensa", "exprimir", "expone", "explotado", "explicamos", "experimental", "exclusivo", "estudian",
  "estropea", "estalla", "espinal", "escupiendo", "escribio", "esclusa", "escapas", "epinefrina",
  "enviemos", "entregarme", "enseñanzas", "enoje", "energías", "encierren", "enamora", "empujón",
  "emocionales", "embarcación", "embajadores", "eligiendo", "elegiría", "ejercitar", "ejemplos", "efectivos",
  "ecuación", "económica", "divierto", "divertiremos", "distinción", "disfunción", "diplomática", "dijese",
  "diariamente", "desprende", "despiertes", "despidieran", "despertarás", "desliza", "desearte", "descompuso",
  "descarado", "derribó", "demandante", "demandando", "delató", "defunción", "deflectores", "defienden",
  "defendió", "defenderé", "debida", "culpen", "cuídala", "cuidador", "cuentame", "cubría",
  "cúbrete", "cubeta", "cruzaste", "cristianismo", "crezcan", "coyotes", "copo", "convertía",
  "convenciones", "contusiones", "contestan", "contare", "contaminando", "consta", "conserven", "congeló",
  "confirmada", "confiesa", "confie", "confesado", "comunicarnos", "comportan", "compleja", "competición",
  "compensa", "comienzos", "combatiendo", "cocinaré", "cmdte", "ciudadana", "cirujana", "cilindros",
  "chiquillo", "celebrarlo", "caverna", "caribe", "cargué", "captado", "campeonatos", "camaras",
  "callejero", "caifás", "cabecera", "cabalgando", "buscapé", "bulevar", "budista", "borramos",
  "bombón", "bendecido", "ayúdale", "avena", "automática", "atraviesan", "atraparán", "aterrorizado",
  "atendió", "atenderá", "atenas", "arrojaste", "arrastra", "arrancarme", "arrancarle", "ardillas",
  "apuñalaron", "apresúrese", "aplausos", "apagarlo", "antigüedades", "anotado", "angelito", "alterada",
  "alameda", "ahogo", "agradecerme", "admiradora", "adelántate", "acosando", "acorazado", "accesorios",
  "aburres", "abrazando", "zar", "wimbledon", "vómitos", "vigilo", "viejita", "viajaron",
  "vengador", "velar", "vandalismo", "valija", "válido", "usadas", "tuvieses", "tribuno",
  "tranquilas", "tráigalo", "traicionas", "traficar", "trabajemos", "trabajaría", "tiza", "temple",
  "tardarás", "tapó", "suroeste", "sudado", "sucedieron", "sombrío", "soluciona", "solemne",
  "sobrenatural", "sírvase", "siberia", "secuestrados", "sáquennos", "saliente", "sacaras", "sacada",
  "ruidoso", "rudos", "romperme", "romperás", "rindió", "rige", "riesgoso", "resumiendo",
  "respeten", "resistas", "resentimiento", "rescató", "repleta", "rendición", "relevado", "regulador",
  "regresarte", "regalaron", "redactor", "recoges", "recogeremos", "rapto", "ráfagas", "queridas",
  "quemarse", "puntaje", "psicosis", "pruebo", "protegemos", "probarme", "prioritario", "preguntarse",
  "preciada", "portaste", "portan", "porristas", "polacos", "podridos", "pintores", "pinos",
  "pinchazo", "picada", "persiguieron", "perderlos", "pepino", "penetrando", "peluquería", "pelirrojo",
  "pastelería", "parate", "pagarlo", "ósea", "osado", "ofreciera", "obtendrás", "nenas",
  "negarse", "negarme", "navegaremos", "nacio", "mírenme", "mirándote", "minnesota", "milagroso",
  "microondas", "metían", "mendoza", "mencionaron", "meideros", "masticar", "marchas", "marcharon",
  "marchaos", "marcaron", "manténte", "mandara", "lujuria", "loto", "lloramos", "llévenos",
  "llamarnos", "llamándome", "levantamos", "jurados", "jorobado", "joden", "irresponsable", "investigaré",
  "investigan", "introduce", "interrumpido", "interrogando", "interesará", "interceptar", "insultes", "innumerables",
  "inhibidor", "infalible", "indicada", "impreso", "imitaciones", "igualito", "huyas", "huiste",
  "huimos", "honda", "hieren", "hervir", "heroico", "helio", "hacias", "hablame",
  "habana", "guió", "greenwich", "grandulón", "gladiadores", "giras", "gerencia", "furiosos",
  "fumes", "fuman", "forme", "fijando", "fiera", "faltaría", "fabulosas", "extendió",
  "expandir", "examine", "estuvieramos", "estad", "establezca", "estabilizar", "estabilidad", "espiritus",
  "espectadores", "esparcir", "espagueti", "espadachín", "escribirás", "esconderme", "escogería", "escalo",
  "equivale", "entusiasta", "entierren", "entenderías", "engordar", "enfrento", "encontradas", "enamoro",
  "emperatriz", "empaquen", "emails", "elogio", "elevan", "ejecuta", "económico", "echate",
  "domo", "dispararán", "disfrutarán", "disfrútalo", "diseñados", "dirigiré", "detectores", "destripador",
  "destinos", "despertarse", "despertamos", "desórdenes", "desilusión", "deshágase", "descubriendo", "desapareciendo",
  "derriba", "deprimida", "depredador", "démosles", "déjemelo", "defiendo", "dedican", "dedicaba",
  "decidiera", "decíamos", "dañada", "cure", "cuadrilla", "crées", "córrete", "convertida",
  "convendría", "contusión", "contactaré", "constructor", "confortable", "condecorado", "concluye", "concesión",
  "concentrate", "comunícate", "combustión", "comadreja", "collet", "colgarán", "colecciono", "click",
  "clic", "clava", "cinética", "científicas", "chu", "ceros", "causaste", "causarte",
  "carpas", "cariñosa", "caricaturas", "capítulos", "cape", "campanada", "camionero", "califica",
  "caimán", "burrito", "bombardeando", "báculo", "averigüemos", "avergüenzas", "avanzamos", "aumenten",
  "atrévete", "asma", "asaltante", "artimaña", "arruinarás", "arrestarlo", "arreglada", "arcos",
  "aproximamos", "aprobé", "apoderado", "aplican", "anos", "amando", "alonso", "alejé",
  "aguantará", "aguantando", "afro", "afeitado", "acusaron", "acudido", "acontece", "aceleren",
  "acelerado", "accidental", "aburridas", "abad", "zombis", "violada", "violaciones", "vigílalo",
  "verdugo", "vendran", "vendaje", "válvulas", "valientemente", "usuarios", "tratare", "tragarse",
  "torcido", "tenme", "suponemos", "sufriste", "sudamérica", "subiría", "sorprenda", "sórdido",
  "soñó", "soles", "sofisticada", "sinvergüenza", "siéntanse", "servirme", "servirás", "sequía",
  "separes", "sentaste", "sentaos", "saudi", "sáquelo", "sanatorio", "saldo", "sabotaje",
  "ruleta", "rosita", "robara", "revuelo", "revelarse", "retiran", "restablecer", "resta",
  "resentido", "repitan", "repasando", "renovación", "rendimiento", "remonta", "remediar", "regalé",
  "referías", "recuperaste", "recogía", "recibirme", "recibía", "recibamos", "recen", "rastreado",
  "quítenmelo", "quijote", "querria", "puntual", "protagonista", "propulsión", "propuesto", "prometerle",
  "prohibición", "producida", "prodigio", "procedente", "probeta", "probarte", "primarios", "primarias",
  "presume", "prestan", "prestamos", "plomero", "playboy", "pintada", "pilla", "pesando",
  "pertenecían", "perdoneme", "pelis", "pelearán", "pe", "pastelitos", "pañuelos", "pagara",
  "págame", "orientales", "opuestos", "operamos", "ollas", "oirme", "oasis", "numerito",
  "nombrada", "nieva", "nidos", "necesitare", "naci", "munich", "mudaremos", "modernos",
  "mocosos", "minoría", "ministros", "milwaukee", "mercadería", "mercaderes", "meramente", "mejicanos",
  "mecanismos", "matándonos", "mariquita", "manipulando", "manejaste", "manchar", "magnitud", "lograba",
  "llovió", "literal", "limitada", "liberará", "lamentarás", "ladra", "joyería", "jalas",
  "itinerario", "investigue", "invención", "interfiriendo", "insultaron", "instituciones", "inmunológico", "iniciaron",
  "influencias", "indiferencia", "incremento", "incapacidad", "imprudente", "improvisar", "imploro", "imaginario",
  "ilegalmente", "húngaros", "hallaban", "halagado", "hacian", "hacérmelo", "guiarlos", "guardacostas",
  "golpearlo", "golpeada", "géminis", "frecuente", "fortalecer", "forenses", "fijaron", "festivo",
  "festín", "fabricado", "extravagante", "extraordinariamente", "extrañaremos", "expuesta", "exagerado", "estupidos",
  "estrecha", "estimular", "esperaron", "esforcé", "escupo", "escorpiones", "escondiéndose", "escarabajo",
  "equivocan", "enviarnos", "entreno", "entrenaré", "enmascarado", "enfrentes", "encierran", "dolido",
  "doblamos", "disfrutarlo", "discúlpate", "diplomacia", "devuelta", "deterioro", "detenganse", "despertarte",
  "desperdiciado", "desarrollan", "desafiando", "derramada", "demoran", "demorado", "demandado", "dedicaré",
  "decentes", "cumplieron", "cumplida", "contrate", "contraste", "contradicción", "contrabandista", "conte",
  "contable", "consumidor", "considérelo", "conocidas", "confunda", "confiaste", "conducirá", "concluido",
  "comprometer", "cómprame", "comportó", "complicas", "comparas", "comerciantes", "comandar", "colgada",
  "colegios", "col", "cobrando", "citado", "chuleta", "chillar", "cerrará", "cercanos",
  "castigada", "casera", "calmarte", "calmarnos", "callarse", "calígula", "caían", "cagué",
  "cagó", "caerás", "cachetes", "breves", "belfast", "bastó", "basándome", "barre",
  "baratas", "bajarle", "ayudenme", "averiguamos", "austria", "atrasé", "atrasados", "átomos",
  "atascados", "ataco", "astuta", "aspiro", "aspirante", "asisten", "ascendieron", "arrojen",
  "arrojada", "arriesgamos", "arrestada", "arreglemos", "arboles", "apuñalado", "aproximándose", "apestosa",
  "apestan", "aparezco", "apareciendo", "aparcar", "apache", "anzuelo", "anexo", "analistas",
  "ampliación", "aloja", "alejó", "alegraría", "aislada", "aguardando", "agotados", "agilidad",
  "agarraré", "advertirles", "adquirió", "adaptados", "acudí", "acecha", "acababan", "aburro",
  "abrumadora", "abordando", "abastecimiento", "abandonaré", "zanahorias", "vocal", "viudas", "viajará",
  "verso", "veintitrés", "varsovia", "triturador", "tripulante", "tratarlo", "trasladaron", "trasladar",
  "transportes", "trabajito", "tocaría", "testimonios", "testificará", "tapones", "tao", "talco",
  "suertudo", "suéltate", "subestimas", "sonrisas", "solucionaremos", "sobrevivieron", "significo", "sepultado",
  "separadas", "seguirle", "satisfecha", "saludables", "saltan", "salirme", "sacarse", "sã­",
  "robaría", "robaré", "rincones", "reúno", "reunámonos", "retires", "retiras", "restricciones",
  "respondiste", "resincronizado", "rescatado", "réplica", "rehúso", "registran", "regeneración", "refrescar",
  "recuperarla", "recordáis", "recordabas", "rebotó", "realicé", "rastreamos", "racismo", "quiebre",
  "querra", "pulmonar", "proximidad", "protegió", "prostitución", "prosiga", "propietarios", "profanación",
  "probarse", "prevención", "presioné", "preparemos", "preparate", "preparadas", "prefirieron", "predicando",
  "predecesor", "portavoz", "portales", "popó", "policiales", "pleito", "planetario", "pitos",
  "pisadas", "persianas", "permitiste", "perjudica", "perdonó", "pateadora", "pásale", "parqueo",
  "parmenio", "parcela", "paracaidistas", "paletas", "optimismo", "onde", "ofrecimiento", "ocultaba",
  "notaba", "nómina", "neuronal", "necesitais", "nai", "muslos", "mugre", "mosquitos",
  "morirte", "monito", "momia", "mezclada", "metabolismo", "merecían", "meando", "mastica",
  "masoquista", "mascar", "mantenían", "malvadas", "malteada", "mallas", "malgastando", "magnifica",
  "mágicas", "macedonios", "lujoso", "lloraré", "llorado", "llévenlos", "llamarían", "limpiemos",
  "lavé", "lavas", "lavan", "lastimo", "laceraciones", "juzgo", "júntense", "irregular",
  "invitarlos", "invítame", "invaden", "inundar", "inundaciones", "interrogación", "interfiere", "insultado",
  "insomnio", "informaremos", "incontables", "in
cendiado", "importarle", "impedimento", "ignorantes", "idealista"
];
const wordBank = createWordBank(words);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function code() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let value = "";
  for (let i = 0; i < 6; i++) value += alphabet[Math.floor(Math.random() * alphabet.length)];
  return value;
}

function send(ws, type, data = {}) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, ...data }));
}

function safePlayer(player, hostId = player.hostId) {
  return {
    id: player.id, name: player.name, avatar: player.avatar, color: player.color,
    score: player.score, host: player.id === hostId, connected: Boolean(player.connected && player.ws)
  };
}

function broadcast(room, includeStrokes = true) {
  for (const player of room.players) {
    send(player.ws, "state", {
      room: {
        code: room.code, hostId: room.hostId, phase: room.phase,
        settings: room.settings, players: room.players.map((player) => safePlayer(player, room.hostId)),
        round: room.round, roundCount: room.settings.rounds, drawerId: room.drawerId,
        endsAt: room.endsAt, options: player.id === room.drawerId ? room.options : null,
        hint: player.id === room.drawerId ? room.secret : room.hint,
        strokes: includeStrokes ? room.strokes : undefined, chat: room.chat, guessed: room.guessed.map((entry) => entry.id), wordCount: room.pool.length,
        targetWords: room.players.length * room.settings.rounds * 3,
        results: room.results, drawings: room.drawings, recap: room.recap
      }
    });
  }
}

function sampleThree(pool) {
  const picked = [];
  while (picked.length < 3 && pool.length) {
    const index = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(index, 1)[0]);
  }
  return picked;
}

function fillWords(room, count) {
  const seen = new Set([...room.used, ...room.pool.map(normalizeWord)]);
  const selectedCategories = new Set();
  const playersPerRound = Math.max(1, room.players.length);
  const roundIndex = Math.floor((room.turnIndex || 0) / playersPerRound);
  const targetDifficulty = room.settings.mode === "progressive"
    ? Math.min(0.88, 0.24 + roundIndex * 0.11)
    : 0.52;

  while (room.pool.length < count) {
    const entry = selectWord(wordBank, seen, targetDifficulty, selectedCategories);
    if (!entry) break;
    seen.add(normalizeWord(entry.word));
    selectedCategories.add(entry.category);
    room.pool.push(entry.word);
  }
}

function roomSummary(room, player) {
  if (!room) return;
  return {
    id: player.id, name: player.name, avatar: player.avatar,
    color: player.color, score: player.score, bestStreak: player.bestStreak || 0
  };
}

function clearTimer(room) {
  if (room.timer) clearTimeout(room.timer);
  if (room.hintTimer) clearInterval(room.hintTimer);
  room.timer = null;
  room.hintTimer = null;
}

function closeRoom(room) {
  clearTimer(room);
  rooms.delete(room.code);
  for (const member of room.players) {
    send(member.ws, "closed");
    if (member.ws?.readyState === WebSocket.OPEN) member.ws.close(1000, "room closed");
  }
}

function pruneDisconnectedLobbyPlayers(room) {
  if (room.phase !== "lobby") return;
  room.players = room.players.filter((player) => player.connected || !player.disconnectedAt || Date.now() - player.disconnectedAt < 120000);
}

function startTurn(room) {
  clearTimer(room);
  const total = room.players.length;
  const roundIndex = Math.floor(room.turnIndex / total);
  const position = room.turnIndex % total;
  if (position === 0) room.roundStartScores = Object.fromEntries(room.players.map((player) => [player.id, player.score]));
  const order = room.players.map((player) => player.id);
  const rotated = order.slice(roundIndex % total).concat(order.slice(0, roundIndex % total));
  room.drawerId = rotated[position];
  room.options = sampleThree(room.pool);
  if (room.options.length < 3) {
    fillWords(room, 3 - room.options.length);
    room.options.push(...sampleThree(room.pool));
  }
  room.options.forEach((word) => room.used.add(normalizeWord(word)));
  room.phase = "choose";
  room.strokes = [];
  room.strokePoints = 0;
  room.chat = [];
  room.guessed = [];
  room.hint = "";
  room.secret = "";
  room.endsAt = Date.now() + 18000;
  const drawer = room.players.find((player) => player.id === room.drawerId);
  if (!drawer?.connected) {
    room.secret = room.options[0] || "";
    endTurn(room);
    return;
  }
  broadcast(room);
  room.timer = setTimeout(() => {
    room.secret = room.options[0];
    beginDrawing(room);
  }, 18000);
}

function beginDrawing(room) {
  clearTimer(room);
  room.phase = "draw";
  room.guessed = [];
  room.strokes = [];
  room.strokePoints = 0;
  room.chat = [];
  room.endsAt = Date.now() + room.settings.drawSeconds * 1000;
  room.hint = room.secret.replace(/[^\s-]/g, "•");
  broadcast(room);
  room.timer = setTimeout(() => endTurn(room), room.settings.drawSeconds * 1000);
  if (room.settings.hints) {
    room.hintTimer = setInterval(() => {
      const chars = [...room.secret];
      const hidden = chars.map((char, index) => char !== " " && room.hint[index] === "•" ? index : -1).filter((index) => index >= 0);
      if (!hidden.length) return;
      const index = hidden[Math.floor(Math.random() * hidden.length)];
      const next = [...room.hint];
      next[index] = chars[index];
      room.hint = next.join("");
      broadcast(room, false);
    }, Math.max(8000, Math.floor(room.settings.drawSeconds * 1000 / 4)));
  }
}

function endTurn(room) {
  clearTimer(room);
  const drawer = room.players.find((player) => player.id === room.drawerId);
  const eligible = room.players.filter((player) => player.connected && player.id !== room.drawerId);
  const correct = room.guessed.slice().sort((a, b) => a.order - b.order);
  const correctIds = new Set(correct.map((entry) => entry.id));
  for (const player of eligible) {
    if (!correctIds.has(player.id)) player.streak = 0;
  }
  const missed = eligible.length - correct.length;
  const base = 100;
  let drawerPoints = 0;
  if (room.settings.mode === "progressive") {
    if (correct.length) drawerPoints = Math.max(0, base - missed * 20);
  } else if (room.settings.mode === "onechance") {
    if (correct[0]) {
      drawerPoints = Math.floor(base * 0.75);
    }
  } else {
    if (correct.length >= Math.ceil(room.players.length / 2)) drawerPoints = 60;
  }
  if (drawer) drawer.score += drawerPoints;
  const drawing = {
    round: room.round, drawerId: drawer?.id, drawer: drawer?.name || "Jugador",
    avatar: drawer?.avatar || "🎨", word: room.secret,
    guessedBy: correct.map((entry) => room.players.find((player) => player.id === entry.id)?.name).filter(Boolean),
    points: drawerPoints, strokes: room.strokes
  };
  room.drawings.push(drawing);
  room.turnIndex += 1;
  if (drawer) {
    const roundStart = Math.floor((room.turnIndex - 1) / room.players.length) * room.players.length;
    const roundPlayers = room.players.map((player) => player.id);
    const endOfRound = room.turnIndex - roundStart >= roundPlayers.length;
    if (endOfRound) {
      room.phase = "recap";
      const byRoundPoints = room.players.map((player) => ({
        ...roomSummary(room, player),
        score: player.score - (room.roundStartScores?.[player.id] || 0)
      })).sort((a, b) => b.score - a.score);
      const roundDrawings = room.drawings.filter((entry) => entry.round === room.round);
      const hardest = roundDrawings.slice().sort((a, b) => a.guessedBy.length - b.guessedBy.length)[0] || drawing;
      room.recap = {
        round: room.round,
        leader: byRoundPoints[0],
        trailing: byRoundPoints[byRoundPoints.length - 1],
        toughDrawing: { drawer: hardest.drawer, word: hardest.word, guessed: hardest.guessedBy.length }
      };
      room.round += 1;
      broadcast(room);
      room.timer = setTimeout(() => {
        if (room.turnIndex >= room.settings.rounds * room.players.length) finishGame(room);
        else startTurn(room);
      }, 5000);
      return;
    }
  }
  if (room.turnIndex >= room.settings.rounds * room.players.length) {
    finishGame(room);
    return;
  }
  room.phase = "between";
  broadcast(room);
  room.timer = setTimeout(() => startTurn(room), 1800);
}

function endTurnIfNoGuessers(room) {
  if (room.phase !== "draw") return false;
  const activeGuessers = room.players.filter((player) => player.connected && player.id !== room.drawerId).length;
  if (activeGuessers > 0 && room.guessed.length < activeGuessers) return false;
  endTurn(room);
  return true;
}

function finishGame(room) {
  clearTimer(room);
  room.phase = "results";
  room.results = room.players.slice().sort((a, b) => b.score - a.score).map((player, index) => ({
    id: player.id, name: player.name, avatar: player.avatar, score: player.score,
    color: player.color, bestStreak: player.bestStreak || 0, place: index + 1
  }));
  broadcast(room);
}

function createRoom(ws, player) {
  let roomCode = code();
  while (rooms.has(roomCode)) roomCode = code();
  const hostId = player.id;
  const room = {
    code: roomCode, hostId, players: [{ ...player, score: 0, streak: 0, bestStreak: 0, ws, hostId, connected: true }],
    settings: { rounds: 3, drawSeconds: 80, wordSeconds: 30, mode: "progressive", hints: true, skipWordPhase: false },
    phase: "lobby", round: 1, turnIndex: 0, pool: [], used: new Set(), options: [],
    strokes: [], strokePoints: 0, chat: [], guessed: [], drawings: [], results: [], recap: null, timer: null, hintTimer: null
  };
  rooms.set(roomCode, room);
  ws.roomCode = roomCode;
  ws.playerId = player.id;
  send(ws, "created", { code: roomCode });
  broadcast(room);
}

function parsePlayer(input) {
  const id = String(input?.id || "");
  const name = String(input?.name || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 20);
  if (!uuidPattern.test(id) || !name) return null;
  const avatar = avatarChoices.find((choice) => choice.id === input.avatar);
  if (!avatar) return null;
  return {
    id, name,
    avatar: avatar.id,
    color: avatarColorFor(avatar.id)
  };
}

function handle(ws, message) {
  const data = message || {};
  if (data.type === "heartbeat") return send(ws, "heartbeat", { at: Date.now() });
  if (data.type === "avatarStatus") {
    const roomCode = String(data.code || "").toUpperCase().slice(0, 6);
    const room = rooms.get(roomCode);
    const excludeId = String(data.playerId || "");
    const taken = room ? room.players.filter((member) => member.id !== excludeId).map((member) => member.avatar) : [];
    return send(ws, "avatarStatus", { code: roomCode, found: Boolean(room), taken });
  }
  if (data.type === "create") {
    const player = parsePlayer(data.player);
    if (!player) return send(ws, "error", { message: "Elige un nombre y un avatar para esta sala." });
    if (ws.roomCode && rooms.has(ws.roomCode)) return send(ws, "error", { message: "Ya estás dentro de una sala." });
    const alreadyActive = [...rooms.values()].some((room) => room.players.some((member) => member.id === player.id && member.connected));
    if (alreadyActive) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese jugador ya está conectado en otra pestaña." });
    createRoom(ws, player);
    return;
  }
  if (data.type === "join") {
    const room = rooms.get(String(data.code || "").toUpperCase());
    const player = parsePlayer(data.player);
    if (!room) return send(ws, "error", { message: "No encuentro esa sala. Revisa el código." });
    if (!player) return send(ws, "error", { message: "Elige un nombre y un avatar para esta sala." });
    if (ws.roomCode && rooms.has(ws.roomCode) && ws.roomCode !== room.code) return send(ws, "error", { message: "Ya estás dentro de otra sala." });
    const activeElsewhere = [...rooms.values()].some((other) => other.code !== room.code && other.players.some((member) => member.id === player.id && member.connected));
    if (activeElsewhere) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese jugador ya está conectado en otra pestaña." });
    pruneDisconnectedLobbyPlayers(room);
    const returning = room.players.find((item) => item.id === player.id);
    const avatarOwner = room.players.find((item) => item.id !== player.id && item.avatar === player.avatar);
    if (avatarOwner) return send(ws, "error", {
      code: "AVATAR_TAKEN",
      message: "Ese personaje ya está ocupado en esta sala. Elige otro.",
      takenAvatars: room.players.filter((item) => item.id !== player.id).map((item) => item.avatar)
    });
    if (returning) {
      if (returning.connected && returning.ws !== ws) return send(ws, "error", { code: "PLAYER_ALREADY_CONNECTED", message: "Ese jugador ya está conectado en otra pestaña." });
      returning.ws = ws;
      returning.connected = true;
      returning.disconnectedAt = null;
      returning.name = String(player.name).slice(0, 20);
      returning.avatar = player.avatar || returning.avatar;
      returning.color = player.color || returning.color;
      ws.roomCode = room.code;
      ws.playerId = player.id;
      broadcast(room);
      return;
    }
    if (room.phase !== "lobby") return send(ws, "error", { message: "La partida ya está en marcha. Espera a que vuelva a la sala." });
    if (room.players.filter((item) => item.connected).length >= 10) return send(ws, "error", { message: "La sala está llena (máximo 10)." });
    room.players.push({ id: String(player.id), name: String(player.name).slice(0, 20), avatar: player.avatar, color: player.color, score: 0, streak: 0, bestStreak: 0, ws, hostId: room.hostId, connected: true });
    ws.roomCode = room.code;
    ws.playerId = player.id;
    broadcast(room);
    return;
  }
  const room = rooms.get(ws.roomCode);
  if (!room) return;
  const player = room.players.find((item) => item.id === ws.playerId);
  if (!player || !player.connected) return;
  const isHost = player.id === room.hostId;
  if (data.type === "settings" && isHost && room.phase === "lobby") {
    room.settings.rounds = Math.max(1, Math.min(10, Number(data.settings?.rounds) || 3));
    room.settings.drawSeconds = Math.max(30, Math.min(180, Number(data.settings?.drawSeconds) || 80));
    room.settings.wordSeconds = Math.max(15, Math.min(180, Number(data.settings?.wordSeconds) || 30));
    room.settings.mode = ["progressive", "onechance", "equal"].includes(data.settings?.mode) ? data.settings.mode : "progressive";
    room.settings.hints = Boolean(data.settings?.hints);
    room.settings.skipWordPhase = Boolean(data.settings?.skipWordPhase);
    broadcast(room);
  }
  if (data.type === "close" && isHost) {
    closeRoom(room);
  }
  if (data.type === "leave") {
    if (isHost) {
      closeRoom(room);
    } else if (["countdown", "words", "choose", "draw", "between", "recap"].includes(room.phase)) {
      player.connected = false;
      player.disconnectedAt = Date.now();
      player.ws = null;
      if (ws.readyState === WebSocket.OPEN) ws.close(1000, "player left");
      if (player.id === room.drawerId && ["choose", "draw"].includes(room.phase)) {
        if (room.phase === "choose") room.secret = room.options[0] || "";
        endTurn(room);
      } else if (endTurnIfNoGuessers(room)) {
        return;
      } else {
        broadcast(room);
      }
    } else {
      room.players = room.players.filter((item) => item.id !== player.id);
      broadcast(room);
    }
  }
  if (data.type === "words" && room.phase === "words") {
    const incoming = Array.isArray(data.words) ? data.words : [];
    for (const item of incoming.slice(0, 100)) {
      const { valid, word } = validateWord(item);
      if (!valid) {
        send(ws, "error", { code: "INVALID_WORD", message: "Cada propuesta necesita palabras de al menos dos letras y un máximo de tres palabras." });
        continue;
      }
      const key = normalizeWord(word);
      if (!room.pool.some((existing) => normalizeWord(existing) === key)) room.pool.push(word);
    }
    if (room.pool.length >= room.players.length * room.settings.rounds * 3 || (Date.now() >= room.endsAt && room.pool.length >= 3)) beginGame(room);
    else broadcast(room);
  }
  if (data.type === "start" && isHost && room.phase === "lobby" && room.players.filter((item) => item.connected).length >= 2) {
    room.players = room.players.filter((item) => item.connected);
    room.players.forEach((item) => { item.hostId = room.hostId; });
    room.players.forEach((item) => { item.score = 0; item.streak = 0; item.bestStreak = 0; });
    room.startedAt = new Date().toISOString();
    room.phase = "countdown";
    room.endsAt = Date.now() + 3000;
    broadcast(room);
    room.timer = setTimeout(() => {
      room.pool = [];
      room.used = new Set();
      room.drawings = [];
      room.round = 1;
      room.turnIndex = 0;
      const target = room.players.length * room.settings.rounds * 3;
      if (room.settings.skipWordPhase) {
        fillWords(room, target);
        beginGame(room);
        return;
      }
      room.phase = "words";
      room.endsAt = Date.now() + room.settings.wordSeconds * 1000;
      broadcast(room);
      room.timer = setTimeout(() => {
        fillWords(room, target);
        beginGame(room);
      }, room.settings.wordSeconds * 1000);
    }, 3000);
  }
  if (data.type === "choose" && room.phase === "choose" && player.id === room.drawerId && room.options.includes(data.word)) {
    room.secret = data.word;
    beginDrawing(room);
  }
  if (data.type === "guess" && room.phase === "draw" && player.id !== room.drawerId && !room.guessed.some((entry) => entry.id === player.id)) {
    const now = Date.now();
    if (now - (player.lastGuessAt || 0) < 250) return;
    player.lastGuessAt = now;
    const text = String(data.text || "").trim().slice(0, 100);
    if (!text) return;
    const correct = normalizeWord(text) === normalizeWord(room.secret);
    if (correct) {
      if (!room.guessed.some((entry) => entry.id === player.id)) {
        player.streak = (player.streak || 0) + 1;
        player.bestStreak = Math.max(player.bestStreak || 0, player.streak);
        const order = room.guessed.length + 1;
        const points = room.settings.mode === "progressive"
          ? Math.max(20, 100 - (order - 1) * 20)
          : room.settings.mode === "onechance" ? 100 : 60;
        player.score += points;
        room.guessed.push({ id: player.id, order, points });
        room.chat.push({ name: player.name, color: player.color, text: "¡Ha acertado!", system: true });
        send(ws, "correct");
      }
    } else {
      player.streak = 0;
      room.chat.push({ name: player.name, color: player.color, text, system: false });
    }
    if (room.chat.length > 100) room.chat.shift();
    broadcast(room, false);
    if (room.settings.mode === "onechance" && correct) endTurn(room);
    else {
      endTurnIfNoGuessers(room);
    }
  }
  if (data.type === "stroke" && room.phase === "draw" && player.id === room.drawerId) {
    const stroke = data.stroke;
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.length > 200 || room.strokes.length >= 6000 || room.strokePoints >= 12000) return;
    const tools = ["pencil", "eraser", "line", "rectangle", "ellipse", "fill", "text"];
    const tool = tools.includes(stroke.tool) ? stroke.tool : stroke.erase ? "eraser" : "pencil";
    const text = tool === "text" ? String(stroke.text || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40) : "";
    if (tool === "text" && !text) return;
    const points = stroke.points.slice(0, Math.min(200, 12000 - room.strokePoints)).map((point) => ({
      x: Math.max(0, Math.min(1, Number(point.x) || 0)),
      y: Math.max(0, Math.min(1, Number(point.y) || 0))
    }));
    if (!points.length) return;
    room.strokes.push({
      tool,
      color: /^#[\da-f]{6}$/i.test(stroke.color || "") ? stroke.color : "#263c2d",
      size: Math.max(1, Math.min(34, Number(stroke.size) || 4)),
      points,
      ...(tool === "text" ? { text } : {})
    });
    room.strokePoints += points.length;
    for (const member of room.players) send(member.ws, "stroke", { stroke: room.strokes[room.strokes.length - 1] });
  }
  if (data.type === "clear" && room.phase === "draw" && player.id === room.drawerId) {
    room.strokes = [];
    room.strokePoints = 0;
    broadcast(room);
  }
  if (data.type === "lobby" && isHost && room.phase === "results") {
    clearTimer(room);
    room.phase = "lobby";
    pruneDisconnectedLobbyPlayers(room);
    room.players.forEach((item) => { item.score = 0; item.streak = 0; });
    room.results = [];
    room.drawings = [];
    room.recap = null;
    broadcast(room);
  }
}

function beginGame(room) {
  clearTimer(room);
  if (room.pool.length < 3) fillWords(room, 3);
  startTurn(room);
}

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (pathname.startsWith("/api/")) {
    response.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ error: "Kitter no guarda perfiles ni clasificaciones globales." }));
    return;
  }
  const publicRoot = path.resolve(root, "public");
  const rel = pathname === "/" ? "index.html" : pathname.slice(1);
  const target = path.resolve(publicRoot, rel);
  const fromPublic = path.relative(publicRoot, target);
  if (fromPublic.startsWith("..") || path.isAbsolute(fromPublic)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(target);
    const contentType = target.endsWith(".css") ? "text/css; charset=utf-8"
      : target.endsWith(".js") ? "text/javascript; charset=utf-8"
      : target.endsWith(".png") ? "image/png"
      : target.endsWith(".ico") ? "image/x-icon"
      : "text/html; charset=utf-8";
    response.writeHead(200, { "Content-Type": contentType, "Cache-Control": "no-store" });
    response.end(body);
  } catch {
    response.writeHead(404).end("No encontrado");
  }
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 });
server.on("upgrade", (request, socket, head) => {
  if (new URL(request.url, "http://localhost").pathname !== "/live") return socket.destroy();
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit("connection", ws, request));
});
wss.on("connection", (ws) => {
  ws.on("message", (raw) => {
    try { handle(ws, JSON.parse(raw.toString())); }
    catch { send(ws, "error", { message: "No he podido procesar esa acción." }); }
  });
  ws.on("close", () => {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const player = room.players.find((item) => item.id === ws.playerId);
    if (!player || !player.connected) return;
    player.connected = false;
    player.disconnectedAt = Date.now();
    player.ws = null;
    if (player.id === room.hostId) {
      const replacement = room.players.find((item) => item.connected);
      if (replacement) {
        room.hostId = replacement.id;
        room.players.forEach((item) => { item.hostId = room.hostId; });
      }
    }
    if (!room.players.some((item) => item.connected)) {
      clearTimer(room);
      rooms.delete(room.code);
    } else if (room.phase === "lobby") {
      broadcast(room);
    } else if (player.id === room.drawerId && ["choose", "draw"].includes(room.phase)) {
      if (room.phase === "choose") room.secret = room.options[0] || "";
      endTurn(room);
    } else if (endTurnIfNoGuessers(room)) {
      return;
    } else {
      broadcast(room);
    }
  });
});

server.listen(port, "0.0.0.0", () => console.log("Kitter.io listo en el puerto " + port));
