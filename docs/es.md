# HomGar / RainPoint

Programadores de riego RainPoint y HomGar: válvulas, sensores de suelo y lluvia, pila.

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **HomGar / RainPoint** y pulsa **Instalar**.
3. Espera a que arranque el contenedor.

## Configuración

Abre la pestaña **Configuración** e introduce la cuenta de la app HomGar o RainPoint Smart+ (aplicación, correo, contraseña, prefijo del país sin el signo más), la duración de riego predeterminada y el intervalo de actualización. **Probar la conexión** comprueba la cuenta. El fabricante no tiene API local: todo pasa por su nube, e iniciar sesión aquí cierra la sesión de la app móvil (una sesión por cuenta).

## Dispositivos

Las válvulas (un dispositivo por salida: interruptor, volumen del último riego, pila) y los sensores (humedad del suelo o del aire, temperatura, lluvia en mm, pila) se encuentran solos en la pestaña Descubrimiento. Encender una válvula la abre durante la duración configurada.

## Escenas y paneles

**Disparadores**: riego iniciado, riego terminado, pila baja (filtrables por dispositivo). **Acciones**: iniciar el riego (duración en minutos), detener el riego, actualizar los dispositivos. **Widget** _Riego_: estado de las válvulas, número de pilas bajas y botón de actualizar.

## Límites

- Solo nube: sin internet no hay control.
- Los dispositivos con el formato binario reciente (modelos solo Bluetooth y algunos nuevos) aún no se decodifican y no aparecen.
- El decodificador sigue la integración de Home Assistant; no se ha verificado con todos los modelos.
