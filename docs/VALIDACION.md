# Validación del frontend Adidas

La compilación de producción utiliza Angular 22.3.0 con el archivo `package-lock.json` del proyecto base. La verificación se ejecutó con Node 24.22.3.

```bash
npm run test:ci
npm run build
```

| Grupo | Pruebas | Qué se comprobó |
| --- | ---: | --- |
| Contratos REST | 12 | Formatos y rutas de los servicios del backend original |
| Sesión y permisos | 10 | Acceso por rol, guard de rutas y token JWT |
| Operaciones | 12 | Stock, cantidades, ventas, movimientos, pedidos y predicciones |
| Pantallas | 9 | Catálogo, sugerencias, perfil, tareas y predicción |
| Flujos de las capturas | 10 | Compra de dos modelos navegando por similitud, selección de talla, talla única, cierre de sesión, alta por tallas, reintentos, pedidos, checklist y guía de traslado |
| Ingresos por talla | 10 | Lote de 12 pares, tallas nuevas, stock por variante, cantidades inválidas, otros modelos, reintentos y confirmación mediante historial |

Se aprobaron las 63 pruebas de Angular.

La prueba de venta navega con el router de Angular, pulsa los controles del catálogo y abre una sugerencia. Comprueba que la segunda ficha muestre la talla 48 cuando existe y que las dos líneas lleguen en una única petición a `POST /api/ventas`. La prueba de almacén crea dos variantes y valida una sola entrada con dos detalles. Hay pruebas de interrupción a mitad del alta y de pérdida de la confirmación de la entrada.

Se revisó visualmente el login en el navegador. Las pantallas con sesión se comprobaron en pruebas de componentes y navegación con respuestas HTTP de prueba. La integración con el Spring Boot y el MySQL de la laptop queda para la ejecución local descrita en `GUIA_PRUEBAS_Y_CAPTURAS.md`.

El lote de ingreso se probó desde los controles visibles de Nueva Operación. Las cantidades 4, 3 y 5 de las tallas 40, 41 y 43 se enviaron en un único movimiento. Se comprobó el historial y el stock devuelto para cada talla. Las pruebas adicionales cubren un Adizero que inicialmente solo tiene talla 42.
