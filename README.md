# Kitter.io

Juego web multijugador para dibujar y adivinar, con salas temporales por código.

**Web:** https://kitter-io-ce42.onrender.com  
**Repositorio:** https://github.com/JovencitoXD/Kitter

## Arrancar en local

Instala Node.js 24 o superior y haz doble clic en `Iniciar Kitter.io.bat`. Cuando indique que está listo, abre http://localhost:3000.

No abras `public/index.html` directamente: la web necesita el servidor para conectar las salas por WebSocket.

Para probar la sala tú solo, abre la web en dos navegadores o perfiles distintos. Crea la sala en uno y mete el código en el otro con otro nombre.

## El cuaderno de la partida

La interfaz tiene estilo de cuaderno pautado y tinta verde. El tablero de dibujo y los dibujos de la galería siguen sobre fondo blanco.

Al crear una sala o unirse, cada persona pone su nombre y elige uno de los personajes ilustrados que esté libre. No hay cuentas ni perfiles. La identidad solo sirve para esa sala; la pestaña conserva una clave temporal para reconectar tras una recarga.

El pincel incluye lápiz, goma, línea, rectángulo, óvalo, bote de pintura, texto, cuentagotas, colores y grosor. Las herramientas que dibujan se sincronizan con el resto de la sala.

## Marcador de partida

La tabla de puntos se comparte en tiempo real durante la partida. Al acabar, aparece el podio y el dossier con los dibujos. Se conserva mientras la sala muestra ese resultado; al empezar otra partida se borra el marcador y la galería anteriores. Al cerrar la sala, se destruye todo su estado.

No existe clasificación global ni se guardan partidas, perfiles o dibujos en una base de datos.

## Publicación en Render

El proyecto está configurado como Blueprint en `render.yaml`. El servicio público usa una instancia gratuita en Frankfurt y despliega automáticamente los cambios que se suban a `main`.

Render puede dormir el servicio tras 15 minutos sin actividad. Las salas y los datos de la partida viven en memoria y se pierden cuando el servicio se reinicia o se duerme; no se conservan estadísticas entre partidas.

## Prueba automática

Con las dependencias instaladas, ejecuta `node --test`. La prueba simula dos jugadores, reconexión, los modos de puntuación, la galería final y el borrado del marcador al preparar otra partida.

## Palabras

La lista local combina vocabulario cotidiano con palabras y expresiones disparatadas. Al proponer una palabra se permiten de una a tres palabras, con dos letras como mínimo en cada una. No se bloquean bromas internas, insultos ni palabras desconocidas. El sistema ignora mayúsculas y tildes al detectar repeticiones y aciertos.

La fase de propuestas dura 30 segundos por defecto y el anfitrión puede cambiar el tiempo. Si se alcanza el objetivo antes, la partida empieza; si faltan palabras al acabar el reloj, se añaden al azar. El anfitrión también puede activar «Saltar propuestas manuales» para empezar directamente con palabras aleatorias.
