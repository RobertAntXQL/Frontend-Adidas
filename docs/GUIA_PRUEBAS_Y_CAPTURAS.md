# Pruebas con tu backend y capturas para el informe

Ejecuta MySQL, Spring Boot, el servicio Python y Angular. Utiliza los usuarios de tu base de datos. Realiza las operaciones sobre una base de pruebas, porque una venta o una entrada sí modifica las existencias.

| Orden | Prueba | Resultado esperado | Captura sugerida |
| --- | --- | --- | --- |
| 1 | Abrir http://localhost:4200 | Login con el diseño del informe | Login completo |
| 2 | Ingresar con credenciales incorrectas | Mensaje de error y permanencia en login | Mensaje visible |
| 3 | Ingresar con una cuenta válida | Catálogo y menú de su rol | Menú y productos |
| 4 | Buscar un modelo y abrirlo | Tallas, stock y precio del catálogo | Detalle del producto |
| 5 | Consultar similares | Sugerencias con stock y talla, o estado sin alternativas | Diálogo de recomendaciones |
| 6 | Agregar un primer modelo y pulsar Ver similares sobre una zapatilla | La alternativa abre su propia ficha. Se puede elegir su talla y agregarla a la compra que ya tenía el primer modelo | Ficha de la alternativa y compra con dos líneas |
| 7 | Intentar agregar más unidades que las disponibles | Mensaje de stock insuficiente sin agregar esa cantidad | Validación de stock |
| 8 | Registrar una venta válida | Confirmación, historial y stock actualizado al consultar | Venta y balance antes/después |
| 9 | Abrir Almacén | Balance con etiquetas Óptimo/Reponer/Agotado | Tabla de existencias |
| 10 | Crear un modelo con 2 unidades en talla 38 y 3 en talla 42 | El balance muestra 2 y 3 por separado. La tarjeta del catálogo muestra 5 disponibles | Alta por tallas, balance y ficha |
| 11 | En Nueva Operación, elegir Ingreso y Adizero. Indicar 4 en talla 40, 3 en talla 41 y 5 en talla 43 y registrar | Total de 12 pares. Un movimiento con tres detalles. Cada stock aumenta en su cantidad | Distribución por tallas, total, balance antes/después e historial |
| 12 | Registrar un proveedor | Proveedor visible en la lista | Formulario y tabla |
| 13 | Solicitar pedido desde Proveedores | Queda en estado Pendiente hasta la recepción | Pedido registrado |
| 14 | Recibir el pedido en una zona | Pedido Recibido y stock actualizado | Estado y existencias |
| 15 | Cancelar otro pedido pendiente | Pedido Cancelado | Historial de pedidos |
| 16 | Asignar tarea como administrador | La tarea aparece con el usuario asignado | Centro operativo |
| 17 | Ingresar con el trabajador asignado y cambiar estado | PATCH guarda En progreso o Completada | Estado actualizado |
| 18 | Actualizar el perfil | Cambia el nombre y los datos; usuario y DNI siguen de solo lectura | Perfil actualizado |
| 19 | Generar una predicción semanal con historial suficiente | Demanda, déficit, MAE y RMSE del cálculo real | Resultados y evaluación |
| 20 | Abrir el historial de predicciones | Registros guardados en MySQL a través de Spring Boot | Tabla de historial |
| 21 | Preparar una reposición desde un producto con déficit | Se propone el producto y su cantidad en Pedidos; se debe revisar antes de registrar | Formulario preseleccionado |
| 22 | Probar horizonte mensual | La pantalla identifica que corresponde a cuatro semanas | Selector y resultado |
| 23 | Detener Python y generar una predicción | Error de cálculo sin un resultado nuevo inventado | Estado de error |
| 24 | Crear una solicitud de traslado como administrador, abrir su guía y marcarla en tránsito y recibida | La tarea asignada pasa de Pendiente a En progreso y Completada | Guía y estado actualizado |
| 25 | Ingresar como vendedor y abrir /predicciones directamente | Guard redirige al catálogo | Menú del vendedor y URL |

En las evidencias de machine learning utiliza el historial y las métricas obtenidos al ejecutar tu servicio Python. Los valores de las pruebas automáticas son datos artificiales para comprobar la interfaz y no son resultados de entrenamiento.

Aplica primero las correcciones de `Parche_ML_Adidas.zip` descritas en README. Inicia Python y comprueba `http://localhost:8000/docs`. Si cambia el inventario, actualiza la pantalla o vuelve a calcular la demanda.

## Archivos para evidenciar arquitectura

| Apartado | Captura en el editor |
| --- | --- |
| Organización | Carpetas `core`, `models`, `pages` y `environments` |
| JWT | `core/interceptors/auth-interceptor.ts` |
| Roles | `core/guards/auth-guard.ts` y `app.routes.ts` |
| Predicción | `core/services/prediccion.service.ts` y `pages/predicciones` |
| Recomendación | `core/services/producto.service.ts` y `pages/producto-similares` |
| Movimientos | `core/services/movimiento.service.ts` y `pages/almacen` |
| Contratos | `models/ml.model.ts` y `models/movimiento.model.ts` |

Al detener Python y volver a consultar similares, el parche de Spring devuelve 503 y se presenta el error con Reintentar. Cuando Python está activo y el catálogo no tiene otra opción compatible con stock, la respuesta válida es una lista vacía. Con historial insuficiente, la predicción devuelve 422.
