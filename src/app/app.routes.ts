import { Routes } from '@angular/router';
import { Login } from './pages/login/login';
import { Layout } from './core/components/layout/layout';
import { authGuard, roleGuard } from './core/guards/auth-guard';
export const routes: Routes = [
  { path: 'login', component: Login, title: 'Ingresar · Adidas' },
  {
    path: '',
    component: Layout,
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    children: [
      {
        path: 'productos',
        loadComponent: () => import('./pages/productos/productos').then((m) => m.Productos),
        title: 'Zona de Ventas · Adidas',
      },
      {
        path: 'ventas',
        loadComponent: () => import('./pages/ventas/ventas').then((m) => m.Ventas),
        canActivate: [roleGuard('ROLE_ADMIN', 'ROLE_VENDEDOR')],
        title: 'Ventas · Adidas',
      },
      {
        path: 'almacen',
        loadComponent: () => import('./pages/almacen/almacen').then((m) => m.Almacen),
        canActivate: [roleGuard('ROLE_ADMIN', 'ROLE_ALMACENERO')],
        title: 'Almacén · Adidas',
      },
      {
        path: 'proveedores',
        loadComponent: () => import('./pages/proveedores/proveedores').then((m) => m.Proveedores),
        canActivate: [roleGuard('ROLE_ADMIN', 'ROLE_ALMACENERO')],
        title: 'Proveedores · Adidas',
      },
      {
        path: 'pedidos',
        loadComponent: () => import('./pages/pedidos/pedidos').then((m) => m.Pedidos),
        canActivate: [roleGuard('ROLE_ADMIN', 'ROLE_ALMACENERO')],
        title: 'Pedidos · Adidas',
      },
      {
        path: 'predicciones',
        loadComponent: () =>
          import('./pages/predicciones/predicciones').then((m) => m.Predicciones),
        canActivate: [roleGuard('ROLE_ADMIN', 'ROLE_ALMACENERO')],
        title: 'Predicción de demanda · Adidas',
      },
      {
        path: 'tareas',
        loadComponent: () => import('./pages/tareas/tareas').then((m) => m.Tareas),
        title: 'Tareas · Adidas',
      },
      {
        path: 'perfil',
        loadComponent: () => import('./pages/perfil/perfil').then((m) => m.Perfil),
        title: 'Mi perfil · Adidas',
      },
      { path: '', redirectTo: 'productos', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: 'productos' },
];
