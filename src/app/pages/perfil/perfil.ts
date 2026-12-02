import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { PerfilService } from '../../core/services/perfil.service';
import { AuthService } from '../../core/services/auth.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Perfil as PerfilDatos } from '../../models/perfil.model';
@Component({
  selector: 'app-perfil',
  imports: [FormsModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil implements OnInit {
  private servicio = inject(PerfilService);
  private auth = inject(AuthService);
  perfil = signal<PerfilDatos | null>(null);
  cargando = signal(true);
  guardando = signal(false);
  cambiando = signal(false);
  error = signal('');
  mensaje = signal('');
  errorPassword = signal('');
  mensajePassword = signal('');
  datos = { nombre: '', apellido: '', fechaNacimiento: '', numeroCelu: '', direccion: '' };
  passwordActual = '';
  passwordNueva = '';
  confirmacion = '';
  hoy = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Lima' });
  ngOnInit(): void {
    this.cargar();
  }
  cargar(): void {
    this.error.set('');
    this.cargando.set(true);
    this.servicio.obtener().subscribe({
      next: (p) => {
        this.perfil.set(p);
        this.datos = {
          nombre: p.nombre,
          apellido: p.apellido,
          fechaNacimiento: p.fechaNacimiento || '',
          numeroCelu: p.numeroCelu || '',
          direccion: p.direccion || '',
        };
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(mensajeError(err, 'No se pudo cargar tu perfil.'));
        this.cargando.set(false);
      },
    });
  }
  guardar(form: NgForm): void {
    if (this.guardando()) return;
    this.error.set('');
    this.mensaje.set('');
    if (
      form.invalid ||
      !this.datos.nombre.trim() ||
      !this.datos.apellido.trim() ||
      (this.datos.fechaNacimiento && this.datos.fechaNacimiento >= this.hoy)
    ) {
      form.form.markAllAsTouched();
      this.error.set(
        'Completa tus nombres y apellidos. La fecha de nacimiento debe ser anterior a hoy.',
      );
      return;
    }
    this.guardando.set(true);
    const d = this.datos;
    this.servicio
      .actualizar({
        nombre: d.nombre.trim(),
        apellido: d.apellido.trim(),
        fechaNacimiento: d.fechaNacimiento || null,
        numeroCelu: d.numeroCelu.trim() || null,
        direccion: d.direccion.trim() || null,
      })
      .subscribe({
        next: (p) => {
          this.perfil.set(p);
          this.auth.actualizarUsuario({ nombre: p.nombre, apellido: p.apellido });
          this.guardando.set(false);
          this.mensaje.set('Tus datos se actualizaron correctamente.');
        },
        error: (err) => {
          this.guardando.set(false);
          this.error.set(mensajeError(err, 'No se pudo actualizar tu perfil.'));
        },
      });
  }
  cambiarPassword(form: NgForm): void {
    if (this.cambiando()) return;
    this.errorPassword.set('');
    this.mensajePassword.set('');
    if (form.invalid || this.passwordNueva !== this.confirmacion) {
      this.errorPassword.set(
        'Completa la contraseña actual y una nueva de al menos 8 caracteres. La confirmación debe coincidir.',
      );
      return;
    }
    if (
      new TextEncoder().encode(this.passwordActual).length > 72 ||
      new TextEncoder().encode(this.passwordNueva).length > 72
    ) {
      this.errorPassword.set(
        'La contraseña supera la longitud permitida. Usa una contraseña más corta.',
      );
      return;
    }
    this.cambiando.set(true);
    this.servicio
      .cambiarPassword({ passwordActual: this.passwordActual, passwordNueva: this.passwordNueva })
      .subscribe({
        next: () => {
          this.cambiando.set(false);
          this.passwordActual = '';
          this.passwordNueva = '';
          this.confirmacion = '';
          form.resetForm();
          this.mensajePassword.set('Contraseña actualizada. Úsala en tu próximo ingreso.');
        },
        error: (err) => {
          this.cambiando.set(false);
          this.errorPassword.set(mensajeError(err, 'No se pudo cambiar la contraseña.'));
        },
      });
  }
}
