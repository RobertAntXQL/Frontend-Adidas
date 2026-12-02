import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PedidoService } from '../../core/services/pedido.service';
import { ProveedorService } from '../../core/services/proveedor.service';
import { ProductoService } from '../../core/services/producto.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Proveedor, ProveedorRequest } from '../../models/proveedor.model';
import { Producto } from '../../models/producto.model';
const vacio = () => ({
  rucDni: '',
  razonSocial: '',
  contacto: '',
  telefono: '',
  email: '',
  direccion: '',
  ciudad: '',
  pais: 'Perú',
});
@Component({
  selector: 'app-proveedores',
  imports: [FormsModule, RouterLink],
  templateUrl: './proveedores.html',
  styleUrl: './proveedores.css',
})
export class Proveedores implements OnInit {
  private pedidos = inject(PedidoService);
  enviandoPedido = signal(false);
  private servicio = inject(ProveedorService);
  private productosService = inject(ProductoService);
  private router = inject(Router);
  proveedores = signal<Proveedor[]>([]);
  productos = signal<Producto[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  eliminando = signal('');
  error = signal('');
  mensaje = signal('');
  busqueda = signal('');
  editando = signal<string | null>(null);
  datos = vacio();
  proveedorPedido = '';
  productoPedido = '';
  cantidadPedido = 1;
  observacionPedido = '';
  errorPedido = signal('');
  filtrados = computed(() =>
    this.proveedores().filter((p) =>
      [p.razonSocial, p.rucDni, p.contacto, p.ciudad]
        .join(' ')
        .toLocaleLowerCase()
        .includes(this.busqueda().toLocaleLowerCase()),
    ),
  );
  ngOnInit(): void {
    this.cargar();
    this.productosService.listar().subscribe({
      next: (p) => this.productos.set(p),
      error: (err) =>
        this.errorPedido.set(
          mensajeError(err, 'No se pudo cargar el catálogo para preparar pedidos.'),
        ),
    });
  }
  cargar(): void {
    this.error.set('');
    this.cargando.set(true);
    this.servicio.listar().subscribe({
      next: (p) => {
        this.proveedores.set(p);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudieron cargar los proveedores.'));
      },
    });
  }
  guardar(form: NgForm): void {
    if (this.guardando()) return;
    this.error.set('');
    this.mensaje.set('');
    if (form.invalid || !this.datos.rucDni.trim() || !this.datos.razonSocial.trim()) {
      form.form.markAllAsTouched();
      this.error.set('Completa RUC/DNI y razón social. Revisa el formato de correo.');
      return;
    }
    const d = this.datos;
    const datos: ProveedorRequest = {
      rucDni: d.rucDni.trim(),
      razonSocial: d.razonSocial.trim(),
      contacto: d.contacto.trim() || null,
      telefono: d.telefono.trim() || null,
      email: d.email.trim() || null,
      direccion: d.direccion.trim() || null,
      ciudad: d.ciudad.trim() || null,
      pais: d.pais.trim() || null,
    };
    const edicion = this.editando();
    this.guardando.set(true);
    (edicion ? this.servicio.actualizar(edicion, datos) : this.servicio.crear(datos)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.cancelar(form);
        this.cargar();
        this.mensaje.set(edicion ? 'Proveedor actualizado.' : 'Proveedor registrado.');
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(mensajeError(err, 'No se pudo guardar el proveedor.'));
      },
    });
  }
  editar(p: Proveedor): void {
    if (this.guardando()) return;
    this.editando.set(p.idProv);
    this.datos = {
      rucDni: p.rucDni,
      razonSocial: p.razonSocial,
      contacto: p.contacto || '',
      telefono: p.telefono || '',
      email: p.email || '',
      direccion: p.direccion || '',
      ciudad: p.ciudad || '',
      pais: p.pais || '',
    };
    document.getElementById('rucDni')?.focus();
  }
  cancelar(form?: NgForm): void {
    this.editando.set(null);
    this.datos = vacio();
    form?.resetForm(this.datos);
  }
  eliminar(p: Proveedor): void {
    if (
      this.eliminando() ||
      this.guardando() ||
      !confirm('¿Eliminar al proveedor ' + p.razonSocial + '?')
    )
      return;
    this.error.set('');
    this.mensaje.set('');
    this.eliminando.set(p.idProv);
    this.servicio.eliminar(p.idProv).subscribe({
      next: () => {
        this.eliminando.set('');
        this.cargar();
        this.mensaje.set('Proveedor eliminado.');
        if (this.editando() === p.idProv) this.cancelar();
      },
      error: (err) => {
        this.eliminando.set('');
        this.error.set(mensajeError(err, 'No se pudo eliminar el proveedor.'));
      },
    });
  }
  solicitarPedido(): void {
    if (this.enviandoPedido()) return;
    this.errorPedido.set('');
    if (
      !this.proveedorPedido ||
      !this.productoPedido ||
      !Number.isInteger(this.cantidadPedido) ||
      this.cantidadPedido < 1 ||
      this.cantidadPedido > 2147483647
    ) {
      this.errorPedido.set('Selecciona proveedor, producto y una cantidad entera mayor a cero.');
      return;
    }
    const producto = this.productos().find((p) => p.idProd === this.productoPedido);
    if (producto && producto.precioCompra !== null) {
      this.enviandoPedido.set(true);
      this.pedidos
        .crear({
          idProv: this.proveedorPedido,
          observacion: this.observacionPedido.trim() || null,
          items: [
            {
              idProd: producto.idProd,
              cantidad: this.cantidadPedido,
              precioCompra: producto.precioCompra,
            },
          ],
        })
        .subscribe({
          next: () => {
            this.enviandoPedido.set(false);
            this.productoPedido = '';
            this.cantidadPedido = 1;
            this.observacionPedido = '';
            this.mensaje.set(
              'Pedido solicitado al proveedor. Puedes consultarlo en Pedidos registrados.',
            );
          },
          error: (err) => {
            this.enviandoPedido.set(false);
            this.errorPedido.set(mensajeError(err, 'No se pudo registrar el pedido.'));
          },
        });
      return;
    }
    this.router.navigate(['/pedidos'], {
      queryParams: {
        proveedor: this.proveedorPedido,
        producto: this.productoPedido,
        cantidad: this.cantidadPedido,
        observacion: this.observacionPedido.trim(),
      },
    });
  }
}
