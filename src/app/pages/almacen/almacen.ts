import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, forkJoin } from 'rxjs';
import { ProductoService } from '../../core/services/producto.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { AlmacenService } from '../../core/services/almacen.service';
import { ProveedorService } from '../../core/services/proveedor.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import {
  Producto,
  Categoria,
  ProductoRequest,
  TALLAS_CALZADO,
  TALLAS_LETRAS,
  claveModelo,
  codigoPorTalla,
} from '../../models/producto.model';
import { Almacen as Zona } from '../../models/almacen.model';
import { Proveedor } from '../../models/proveedor.model';
import { MovimientoRequest, MovimientoResponse } from '../../models/movimiento.model';
import { ProductoForm } from '../producto-form/producto-form';
import { AltaModelo } from './alta-modelo';
type Pestaña = 'balance' | 'operacion' | 'historial' | 'producto' | 'zonas';
interface Linea {
  idProd: string;
  nombre: string;
  cantidad: number;
  precio: number | null;
  nueva?: ProductoRequest;
}
@Component({
  selector: 'app-almacen',
  imports: [FormsModule, DatePipe, CurrencyPipe, RouterLink, ProductoForm, AltaModelo],
  templateUrl: './almacen.html',
  styleUrl: './almacen.css',
})
export class Almacen implements OnInit {
  private productoService = inject(ProductoService);
  private categoriaService = inject(CategoriaService);
  private almacenService = inject(AlmacenService);
  private proveedorService = inject(ProveedorService);
  private movimientoService = inject(MovimientoService);
  private route = inject(ActivatedRoute);
  productos = signal<Producto[]>([]);
  categorias = signal<Categoria[]>([]);
  almacenes = signal<Zona[]>([]);
  proveedores = signal<Proveedor[]>([]);
  movimientos = signal<MovimientoResponse[]>([]);
  tab = signal<Pestaña>('balance');
  cargando = signal(true);
  guardando = signal(false);
  guardandoModelo = signal(false);
  error = signal('');
  mensaje = signal('');
  errorItem = signal('');
  busqueda = signal('');
  soloBajos = signal(false);
  tipoHistorial = signal('');
  zonaHistorial = signal('');
  tipo = signal<'Entrada' | 'Salida'>('Entrada');
  idAlma = signal('');
  idProv = signal('');
  motivo = signal('');
  productoSel = signal('');
  cantidad = signal<number | null>(1);
  precio = signal<number | null>(null);
  cantidadesIngreso = signal<Record<string, number | null>>({});
  tallasAdicionales = signal<string[]>([]);
  tallaExtra = '';
  verificarMovimiento = signal(false);
  private movimientoPendiente: MovimientoRequest | null = null;
  items = signal<Linea[]>([]);
  formularioAbierto = signal(false);
  productoEditando = signal<Producto | null>(null);
  zonaEditando = signal<string | null>(null);
  letraZona = '';
  descripcionZona = '';
  guardandoZona = signal(false);
  errorZona = signal('');
  modelosIngreso = computed(() => {
    const grupos = new Map<string, Producto[]>();
    for (const p of this.productos()) {
      const clave = claveModelo(p);
      const variantes = grupos.get(clave) ?? [];
      variantes.push(p);
      grupos.set(clave, variantes);
    }
    return [...grupos.values()]
      .map((variantes) => ({ base: variantes[0], variantes }))
      .sort(
        (a, b) =>
          a.base.nombre.localeCompare(b.base.nombre, 'es') ||
          (a.base.color ?? '').localeCompare(b.base.color ?? '', 'es'),
      );
  });
  modeloIngreso = computed(() =>
    this.modelosIngreso().find((m) => m.variantes.some((p) => p.idProd === this.productoSel())),
  );
  categoriaIngreso = computed(() =>
    this.categorias().find((c) => c.idCategoria === this.modeloIngreso()?.base.idCategoria),
  );
  tallasIngreso = computed(() => {
    const variantes = this.modeloIngreso()?.variantes ?? [];
    if (!variantes.length) return [];
    const tipo = this.categoriaIngreso()?.tipoTalla;
    const habituales =
      tipo === 'NUMERICA' ? TALLAS_CALZADO : tipo === 'LETRAS' ? TALLAS_LETRAS : [];
    const tallas = [
      ...new Set([
        ...habituales,
        ...variantes.map((p) => p.talla || 'Única'),
        ...this.tallasAdicionales(),
      ]),
    ];
    if (tipo === 'NUMERICA') tallas.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    return tallas.flatMap((talla) => {
      const existentes = variantes.filter((p) => (p.talla || 'Única') === talla);
      return existentes.length
        ? existentes.map((p) => ({
            clave: p.idProd,
            talla,
            producto: p as Producto | null,
            duplicada: existentes.length > 1,
          }))
        : [{ clave: 'talla-' + talla, talla, producto: null as Producto | null, duplicada: false }];
    });
  });
  totalIngreso = computed(() =>
    Object.values(this.cantidadesIngreso()).reduce<number>(
      (total, n) => total + (Number.isFinite(n) ? Number(n) : 0),
      0,
    ),
  );
  totalOperacion = computed(() => this.items().reduce((total, i) => total + i.cantidad, 0));
  operacionBloqueada = computed(() => this.guardando() || this.verificarMovimiento());
  bajos = computed(() => this.productos().filter((p) => p.stock <= p.stockMinimo));
  balance = computed(() =>
    this.productos()
      .filter(
        (p) =>
          (!this.soloBajos() || p.stock <= p.stockMinimo) &&
          [p.codigo, p.nombre, p.talla, p.color]
            .join(' ')
            .toLocaleLowerCase()
            .includes(this.busqueda().trim().toLocaleLowerCase()),
      )
      .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es')),
  );
  filas = computed(() =>
    this.movimientos()
      .filter(
        (m) =>
          (!this.tipoHistorial() || m.movimiento.tipo === this.tipoHistorial()) &&
          (!this.zonaHistorial() || m.movimiento.idAlma === this.zonaHistorial()),
      )
      .flatMap((m) =>
        m.items.map((d) => ({
          movimiento: m.movimiento,
          detalle: d,
          producto: this.productos().find((p) => p.idProd === d.idProduc),
        })),
      ),
  );
  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    if (q.get('pestana') === 'producto') this.tab.set('producto');
    if (q.get('producto')) {
      this.tab.set('operacion');
      this.productoSel.set(q.get('producto')!);
      this.motivo.set('Reposición de stock');
    }
    this.cargar();
  }
  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      productos: this.productoService.listar(),
      categorias: this.categoriaService.listar(),
      almacenes: this.almacenService.listar(),
      proveedores: this.proveedorService.listar(),
      movimientos: this.movimientoService.listar(),
    }).subscribe({
      next: (d) => {
        this.productos.set(d.productos);
        this.categorias.set(d.categorias);
        this.almacenes.set(d.almacenes);
        this.proveedores.set(d.proveedores);
        this.movimientos.set(d.movimientos);
        if (!this.idAlma() && d.almacenes.length === 1) this.idAlma.set(d.almacenes[0].idAlma);
        if (this.productoSel()) this.alElegirProducto(this.productoSel());
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar la información del almacén.'));
      },
    });
  }
  alElegirProducto(id: string): void {
    this.productoSel.set(id);
    this.precio.set(this.productos().find((p) => p.idProd === id)?.precioCompra ?? null);
    this.cantidadesIngreso.set({});
    this.tallasAdicionales.set([]);
    this.tallaExtra = '';
    this.errorItem.set('');
  }
  cambiarTipo(tipo: 'Entrada' | 'Salida'): void {
    if (this.items().length || this.operacionBloqueada()) return;
    this.tipo.set(tipo);
    this.alElegirProducto('');
    this.cantidad.set(1);
  }
  cantidadPorTalla(clave: string, cantidad: number | null): void {
    this.cantidadesIngreso.update((cantidades) => ({ ...cantidades, [clave]: cantidad }));
  }
  agregarTallaIngreso(): void {
    const talla = this.tallaExtra.trim().replace(',', '.');
    if (
      !/^\d+(?:\.\d+| \d+\/[1-9]\d*)?$/.test(talla) ||
      talla.length > 20 ||
      this.tallasIngreso().some((fila) => fila.talla.replace(',', '.') === talla)
    ) {
      this.errorItem.set('Ingresa otra talla numérica, por ejemplo 45 o 42.5.');
      return;
    }
    this.tallasAdicionales.update((tallas) => [...tallas, talla]);
    this.tallaExtra = '';
    this.errorItem.set('');
  }
  etiqueta(p: Producto): string {
    return p.nombre + ' · ' + (p.talla || 'Única') + ' · ' + p.codigo;
  }
  nombreAlmacen(id: string): string {
    const a = this.almacenes().find((a) => a.idAlma === id);
    return a ? 'Zona ' + a.letraZona : id;
  }
  agregar(): void {
    if (this.operacionBloqueada()) return;
    this.errorItem.set('');
    const p = this.productos().find((p) => p.idProd === this.productoSel());
    const cantidad = Number(this.cantidad());
    const precio = this.precio();
    if (
      precio !== null &&
      (!Number.isFinite(precio) ||
        precio < 0 ||
        precio > 99999999.99 ||
        Math.abs(precio * 100 - Math.round(precio * 100)) > 0.000001)
    ) {
      this.errorItem.set('El precio debe ser positivo o cero y tener como máximo dos decimales.');
      return;
    }
    if (this.tipo() === 'Entrada') {
      this.agregarIngreso();
      return;
    }
    if (!p || !Number.isInteger(cantidad) || cantidad <= 0 || cantidad > 2147483647) {
      this.errorItem.set('Selecciona un producto y una cantidad entera mayor a cero.');
      return;
    }
    if (this.items().some((i) => i.idProd === p.idProd)) {
      this.errorItem.set(
        'Este producto ya está en la operación. Quítalo para modificar su cantidad.',
      );
      return;
    }
    if (this.tipo() === 'Salida' && cantidad > p.stock) {
      this.errorItem.set('La cantidad supera el stock disponible: ' + p.stock + '.');
      return;
    }
    this.items.update((lista) => [
      ...lista,
      { idProd: p.idProd, nombre: this.etiqueta(p), cantidad, precio },
    ]);
    this.productoSel.set('');
    this.cantidad.set(1);
    this.precio.set(null);
  }
  private agregarIngreso(): void {
    const modelo = this.modeloIngreso();
    if (!modelo) {
      this.errorItem.set('Selecciona el modelo que ingresa al almacén.');
      return;
    }
    const lineas: Linea[] = [];
    for (const fila of this.tallasIngreso()) {
      const cantidad = this.cantidadesIngreso()[fila.clave] ?? 0;
      if (
        !Number.isInteger(cantidad) ||
        cantidad < 0 ||
        cantidad > 2147483647 ||
        cantidad + (fila.producto?.stock ?? 0) > 2147483647
      ) {
        this.errorItem.set(
          'Revisa la cantidad de la talla ' +
            fila.talla +
            '. Debe ser un entero válido mayor o igual a cero.',
        );
        return;
      }
      if (!cantidad) continue;
      const base = modelo.base;
      const talla = fila.talla === 'Única' ? null : fila.talla;
      const sufijo = base.talla ? codigoPorTalla('', base.talla) : '';
      const codigoBase =
        sufijo && base.codigo.endsWith(sufijo) ? base.codigo.slice(0, -sufijo.length) : base.codigo;
      const codigo = fila.producto?.codigo ?? codigoPorTalla(codigoBase, talla);
      if (codigo.length > 50) {
        this.errorItem.set(
          'El código para la talla ' +
            fila.talla +
            ' supera los 50 caracteres. Registra esa variante desde Agregar Producto.',
        );
        return;
      }
      const idProd = fila.producto?.idProd ?? 'nueva-' + codigo;
      if (this.items().some((i) => i.idProd === idProd)) {
        this.errorItem.set(
          'La talla ' +
            fila.talla +
            ' de este modelo ya está en la operación. Quita su línea para cambiar la cantidad.',
        );
        return;
      }
      const nueva: ProductoRequest | undefined = fila.producto
        ? undefined
        : {
            idCategoria: base.idCategoria,
            codigo,
            nombre: base.nombre,
            talla,
            color: base.color,
            precioCompra: this.precio() ?? base.precioCompra,
            precioVenta: base.precioVenta,
            stockMinimo: base.stockMinimo,
            imagenUrl: modelo.variantes.find((p) => p.imagenUrl)?.imagenUrl ?? null,
          };
      lineas.push({
        idProd,
        nombre: base.nombre + ' · Talla ' + fila.talla + ' · ' + codigo,
        cantidad,
        precio: this.precio(),
        nueva,
      });
    }
    if (!lineas.length) {
      this.errorItem.set('Distribuye las unidades que ingresan en al menos una talla.');
      return;
    }
    this.items.update((items) => [...items, ...lineas]);
    this.alElegirProducto('');
  }
  quitar(id: string): void {
    if (!this.operacionBloqueada()) this.items.update((l) => l.filter((i) => i.idProd !== id));
  }
  registrar(): void {
    if (this.operacionBloqueada()) return;
    this.error.set('');
    this.mensaje.set('');
    if (!this.idAlma() || !this.motivo().trim()) {
      this.error.set('Selecciona un almacén e indica el motivo.');
      return;
    }
    if (this.productoSel()) {
      this.agregar();
      if (this.errorItem()) return;
    }
    if (this.items().length === 0) {
      this.error.set('Selecciona el almacén, indica un motivo y agrega al menos un producto.');
      return;
    }
    if (
      this.tipo() === 'Salida' &&
      this.items().some(
        (i) => i.cantidad > (this.productos().find((p) => p.idProd === i.idProd)?.stock ?? 0),
      )
    ) {
      this.error.set(
        'Una cantidad supera el stock disponible. Revisa las cantidades de la operación.',
      );
      return;
    }
    this.guardando.set(true);
    if (this.items().some((i) => i.nueva)) {
      this.crearTallasNuevas()
        .then(() => this.enviarMovimiento())
        .catch((err) => {
          this.guardando.set(false);
          this.error.set(
            err instanceof HttpErrorResponse
              ? mensajeError(
                  err,
                  'No se pudieron preparar todas las tallas. Puedes reintentar el ingreso.',
                )
              : err.message,
          );
        });
    } else this.enviarMovimiento();
  }
  private async crearTallasNuevas(): Promise<void> {
    const catalogo = await firstValueFrom(this.productoService.listar());
    for (const linea of this.items()) {
      const datos = linea.nueva;
      if (!datos) continue;
      const coincidencias = catalogo.filter(
        (p) => claveModelo(p) === claveModelo(datos) && p.talla === datos.talla,
      );
      if (coincidencias.length > 1)
        throw new Error(
          'Hay varios códigos para la talla ' +
            datos.talla +
            '. Actualiza el balance y revisa el modelo antes de continuar.',
        );
      const codigoOcupado = catalogo.find(
        (p) => p.codigo.toUpperCase() === datos.codigo.toUpperCase(),
      );
      if (codigoOcupado && !coincidencias.includes(codigoOcupado))
        throw new Error(
          'El código ' +
            datos.codigo +
            ' pertenece a otro producto. Revisa el balance antes de continuar.',
        );
      const guardada =
        coincidencias[0] ?? (await firstValueFrom(this.productoService.crear(datos)));
      this.items.update((items) =>
        items.map((i) =>
          i === linea
            ? { ...i, idProd: guardada.idProd, nombre: this.etiqueta(guardada), nueva: undefined }
            : i,
        ),
      );
      if (!catalogo.some((p) => p.idProd === guardada.idProd)) catalogo.push(guardada);
    }
    this.productos.set(catalogo);
  }
  private enviarMovimiento(): void {
    const datos: MovimientoRequest = {
      tipo: this.tipo(),
      idAlma: this.idAlma(),
      idProv: this.idProv() || null,
      motivo: this.motivo().trim().slice(0, 160) + ' · ' + crypto.randomUUID(),
      items: this.items().map((i) => ({
        idProd: i.idProd,
        cantidad: i.cantidad,
        precio: i.precio,
      })),
    };
    this.movimientoPendiente = datos;
    this.movimientoService.registrar(datos).subscribe({
      next: () => this.operacionRegistrada(),
      error: (err) => {
        this.guardando.set(false);
        this.verificarMovimiento.set(err.status === 0 || err.status >= 500);
        this.error.set(
          this.verificarMovimiento()
            ? 'Se perdió la confirmación de la operación. Pulsa Comprobar en historial para revisar si se registró.'
            : mensajeError(err, 'No se pudo registrar la operación.'),
        );
      },
    });
  }
  private operacionRegistrada(): void {
    const unidades = this.totalOperacion();
    this.guardando.set(false);
    this.verificarMovimiento.set(false);
    this.movimientoPendiente = null;
    this.items.set([]);
    this.alElegirProducto('');
    this.motivo.set('');
    this.idProv.set('');
    this.mensaje.set(
      'Operación registrada. El stock fue actualizado en ' +
        unidades +
        ' unidades, según cada talla.',
    );
    this.tab.set('historial');
    this.cargar();
  }
  comprobarMovimiento(): void {
    const pendiente = this.movimientoPendiente;
    if (!pendiente || this.guardando()) return;
    this.guardando.set(true);
    this.movimientoService.listar().subscribe({
      next: (historial) => {
        this.guardando.set(false);
        if (historial.some((m) => m.movimiento.motivo === pendiente.motivo))
          this.operacionRegistrada();
        else
          this.error.set(
            'La operación aún no figura en el historial. Comprueba nuevamente o revisa el balance antes de registrar otra operación.',
          );
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(mensajeError(err, 'No se pudo comprobar el historial.'));
      },
    });
  }
  modeloGuardado(): void {
    this.guardandoModelo.set(false);
    this.mensaje.set('Modelo registrado. El stock de cada talla ya figura en el balance.');
    this.tab.set('balance');
    this.cargar();
  }
  abrirProducto(p: Producto | null = null): void {
    this.productoEditando.set(p);
    this.formularioAbierto.set(true);
  }
  productoGuardado(): void {
    this.formularioAbierto.set(false);
    this.mensaje.set(
      this.productoEditando()
        ? 'Datos del producto actualizados.'
        : 'Variante registrada con stock cero.',
    );
    this.tab.set('balance');
    this.cargar();
  }
  editarZona(a: Zona): void {
    this.zonaEditando.set(a.idAlma);
    this.letraZona = a.letraZona;
    this.descripcionZona = a.descripcion || '';
  }
  cancelarZona(form?: NgForm): void {
    this.zonaEditando.set(null);
    this.letraZona = '';
    this.descripcionZona = '';
    form?.resetForm();
  }
  guardarZona(form: NgForm): void {
    if (this.guardandoZona()) return;
    this.errorZona.set('');
    if (form.invalid) {
      form.form.markAllAsTouched();
      this.errorZona.set('La zona debe identificarse con una letra de A a Z.');
      return;
    }
    const id = this.zonaEditando();
    const datos = {
      letraZona: this.letraZona.toUpperCase(),
      descripcion: this.descripcionZona.trim() || null,
    };
    this.guardandoZona.set(true);
    (id ? this.almacenService.actualizar(id, datos) : this.almacenService.crear(datos)).subscribe({
      next: () => {
        this.guardandoZona.set(false);
        this.cancelarZona(form);
        this.mensaje.set('Zona guardada.');
        this.cargar();
      },
      error: (err) => {
        this.guardandoZona.set(false);
        this.errorZona.set(mensajeError(err, 'No se pudo guardar la zona.'));
      },
    });
  }
  eliminarZona(a: Zona): void {
    if (this.guardandoZona() || !confirm('¿Eliminar la zona ' + a.letraZona + '?')) return;
    this.guardandoZona.set(true);
    this.errorZona.set('');
    this.almacenService.eliminar(a.idAlma).subscribe({
      next: () => {
        this.guardandoZona.set(false);
        this.cancelarZona();
        this.idAlma.set('');
        this.cargar();
      },
      error: (err) => {
        this.guardandoZona.set(false);
        this.errorZona.set(mensajeError(err, 'No se pudo eliminar la zona.'));
      },
    });
  }
}
