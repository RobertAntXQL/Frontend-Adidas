import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  sesionTerminada = signal(this.route.snapshot.queryParamMap.get('motivo') === 'sesion');
  mostrarPassword = signal(false);

  username = signal('');
  password = signal('');
  errorMessage = signal('');
  isLoading = signal(false);

  login(): void {
    if (this.isLoading()) return;
    if (!this.username().trim() || !this.password()) {
      this.errorMessage.set('Por favor, complete todos los campos.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.auth
      .login({
        username: this.username().trim(),
        password: this.password(),
      })
      .subscribe({
        next: () => {
          this.isLoading.set(false);
          this.router.navigate(['/productos']);
        },
        error: (err) => {
          this.isLoading.set(false);
          this.errorMessage.set(
            err.status === 0
              ? 'No se pudo conectar con el servidor.'
              : err.status === 401
                ? 'Usuario o contraseña incorrectos.'
                : 'No se pudo iniciar sesión. Intenta nuevamente.',
          );
        },
      });
  }
}
