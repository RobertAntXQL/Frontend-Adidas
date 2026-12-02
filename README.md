# Adidas · Gestión de inventarios

Frontend Angular adaptado al backend original Spring Boot/MySQL del proyecto. Las pantallas reproducen el diseño de las capturas de Interacción Humano-Computador. El catálogo y las operaciones usan los datos que devuelve Spring Boot.

## Ejecutar en tu laptop

1. Extrae el ZIP. Abre una terminal dentro de `adidas-inventario-fe-main`, donde está `package.json`.
2. Comprueba tu versión de Node con `node --version`. Esta entrega se verificó con **Node 24.22.3**. La versión de Angular del archivo de bloqueo es 22.3.0 y acepta Node `^22.22.3`, `^24.15.0` o `>=26.0.0`.
3. Instala las dependencias y abre Angular.

```bash
npm ci
npm start
```

Abre **http://localhost:4200** e ingresa con una cuenta de tu backend.

Para probar los módulos en la laptop, inicia estos servicios.

| Componente | Dirección habitual | Uso |
| --- | --- | --- |
| MySQL | localhost:3307 / adidas_app25 | Datos del sistema |
| Spring Boot original | http://localhost:8080 | Autenticación y APIs REST |
| Python de `adidas-recomendador` | http://127.0.0.1:8000 | Predicción y recomendaciones |
| Angular | http://localhost:4200 | Pantallas del trabajador |

Para iniciar el contenedor MySQL existente, ejecuta el siguiente comando.

```bash
docker start mi-mysql-adidas
```

Ejecuta el backend desde Spring Tools con sus variables `ADIDAS_DB_PASSWORD` y `ADIDAS_JWT_SECRET`. Para el servicio Python, activa el entorno virtual que contiene las dependencias del recomendador y ejecuta el siguiente comando.

```bash
uvicorn main:app --host 127.0.0.1 --port 8000
```

Ese comando se ejecuta dentro de `adidas-recomendador`. El frontend consulta Spring Boot, que se comunica con Python.

## Conexión y configuración

- En desarrollo, `src/environments/environment.development.ts` usa rutas relativas `/api`.
- `proxy.conf.json` reenvía esas peticiones a `http://127.0.0.1:8080`. Cambia ese destino si tu backend tiene otro puerto.
- La configuración de producción está en `src/environments/environment.ts`. Actualmente apunta a `http://localhost:8080`, para el backend local. Si publicas la aplicación, configura allí la dirección HTTPS de tu backend y sus orígenes CORS.
- `npm start` conserva el servidor Angular de desarrollo en el puerto habitual 4200.
- `scripts/dev.mjs` adapta los argumentos de previsualización a Angular CLI. No interviene en las APIs ni en la autenticación.
- La aplicación mantiene las rutas SSR en modo cliente, como en el proyecto recibido, porque la sesión del trabajador se almacena en el navegador.

## Pantallas y permisos de la interfaz

| Pantalla | Administrador | Almacenero | Vendedor |
| --- | --- | --- | --- |
| Zona de Ventas y consulta de similares | Sí | Sí | Sí |
| Registrar ventas y ver su historial | Sí | — | Sí |
| Almacén: balance, operaciones, productos, historial y zonas | Sí | Sí | — |
| Proveedores y pedidos | Sí | Sí | — |
| Predicción de demanda y preparación de reposición | Sí | Sí | — |
| Tareas | Todas; crear, editar, asignar y eliminar | Las que devuelve el backend para su cuenta | Las que devuelve el backend para su cuenta |
| Perfil y cambio de contraseña propia | Sí | Sí | Sí |

Los guards y el menú controlan la navegación del frontend. Spring Security sigue siendo la autoridad para aceptar o rechazar cada petición.

## Probar una venta desde el catálogo

1. En **Zona de Ventas**, abre un modelo. La tarjeta muestra su foto, el precio y la suma del stock de sus tallas del mismo color.
2. Selecciona una talla disponible y pulsa **Agregar a la compra**. El catálogo vuelve a mostrarse con el contador actualizado.
3. Para ofrecer una alternativa, pulsa **Ver similares** en una tarjeta o **Ver productos similares** en su ficha. **Ver modelo y tallas** abre esa alternativa con las existencias reales del catálogo.
4. Agrega otra talla o modelo y abre **Ver compra**. Revisa las líneas, ajusta las cantidades e indica el almacén y la forma de pago. **Confirmar y registrar venta** envía un único pedido de venta con todos sus ítems a `POST /api/ventas`.
5. El borrador permanece mientras navegas en la pestaña. Confirmar la venta, cerrar sesión o recargar la aplicación termina ese borrador.

## Operaciones de almacén

- **Balance de Stock** ordena por código y muestra las unidades y el estado de reposición. Pulsa un código para editar la variante. En **Opciones de inventario** se encuentran las zonas, los filtros y el acceso a la predicción.
- **Nueva Operación → Ingreso** permite elegir un modelo y color, repartir el lote entre sus tallas y revisar el total. Por ejemplo, 4 pares de talla 40, 3 de talla 41 y 5 de talla 43 forman un ingreso de 12 pares. Puedes incorporar otro modelo al mismo lote. Cada talla conserva su propio stock y detalle en el historial.
- Si una talla del ingreso falta en el catálogo, se registra una variante con los datos y precios del modelo elegido y después se incluye en la entrada conjunta. Las altas interrumpidas conservan las variantes ya creadas. El stock se modifica al confirmar el movimiento.
- **Nueva Operación → Salida** permite seleccionar el código y la talla para registrar un ajuste. **Otros datos y operación con varios productos** permite incluir otras líneas.
- **Agregar Producto** crea un código por talla con cantidad positiva y registra una entrada con todas las variantes. También admite tallas numéricas adicionales, tallas en letras y productos de talla única según la categoría. Una variante nueva usa el mínimo inicial de ocho unidades, que se puede editar desde el balance.
- Si se interrumpe el alta, **Reanudar alta** continúa con los códigos pendientes. Si se pierde la confirmación de la entrada, **Comprobar entrada** busca su referencia en el historial. Las variantes ya creadas pueden consultarse en el balance.
- Los traslados de **Tareas** se guardan como solicitudes asignadas a un trabajador. La guía identifica origen, destino, producto y cantidad. Confirmar recepción actualiza la tarea. El backend original lleva el stock global por variante.

