# Kitter.io

Prototipo web multijugador de dibujo y adivinación, con una sala central y temporal por código.

## Arrancar en local

Instala Node.js 24 o superior y haz doble clic en `Iniciar Kitter.io.bat`. La ventana negra es el servidor: déjala abierta mientras juegas. Cuando indique que está listo, abre http://localhost:3000.

No abras `public/index.html` directamente: la web necesita el servidor para conectar las salas por WebSocket.

Si prefieres usar la terminal, ejecuta `pnpm install --node-linker=hoisted --store-dir .pnpm-store` y luego `node server.js`.

Para probar la sala tú solo, abre la web en dos navegadores o perfiles distintos. Crea la sala en uno y mete el código en el otro con otro nombre. También puedes ejecutar `node --test`: simula dos clientes y recorre una partida, las reconexiones y los tres modos.

## Qué incluye este primer corte

- Crear una sala y entrar mediante un código de seis caracteres.
- Entre 2 y 10 jugadores. El anfitrión controla ajustes e inicio.
- De 1 a 10 rondas; cada persona dibuja una vez por ronda.
- Modos progresivo, One Chance e igualitario.
- Tiempo para aportar palabras y tiempo de dibujo/adivinación.
- Palabras aportadas por los jugadores y relleno aleatorio si está activado.
- Tres opciones por turno; las tres se retiran del saco al mostrárselas al dibujante.
- Pistas progresivas, chat de respuestas, tablero compartido y puntuación en vivo.
- Informe por ronda, podio, tabla final, rachas y galería descargable como PNG.
- Perfil invitado con nombre, avatar y color.
- Identidad de jugador independiente por pestaña y reconexión automática.
- Estado temporal de las salas en memoria; al cerrar la sala se destruyen sus ajustes y partida.
- Perfiles, ranking e historial guardados en SQLite local.
- Minijuego de reacción en la sala de espera.

El servidor es una sola instancia central que mantiene varias salas lógicas. El anfitrión es un rol dentro de la partida; su ordenador no sirve como servidor para los demás.

## Publicar gratis para jugar por Internet

En local, SQLite guarda el ranking, los perfiles y los dibujos de partidas terminadas en data/kitter.sqlite.

Render admite este servidor Node y sus WebSockets. Ya se incluye render.yaml para configurarlo como Blueprint:

1. Sube esta carpeta a un repositorio de GitHub.
2. En Render, crea un Blueprint y selecciona ese repositorio.
3. Render leerá render.yaml y te dará una dirección pública para compartir.

El plan gratuito de Render puede dormir el servidor tras 15 minutos sin actividad y tardar cerca de un minuto en despertar. El juego manda un mensaje de mantenimiento cada cinco minutos mientras la pestaña está conectada, para mantener activa una partida en curso. Las salas viven en la memoria del servidor y desaparecen si este se reinicia. El disco del plan gratuito es temporal, así que para conservar perfiles, puntuaciones e historial al reiniciar, configura Supabase con schema.sql y las variables SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Sin Supabase, las partidas siguen funcionando; el historial guardado en SQLite puede borrarse al reiniciar Render.

Los perfiles son invitados identificados por un ID aleatorio del navegador; no hay cuentas con contraseña ni recuperación de cuenta en esta versión. Los nombres, dibujos y mensajes del juego se muestran a quienes tienen el código de sala.

## Alcance de las palabras

El prototipo incluye una lista inicial de palabras de uso común y permite añadir palabras en la sala. No consulta la RAE en tiempo real: no encontré una API pública oficial documentada para integrarla de forma directa. La conexión con un corpus oficial se puede añadir cuando se confirme una fuente y su permiso de uso.

## Referencias técnicas

- ws, servidor WebSocket para Node.js: https://github.com/websockets/ws
- Render, alojamiento de APIs y WebSockets: https://render.com/hosting/apis
- Supabase, pausa de proyectos gratuitos: https://supabase.com/docs/guides/platform/free-project-pausing

