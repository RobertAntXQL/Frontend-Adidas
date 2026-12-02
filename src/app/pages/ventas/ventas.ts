import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductoSimilares } from '../producto-similares/producto-similares';
import { CurrencyPipe, DatePipe, SlicePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { CarritoService } from '../../core/services/carrito.service';
import { VentaService } from '../../core/services/venta.service';
import { ProductoService } from '../../core/services/producto.service';
import { ClienteService } from '../../core/services/cliente.service';
import { AlmacenService } from '../../core/services/almacen.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Producto } from '../../models/producto.model';
import { Cliente } from '../../models/cliente.model';
import { Almacen } from '../../models/almacen.model';
import { VentaRequest, VentaResponse } from '../../models/venta.model';

@Component({
  selector: 'app-ventas',
  imports: [FormsModule, CurrencyPipe, DatePipe, SlicePipe, RouterLink, ProductoSimilares],
  templateUrl: './ventas.html',
  styleUrl: './ventas.css',
})
export class Ventas implements OnInit {
  carrito = inject(CarritoService);
  private ventaService = inject(VentaService);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);
  private productoPendiente: string | null = null;
  cargandoVentas = signal(true);
  cargandoDatos = signal(true);
  similaresDe = signal<Producto | null>(null);
  productoActual = computed(
    () => this.productos().find((p) => p.idProd === this.productoSel()) ?? null,
  );
  private productoService = inject(ProductoService);
  private clienteService = inject(ClienteService);
  private almacenService = inject(AlmacenService);

  // Datos del servidor
  ventas = signal<VentaResponse[]>([]);
  productos = signal<Producto[]>([]);
  clientes = signal<Cliente[]>([]);
  almacenes = signal<Almacen[]>([]);

  // Estado de la pantalla
  error = signal('');
  mensaje = signal('');
  errorItem = signal('');
  guardando = this.carrito.enviando;

  // Formulario de la venta
  idCli = signal('');
  idAlma = signal('');
  formaPago = signal('Efectivo');
  direccion = signal('');
  distrito = signal('');
  referencia = signal('');

  // Selector de producto y carrito
  productoSel = signal('');
  cantidad = signal<number | null>(1);
  items = this.carrito.items.asReadonly();

  formasPago = ['Efectivo', 'Tarjeta', 'Yape', 'Plin', 'Transferencia'];

  // Solo se pueden vender productos con stock y con precio de venta
  productosVendibles = computed(() =>
    this.productos().filter((p) => p.stock > 0 && p.precioVenta !== null),
  );

  total = this.carrito.total;

  porId = computed(() => new Map(this.productos().map((p) => [p.idProd, p])));
  private nombresProducto = computed(
    () => new Map(this.productos().map((p) => [p.idProd, this.etiquetaProducto(p)])),
  );
  private nombresCliente = computed(() => new Map(this.clientes().map((c) => [c.idCli, c.nombre])));

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((q) => {
      this.productoPendiente = q.get('producto');
      this.similaresDe.set(null);
      this.aplicarSeleccion();
    });
    this.cargarVentas();
    this.cargarProductos();

    this.clienteService.listar().subscribe({
      next: (data) => this.clientes.set(data),
      error: (err) => this.error.set(mensajeError(err, 'No se pudieron cargar los clientes.')),
    });

    this.almacenService.listar().subscribe({
      next: (data) => {
        this.almacenes.set(data);
        if (data.length === 1) this.idAlma.set(data[0].idAlma);
      },
      error: (err) => this.error.set(mensajeError(err, 'No se pudieron cargar los almacenes.')),
    });
  }

  cargarVentas(): void {
    this.ventaService.listar().subscribe({
      next: (data) => {
        this.ventas.set(data);
        this.cargandoVentas.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargandoVentas.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar el historial de ventas.'));
      },
    });
  }

  cargarProductos(): void {
    this.productoService.listar().subscribe({
      next: (data) => {
        this.productos.set(data);
        this.carrito.actualizarPrecios(data);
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

  nombreCliente(idCli: string | null): string {
    if (!idCli) return 'Sin cliente registrado';
    return this.nombresCliente().get(idCli) ?? idCli;
  }

  agregarItem(): void {
    if (this.guardando()) return;
    this.errorItem.set('');
    const producto = this.productoActual();
    if (!producto) {
      this.errorItem.set('Seleccione un producto.');
      return;
    }
    const error = this.carrito.agregar(producto, Number(this.cantidad()));
    this.errorItem.set(error);
    if (error) return;
    this.productoSel.set('');
    this.cantidad.set(1);
  }

  quitarItem(idProd: string): void {
    if (this.guardando()) return;
    this.carrito.quitar(idProd);
  }

  guardarVenta(): void {
    if (this.guardando()) return;
    this.error.set('');

    if (!this.idAlma()) {
      this.error.set('Seleccione un almacén.');
      return;
    }
    if (!this.formaPago()) {
      this.error.set('Seleccione la forma de pago.');
      return;
    }
    if (this.items().length === 0) {
      this.error.set('Agregue al menos un producto.');
      return;
    }

    const invalida = this.items().find((i) => {
      const p = this.productos().find((p) => p.idProd === i.idProd);
      return !p || p.precioVenta === null || i.cantidad > p.stock;
    });
    if (invalida) {
      this.error.set(
        'Revisa el precio y el stock disponible de ' +
          invalida.nombre +
          '. Ajusta la cantidad o quita la línea.',
      );
      return;
    }
    const datos: VentaRequest = {
      idCli: this.idCli() || null,
      idAlma: this.idAlma(),
      direccionEntrega: this.direccion().trim() || null,
      distritoEntrega: this.distrito().trim() || null,
      referenciaEntrega: this.referencia().trim() || null,
      formaPago: this.formaPago(),
      items: this.items().map((i) => ({ idProd: i.idProd, cantidad: i.cantidad })),
    };

    this.guardando.set(true);

    this.ventaService.registrar(datos).subscribe({
      next: (respuesta) => {
        this.guardando.set(false);
        this.limpiarFormulario();
        this.cargarVentas();
        this.cargarProductos(); // el stock cambió
        this.mensaje.set(
          'Venta registrada. Total confirmado: ' +
            new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(
              respuesta.total,
            ),
        );
        setTimeout(() => this.mensaje.set(''), 4000);
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(mensajeError(err, 'No se pudo registrar la venta.'));
        if (err.status === 409) this.cargarProductos();
      },
    });
  }

  private aplicarSeleccion(): void {
    if (!this.productoPendiente || !this.productos().length) return;
    const p = this.productos().find((p) => p.idProd === this.productoPendiente);
    if (p && p.stock > 0 && p.precioVenta !== null) {
      this.productoSel.set(p.idProd);
      this.cantidad.set(1);
    } else
      this.error.set(
        'El producto seleccionado no está disponible para vender. Revisa el catálogo.',
      );
    this.productoPendiente = null;
  }

  private limpiarFormulario(): void {
    this.carrito.vaciar();
    this.idCli.set('');
    this.direccion.set('');
    this.distrito.set('');
    this.referencia.set('');
    this.formaPago.set('Efectivo');
    this.productoSel.set('');
    this.cantidad.set(1);
    this.errorItem.set('');
  }
}