## Machine learning integrado

### Predicción de demanda

- Usa `POST /api/predicciones/generar?horizonte=SEMANAL` o `MENSUAL`.
- El algoritmo está en el Python original: `RandomForestRegressor`.
- La pantalla muestra unidades estimadas por producto/talla, stock al calcular, déficit, MAE y RMSE.
- El horizonte `MENSUAL` de esta versión equivale a cuatro semanas; la interfaz lo indica.
- El botón **Preparar reposición** propone el producto y el déficit en el formulario de pedidos. El trabajador revisa cantidad, proveedor y precio antes de registrar.
- `GET /api/predicciones/historial` devuelve los últimos 20 registros de productos. No es un listado de 20 ejecuciones completas.
- Se recomienda disponer de al menos seis meses de ventas. El frontend no genera ventas históricas ni resultados de entrenamiento.

### Apoyo al vendedor

- Usa `GET /api/productos/{id}/similares` de Spring Boot, que devuelve una lista.
- La corrección de Python filtra por categoría y uso del calzado antes de ordenar. Las familias actuales se clasifican mediante reglas comerciales explícitas en `PERFILES_CALZADO`; una familia nueva necesita revisión antes de recibir alternativas.
- La afinidad combina TF-IDF/similitud del coseno de nombre y color con cercanía de precios. Puede devolver menos de tres opciones cuando no hay más alternativas válidas.
- La pantalla cruza esas sugerencias con el catálogo actual y muestra productos de la misma categoría, con stock y precio de venta registrado. Muestra la talla para que el vendedor compruebe si corresponde a la solicitud.
- El porcentaje de afinidad no es una probabilidad de compra. Estas recomendaciones comparan el catálogo; no representan compras conjuntas.
- El catálogo incluye las nueve fotografías de calzado de la referencia. Los productos nuevos usan su URL de imagen. Cuando falta una foto utilizable, se muestra el recurso neutro «Sin imagen de producto».
- El parche de ML adjunto excluye otras tallas del producto base antes de ordenar y agrupa las tallas de cada alternativa antes de aplicar el límite. Spring diferencia la lista vacía de una desconexión mediante HTTP 503, y la pantalla permite reintentar.

## Base de datos

Este frontend no incorpora tablas ni columnas nuevas. Usa el esquema del backend original, incluida la tabla **predicciones_demanda** de nueve campos. Si ya ejecutaste el SQL compatible enviado en el chat, no necesitas otra migración para estas pantallas.

Las tablas de tareas, trabajadores, usuarios, almacenes, movimientos y proveedores ya pertenecen al backend original. No se incluyen archivos SQL en esta entrega.

## Arquitectura conservada

| Ubicación | Responsabilidad |
| --- | --- |
| `src/app/core/services` | Peticiones HTTP y sesión |
| `src/app/core/guards` | Acceso por sesión y rol |
| `src/app/core/interceptors` | Bearer JWT y respuesta a sesiones vencidas |
| `src/app/models` | Contratos tipados de las APIs |
| `src/app/pages` | Componentes con archivos `.ts`, `.html` y `.css` |
| `src/app/core/components/layout` | Menú y contenedor de las pantallas |
| `src/app/core/components/modal` | Diálogos con foco y cierre mediante Escape |
| `src/environments` | Dirección del backend |

Las páginas se cargan al navegar. Las operaciones siguen pasando por los servicios del proyecto.

## Comprobaciones

```bash
npm run build
npm run test:ci
```

Consulta `docs/VALIDACION.md` para conocer exactamente qué se probó y sus límites. `docs/GUIA_PRUEBAS_Y_CAPTURAS.md` explica cómo comprobarlo con tu backend y qué capturas tomar.

## Correcciones del servicio de ML

Aplica los cuatro archivos de producción incluidos en `Parche_ML_Adidas.zip` sobre el backend original y reinicia Spring Boot y Python. El archivo `LEEME.md` de ese parche contiene sus rutas y los pasos. Las rutas REST y las tablas siguen siendo las del proyecto original.

El `forecasting.py` corregido cuenta únicamente las ventas vigentes de calzado. Completa con cero las semanas cerradas sin ventas de cada variante, omite la semana en curso para entrenar y reserva las últimas cuatro semanas completas para evaluar. Se necesitan al menos nueve semanas completas desde la primera venta de una variante para disponer de cuatro retardos, entrenamiento y evaluación. La recomendación para el proyecto sigue siendo seis meses o más. Las variantes más nuevas se incorporan a la predicción cuando cuentan con historial suficiente.

El horizonte comienza el próximo lunes. MENSUAL suma cuatro semanas y el modelo permite estimar cero unidades. La evaluación mostrada corresponde a predicciones semanales. Spring guarda juntas las predicciones de una respuesta y transmite el estado 422 cuando falta historial.

Si `http://localhost:8000/docs` no carga en el navegador de Ubuntu, inicia Uvicorn dentro de `adidas-recomendador` y conserva abierta esa terminal. Una respuesta de historial insuficiente requiere más ventas registradas para entrenar. Las recomendaciones solo requieren el catálogo con productos compatibles y disponibles.
