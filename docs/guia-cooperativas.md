# Guía rápida para la central

Para quien atiende la central de una cooperativa que ya tiene Taximeter instalado. Para instalarlo,
ver [install.md](install.md) (en inglés).

## La primera vez

En **Resumen** hay una lista de primeros pasos que se marca sola:

1. **Ajustes**: nombre y teléfono de la cooperativa, y si se cobra la espera.
2. **Tarifas**: arranque, kilómetro, minuto de espera, carrera mínima y recargos. Al lado ves cuánto
   costaría una carrera de prueba.
3. **Taxis**: placa, auto, color y qué categorías atiende.
4. **Conductores**: nombre, licencia y teléfono.
5. **Conductores → Vincular el teléfono**: elige quién maneja qué taxi y muestra el código. El
   conductor lo escanea con la app. Sirve una sola vez, por 15 minutos.

Después imprime el QR para pasajeros desde **Ajustes** y pégalo en los taxis y las paradas.

## Cada día

- **Mapa en vivo**: amarillo es libre, blanco es en carrera, gris es sin señal desde hace 2 minutos.
  Un taxi sin señal no pierde sus carreras: se envían cuando vuelve a conectarse.
- **Resumen**: las carreras de hoy y cuánto suman.

## Al cerrar el día, la semana o el mes

En **Reportes** elige los días. Verás cuánto cobró cada conductor y cada taxi, cuánto fue en efectivo o
QR y cuánto quedó sin pagar. **Descargar para Excel (CSV)** trae todas las carreras.

Una carrera cuenta en el día en que **terminó**. Las canceladas no cuentan.

## Si algo falla

| Qué pasa | Qué hacer |
|---|---|
| “Los teléfonos no pueden abrir esta dirección” | En el servidor: `./taximeter hostname`, y sigue lo que dice el aviso |
| Un conductor cambió de teléfono | Muestra un código nuevo y que lo escanee |
| Un conductor o un taxi ya no trabaja | Botón **Suspender**: no puede empezar turno y su historial se queda |
| No se abre el panel | En el servidor: `./taximeter status`, y luego `./taximeter start` |

## Importante

El taxímetro homologado es obligatorio en Ecuador y su valor es el que se cobra. Taximeter no lo
reemplaza: despacha, registra las carreras y da una referencia.
