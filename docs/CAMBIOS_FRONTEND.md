# Cambios del frontend

## Base conservada

Se mantuvo Angular, la configuración con componentes independientes, las carpetas `core`, `models` y `pages`, los servicios REST, los guards, el interceptor JWT y la organización de cada página en TypeScript, HTML y CSS.

## Diseño del informe de IHC

- Menú lateral blanco, logo Adidas y acciones principales negras.
- Login claro con “Bienvenido al sistema”.
- Zona de Ventas con catálogo por tarjetas, búsqueda y selección de talla.
- Almacén organizado en Balance de Stock, Nueva Operación, Agregar Producto, Historial, con acceso a zonas desde el balance.
- Proveedores con registro de proveedores y solicitud de pedidos.
- Centro operativo con alertas de stock, tareas asignadas y movimientos recientes según permisos.
- Perfil con información del trabajador y actualización de datos.
- Ajustes de tamaño de pantalla, navegación por teclado y diálogos nativos.

## Integración funcional

| Área | Trabajo realizado |
| --- | --- |
| Sesión | Validación de vencimiento, tolerancia a JSON de sesión inválido y cierre por 401 de la API propia |
| JWT | Token enviado únicamente a las rutas de la API configurada; conservación de la sesión ante errores de servicios ajenos |
| Catálogo | Agrupación de variantes por categoría, nombre y color; detalle de talla, stock e imagen |
| Ventas | Selección de talla en la ficha, carrito compartido entre catálogo y venta, acceso a similares por línea, validación de stock acumulado y total confirmado por el servidor |
| Pedidos | Producto/cantidad propuestos desde predicción, revisión de precio, recepción y cancelación |
| Almacén | Ingreso por modelo y color, cantidades por talla, total del lote, alta de tallas faltantes, un movimiento con varios detalles y stock por variante |
| Proveedores | Listar, crear, editar y eliminar; tratamiento de errores de referencias o duplicados |
| Tareas | Listar según cuenta, crear/asignar/editar/eliminar para administrador y cambiar estado con PATCH |
| Perfil | GET y PUT del perfil; PATCH de contraseña; actualización del nombre visible en la sesión |
| Demanda | Contrato snake_case, métricas, filtros, déficit y enlace al borrador de reposición |
| Similares | Acceso desde tarjeta, ficha y compra. Filtra por stock y precio, agrupa tallas repetidas y abre la ficha de la alternativa |

## Compatibilidad

Las fotografías de los nueve modelos de las capturas y el logo se sirven desde `public`. El frontend conserva las URLs de imagen del resto del catálogo. El alta con tallas usa `POST /api/productos` por variante y `POST /api/movimientos` para una entrada conjunta. El historial permite comprobar una entrada cuyo acuse de recibo se haya perdido.

El checklist y las guías de traslado se guardan a través de `/api/tareas`, con el trabajador y los permisos que valida Spring Boot. El estado de una guía registra su seguimiento. La cantidad de existencias corresponde al stock global por variante. La venta con varios artículos y el alta por tallas funcionan con el esquema MySQL original.
