import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth.service';
interface ItemMenu {
  etiqueta: string;
  ruta: string;
  roles: string[];
}
const TODOS = ['ROLE_ADMIN', 'ROLE_ALMACENERO', 'ROLE_VENDEDOR'];
const ALMACEN = ['ROLE_ADMIN', 'ROLE_ALMACENERO'];
const VENTAS = ['ROLE_ADMIN', 'ROLE_VENDEDOR'];
const MENU: ItemMenu[] = [
  { etiqueta: 'Zona de Ventas', ruta: '/productos', roles: TODOS },
  { etiqueta: 'Ventas registradas', ruta: '/ventas', roles: VENTAS },
  { etiqueta: 'Almacén', ruta: '/almacen', roles: ALMACEN },
  { etiqueta: 'Proveedores', ruta: '/proveedores', roles: ALMACEN },
  { etiqueta: 'Pedidos', ruta: '/pedidos', roles: ALMACEN },
  { etiqueta: 'Tareas', ruta: '/tareas', roles: TODOS },
  { etiqueta: 'Predicción de demanda', ruta: '/predicciones', roles: ALMACEN },
  { etiqueta: 'Perfil', ruta: '/perfil', roles: TODOS },
];
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class Layout {
  private auth = inject(AuthService);
  private router = inject(Router);
  private secundarias = ['/ventas', '/pedidos', '/predicciones'];
  private accesibles = computed(() => MENU.filter((item) => this.auth.hasRole(...item.roles)));
  menu = computed(() => this.accesibles().filter((item) => !this.secundarias.includes(item.ruta)));
  adicionales = computed(() =>
    this.accesibles().filter((item) => this.secundarias.includes(item.ruta)),
  );
  menuAbierto = signal(false);
  alternarMenu(): void {
    this.menuAbierto.update((abierto) => !abierto);
  }
  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }
  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
