# Kitter.io

Juego web multijugador para dibujar y adivinar, con salas temporales por código.

**Web:** https://kitter-io-ce42.onrender.com  
**Repositorio:** https://github.com/JovencitoXD/Kitter

## Arrancar en local

Instala Node.js 24 o superior y haz doble clic en `Iniciar Kitter.io.bat`. Cuando indique que está listo, abre http://localhost:3000.

No abras `public/index.html` directamente: la web necesita el servidor para conectar las salas por WebSocket.

Para probar la sala tú solo, abre la web en dos navegadores o perfiles distintos. Crea la sala en uno y mete el código en el otro con otro nombre.

## Nombre y avatar

No hay cuentas ni perfiles. Al crear una sala o unirse, cada persona elige su nombre y avatar para esa sala. Los datos solo viven en la sala activa; el navegador guarda una clave temporal de pestaña para poder reconectar si se actualiza la página. Al salir o cerrar la sala, se elimina.

## Marcador de partida

La tabla de puntos se comparte en tiempo real durante la partida. Al acabar, aparece el podio y el dossier con los dibujos. Se conserva mientras la sala muestra ese resultado; al empezar otra partida se borra el marcador y la galería anteriores. Al cerrar la sala, se destruye todo su estado.

No existe clasificación global ni se guardan partidas, perfiles o dibujos en una base de datos.

## Publicación en Render

El proyecto está configurado como Blueprint en `render.yaml`. El servicio público usa una instancia gratuita en Frankfurt y despliega automáticamente los cambios que se suban a `main`.

Render puede dormir el servicio tras 15 minutos sin actividad. Las salas y los datos de la partida viven en memoria y se pierden cuando el servicio se reinicia o se duerme; no se conservan estadísticas entre partidas.

## Prueba automática

Con las dependencias instaladas, ejecuta `node --test`. La prueba simula dos jugadores, reconexión, los modos de puntuación, la galería final y el borrado del marcador al preparar otra partida.

## Palabras

El prototipo incluye una lista inicial de palabras de uso común y permite añadir palabras en la sala. No consulta la RAE en tiempo real.
