import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { CurrencyPipe, DatePipe, SlicePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { PedidoService } from '../../core/services/pedido.service';
import { ProductoService } from '../../core/services/producto.service';
import { ProveedorService } from '../../core/services/proveedor.service';
import { AlmacenService } from '../../core/services/almacen.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Producto } from '../../models/producto.model';
import { Proveedor } from '../../models/proveedor.model';
import { Almacen } from '../../models/almacen.model';
import { PedidoRequest, PedidoResponse } from '../../models/pedido.model';

interface ItemPedido {
  idProd: string;
  nombre: string;
  cantidad: number;
  precio: number;
}

@Component({
  selector: 'app-pedidos',
  imports: [FormsModule, CurrencyPipe, DatePipe, SlicePipe],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class Pedidos implements OnInit {
  private pedidoService = inject(PedidoService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private productoPendiente: string | null = null;
  private proveedorPendiente: string | null = null;
  private cantidadPendiente = 1;
  desdePrediccion = signal(false);
  cargandoPedidos = signal(true);
  cargandoDatos = signal(true);
  private productoService = inject(ProductoService);
  private proveedorService = inject(ProveedorService);
  private almacenService = inject(AlmacenService);

  // Datos del servidor
  pedidos = signal<PedidoResponse[]>([]);
  productos = signal<Producto[]>([]);
  proveedores = signal<Proveedor[]>([]);
  almacenes = signal<Almacen[]>([]);

  // Estado de la pantalla
  error = signal('');
  mensaje = signal('');
  errorItem = signal('');
  guardando = signal(false);
  procesando = signal<string | null>(null); // id del pedido en proceso

  // Formulario del pedido
  idProv = signal('');
  observacion = signal('');
  productoSel = signal('');
  cantidad = signal<number | null>(1);
  precio = signal<number | null>(null);
  items = signal<ItemPedido[]>([]);

  // Almacén donde se recibirá la mercadería
  idAlmaRecepcion = signal('');

  total = computed(() => this.items().reduce((suma, i) => suma + i.cantidad * i.precio, 0));

  private nombresProducto = computed(
    () => new Map(this.productos().map((p) => [p.idProd, this.etiquetaProducto(p)])),
  );
  private nombresProveedor = computed(
    () => new Map(this.proveedores().map((p) => [p.idProv, p.razonSocial])),
  );

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      this.productoPendiente = q.get('producto');
      this.proveedorPendiente = q.get('proveedor');
      const cantidad = Number(q.get('cantidad') || 1);
      this.cantidadPendiente =
        Number.isInteger(cantidad) && cantidad > 0 && cantidad <= 2147483647 ? cantidad : 1;
      this.desdePrediccion.set(q.get('origen') === 'prediccion');
      this.observacion.set(
        (
          q.get('observacion') ||
          (this.desdePrediccion() ? 'Reposición basada en predicción de demanda' : '')
        ).slice(0, 200),
      );
      this.aplicarSeleccion();
    });
    this.cargarPedidos();
    this.cargarProductos();

    this.proveedorService.listar().subscribe({
      next: (data) => {
        this.proveedores.set(data);
        this.aplicarSeleccion();
      },
      error: (err: HttpErrorResponse) =>
        this.error.set(mensajeError(err, 'No se pudieron cargar los proveedores.')),
    });

    this.almacenService.listar().subscribe({
      next: (data) => {
        this.almacenes.set(data);
        if (data.length === 1) this.idAlmaRecepcion.set(data[0].idAlma);
      },
      error: (err) => this.error.set(mensajeError(err, 'No se pudieron cargar los almacenes.')),
    });
  }

  cargarPedidos(): void {
    this.pedidoService.listar().subscribe({
      next: (data) => {
        this.pedidos.set(data);
        this.cargandoPedidos.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargandoPedidos.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar el historial de pedidos.'));
      },
    });
  }

  cargarProductos(): void {
    this.productoService.listar().subscribe({
      next: (data) => {
        this.productos.set(data);
        this.cargandoDatos.set(false);
        this.aplicarSeleccion();
      },
      error: (err) => {
        this.cargandoDatos.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar el catálogo.'));
      },
    });
  }

  etiquetaProducto(p: Producto): string {
    return p.talla ? `${p.nombre} - T. ${p.talla}` : p.nombre;
  }

  nombreProducto(idProd: string): string {
    return this.nombresProducto().get(idProd) ?? idProd;
  }

  nombreProveedor(idProv: string): string {
    return this.nombresProveedor().get(idProv) ?? idProv;
  }

  // Al elegir un producto se propone su último precio de compra
  alElegirProducto(idProd: string): void {
    this.productoSel.set(idProd);
    const prod = this.productos().find((p) => p.idProd === idProd);
    this.precio.set(prod?.precioCompra ?? null);
  }

  agregarItem(): void {
    if (this.guardando()) return;
    this.errorItem.set('');
    const idProd = this.productoSel();
    const cant = Number(this.cantidad());
    const precio = this.precio();

    if (!idProd) {
      this.errorItem.set('Seleccione un producto.');
      return;
    }
    if (!Number.isInteger(cant) || cant <= 0) {
      this.errorItem.set('La cantidad debe ser un número entero mayor a 0.');
      return;
    }
    if (
      precio === null ||
      !Number.isFinite(Number(precio)) ||
      Number(precio) < 0 ||
      Number(precio) > 99999999.99 ||
      Math.abs(Number(precio) * 100 - Math.round(Number(precio) * 100)) > 0.000001
    ) {
      this.errorItem.set('Indique un precio de compra válido (0 o mayor).');
      return;
    }
    if (this.items().some((i) => i.idProd === idProd)) {
      this.errorItem.set('Ese producto ya está en la lista. Quítelo para cambiar sus datos.');
      return;
    }

    const prod = this.productos().find((p) => p.idProd === idProd);
    if (!prod) return;

    this.items.update((lista) => [
      ...lista,
      { idProd, nombre: this.etiquetaProducto(prod), cantidad: cant, precio: Number(precio) },
    ]);

    this.productoSel.set('');
    this.cantidad.set(1);
    this.precio.set(null);
  }

  quitarItem(idProd: string): void {
    if (this.guardando()) return;
    this.items.update((lista) => lista.filter((i) => i.idProd !== idProd));
  }

  crearPedido(): void {
    if (this.guardando()) return;
    this.error.set('');

    if (!this.idProv()) {
      this.error.set('Seleccione un proveedor.');
      return;
    }
    if (this.items().length === 0) {
      this.error.set('Agregue al menos un producto.');
      return;
    }

    const datos: PedidoRequest = {
      idProv: this.idProv(),
      observacion: this.observacion().trim() || null,
      items: this.items().map((i) => ({
        idProd: i.idProd,
        cantidad: i.cantidad,
        precioCompra: i.precio,
      })),
    };

    this.guardando.set(true);

    this.pedidoService.crear(datos).subscribe({
      next: () => {
        this.guardando.set(false);
        this.items.set([]);
        this.idProv.set('');
        this.desdePrediccion.set(false);
        this.observacion.set('');
        this.errorItem.set('');
        this.cargarPedidos();
        this.avisar('Pedido registrado. Quedó en estado Pendiente.');
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(mensajeError(err, 'No se pudo registrar el pedido.'));
      },
    });
  }

  recibir(pedido: PedidoResponse): void {
    if (this.procesando() || this.guardando()) return;
    this.error.set('');

    if (!this.idAlmaRecepcion()) {
      this.error.set('Seleccione el almacén de recepción.');
      return;
    }
    if (!confirm('¿Confirmar la recepción? El stock de los productos aumentará.')) return;

    const id = pedido.pedido.idPedido;
    this.procesando.set(id);

    this.pedidoService.recibir(id, this.idAlmaRecepcion()).subscribe({
      next: () => {
        this.procesando.set(null);
        this.cargarPedidos();
        this.cargarProductos(); // el stock cambió
        this.avisar('Pedido recibido. El stock fue actualizado.');
      },
      error: (err: HttpErrorResponse) => {
        this.procesando.set(null);
        this.error.set(mensajeError(err, 'No se pudo recibir el pedido.'));
      },
    });
  }

  cancelar(pedido: PedidoResponse): void {
    if (this.procesando() || this.guardando()) return;
    this.error.set('');

    if (!confirm('¿Cancelar este pedido? Esta acción no se puede deshacer.')) return;

    const id = pedido.pedido.idPedido;
    this.procesando.set(id);

    this.pedidoService.cancelar(id).subscribe({
      next: () => {
        this.procesando.set(null);
        this.cargarPedidos();
        this.avisar('Pedido cancelado.');
      },
      error: (err: HttpErrorResponse) => {
        this.procesando.set(null);
        this.error.set(mensajeError(err, 'No se pudo cancelar el pedido.'));
      },
    });
  }

  private aplicarSeleccion(): void {
    if (this.proveedorPendiente && this.proveedores().length) {
      if (this.proveedores().some((p) => p.idProv === this.proveedorPendiente))
        this.idProv.set(this.proveedorPendiente);
      this.proveedorPendiente = null;
    }
    if (this.productoPendiente && this.productos().length) {
      if (this.productos().some((p) => p.idProd === this.productoPendiente)) {
        this.alElegirProducto(this.productoPendiente);
        this.cantidad.set(this.cantidadPendiente);
      } else
        this.error.set('El producto propuesto no está en el catálogo. Selecciona otro producto.');
      this.productoPendiente = null;
    }
  }

  private avisar(texto: string): void {
    this.mensaje.set(texto);
    setTimeout(() => this.mensaje.set(''), 4000);
  }
}
