import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, UpperCasePipe } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { TareaService } from '../../core/services/tarea.service';
import { UsuarioService } from '../../core/services/usuario.service';
import { ProductoService } from '../../core/services/producto.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { Modal } from '../../core/components/modal/modal';
import { mensajeError } from '../../core/utils/mensaje-error';
import { EstadoTarea, Tarea } from '../../models/tarea.model';
import { Usuario } from '../../models/auth.model';
import { Producto } from '../../models/producto.model';
import { MovimientoResponse } from '../../models/movimiento.model';
@Component({
  selector: 'app-tareas',
  imports: [FormsModule, DatePipe, UpperCasePipe, RouterLink, Modal],
  templateUrl: './tareas.html',
  styleUrl: './tareas.css',
})
export class Tareas implements OnInit {
  auth = inject(AuthService);
  private servicio = inject(TareaService);
  private usuarioService = inject(UsuarioService);
  private productoService = inject(ProductoService);
  private movimientoService = inject(MovimientoService);
  tareas = signal<Tarea[]>([]);
  usuarios = signal<Usuario[]>([]);
  productos = signal<Producto[]>([]);
  movimientos = signal<MovimientoResponse[]>([]);
  cargando = signal(true);
  error = signal('');
  mensaje = signal('');
  errorUsuarios = signal('');
  procesando = signal('');
  guardando = signal(false);
  formularioAbierto = signal(false);
  editando = signal<string | null>(null);
  errorForm = signal('');
  modoTraslado = signal(false);
  origen = '';
  destino = '';
  productoGuia = '';
  cantidadGuia: number | null = 1;
  guiaId = signal('');
  guia = computed(() => this.tareas().find((t) => t.idTarea === this.guiaId()));
  traslados = computed(() => this.tareas().filter((t) => t.titulo.startsWith('Traslado · ')));
  rutina = computed(() => this.tareas().filter((t) => !t.titulo.startsWith('Traslado · ')));
  filtro = signal('');
  datos = { titulo: '', descripcion: '', idUsuario: '' };
  admin = computed(() => this.auth.hasRole('ROLE_ADMIN'));
  puedeAlmacen = computed(() => this.auth.hasRole('ROLE_ADMIN', 'ROLE_ALMACENERO'));
  bajos = computed(() =>
    this.productos()
      .filter((p) => p.stock <= p.stockMinimo)
      .sort((a, b) => a.stock - b.stock),
  );
  optimos = computed(() => this.productos().filter((p) => p.stock > p.stockMinimo).length);
  pendientes = computed(() => this.rutina().filter((t) => t.estado !== 'Completada').length);
  visibles = computed(() =>
    this.rutina().filter((t) => !this.filtro() || t.estado === this.filtro()),
  );
  hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
  operacionesHoy = computed(
    () => this.movimientos().filter((m) => m.movimiento.fecha.startsWith(this.hoy)).length,
  );
  ngOnInit(): void {
    this.cargar();
    if (this.admin())
      this.usuarioService.listar().subscribe({
        next: (u) => this.usuarios.set(u),
        error: (err) =>
          this.errorUsuarios.set(
            mensajeError(err, 'No se pudo cargar la lista de usuarios para asignar tareas.'),
          ),
      });
  }
  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      tareas: this.servicio.listar(),
      productos: this.productoService.listar(),
      movimientos: this.puedeAlmacen()
        ? this.movimientoService.listar()
        : of([] as MovimientoResponse[]),
    }).subscribe({
      next: (d) => {
        this.tareas.set(d.tareas);
        this.productos.set(d.productos);
        this.movimientos.set(d.movimientos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar el centro de tareas.'));
      },
    });
  }
  nombreUsuario(id: string): string {
    const u = this.usuarios().find((u) => u.idUsu === id);
    return u
      ? u.nombre + ' ' + u.apellido
      : id === this.auth.usuario()?.idUsu
        ? 'Asignada a ti'
        : id;
  }
  cambiarEstado(t: Tarea, evento: Event): void {
    const control = evento.target as HTMLInputElement | HTMLSelectElement;
    const check = control instanceof HTMLInputElement;
    const estado: EstadoTarea = check
      ? control.checked
        ? 'Completada'
        : 'Pendiente'
      : (control.value as EstadoTarea);
    const restaurar = () => {
      if (check) control.checked = t.estado === 'Completada';
      else control.value = t.estado;
    };
    if (this.procesando()) {
      restaurar();
      return;
    }
    this.actualizarEstado(t, estado, restaurar);
  }
  actualizarEstado(t: Tarea, estado: EstadoTarea, restaurar?: () => void): void {
    if (this.procesando()) return;
    this.error.set('');
    this.procesando.set(t.idTarea);
    this.servicio.cambiarEstado(t.idTarea, estado).subscribe({
      next: (n) => {
        this.tareas.update((l) => l.map((x) => (x.idTarea === n.idTarea ? n : x)));
        this.procesando.set('');
        this.mensaje.set('Estado de tarea actualizado.');
      },
      error: (err) => {
        restaurar?.();
        this.procesando.set('');
        this.error.set(mensajeError(err, 'No se pudo actualizar la tarea.'));
      },
    });
  }
  abrir(t: Tarea | null = null, traslado = false): void {
    this.modoTraslado.set(traslado);
    this.origen = this.destino = this.productoGuia = '';
    this.cantidadGuia = 1;
    this.editando.set(t?.idTarea ?? null);
    this.datos = {
      titulo: t?.titulo ?? '',
      descripcion: t?.descripcion ?? '',
      idUsuario: t?.idUsuario ?? this.auth.usuario()?.idUsu ?? '',
    };
    this.errorForm.set('');
    this.formularioAbierto.set(true);
  }
  guardar(form: NgForm): void {
    if (this.guardando()) return;
    this.errorForm.set('');
    if (this.modoTraslado()) {
      const p = this.productos().find((p) => p.idProd === this.productoGuia);
      if (
        !this.origen.trim() ||
        !this.destino.trim() ||
        this.origen.trim().toLowerCase() === this.destino.trim().toLowerCase() ||
        !p ||
        !Number.isInteger(this.cantidadGuia) ||
        Number(this.cantidadGuia) < 1
      ) {
        this.errorForm.set(
          'Indica dos sedes diferentes, el producto y una cantidad entera positiva.',
        );
        return;
      }
      this.datos.titulo = 'Traslado · ' + this.origen.trim() + ' → ' + this.destino.trim();
      this.datos.descripcion =
        p.nombre +
        ' · ' +
        p.codigo +
        (p.talla ? ' · Talla ' + p.talla : '') +
        ' · ' +
        this.cantidadGuia +
        ' unidades.';
    }
    if (form.invalid || !this.datos.titulo.trim()) {
      form.form.markAllAsTouched();
      this.errorForm.set('Completa el título y el trabajador asignado.');
      return;
    }
    const id = this.editando();
    const datos = {
      titulo: this.datos.titulo.trim(),
      descripcion: this.datos.descripcion.trim() || null,
      idUsuario: this.datos.idUsuario,
    };
    this.guardando.set(true);
    (id ? this.servicio.actualizar(id, datos) : this.servicio.crear(datos)).subscribe({
      next: () => {
        this.guardando.set(false);
        this.formularioAbierto.set(false);
        this.mensaje.set(
          this.modoTraslado()
            ? 'Solicitud de traslado registrada.'
            : id
              ? 'Tarea actualizada.'
              : 'Tarea asignada.',
        );
        this.cargar();
      },
      error: (err) => {
        this.guardando.set(false);
        this.errorForm.set(mensajeError(err, 'No se pudo guardar la tarea.'));
      },
    });
  }
  eliminar(t: Tarea): void {
    if (this.procesando() || !confirm('¿Eliminar la tarea ' + t.titulo + '?')) return;
    this.procesando.set(t.idTarea);
    this.error.set('');
    this.servicio.eliminar(t.idTarea).subscribe({
      next: () => {
        this.tareas.update((l) => l.filter((x) => x.idTarea !== t.idTarea));
        this.procesando.set('');
        this.mensaje.set('Tarea eliminada.');
      },
      error: (err) => {
        this.procesando.set('');
        this.error.set(mensajeError(err, 'No se pudo eliminar la tarea.'));
      },
    });
  }
}
