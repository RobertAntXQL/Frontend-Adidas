import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CarritoService } from '../../core/services/carrito.service';
import { ProductoService } from '../../core/services/producto.service';
import { CategoriaService } from '../../core/services/categoria.service';
import { FotoProducto } from '../../core/components/foto-producto/foto-producto';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Categoria, Producto, claveModelo } from '../../models/producto.model';
import { ProductoSimilares } from '../producto-similares/producto-similares';
import { ProductoDetalle } from '../producto-detalle/producto-detalle';

@Component({
  selector: 'app-productos',
  imports: [
    CurrencyPipe,
    FormsModule,
    RouterLink,
    FotoProducto,
    ProductoDetalle,
    ProductoSimilares,
  ],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class Productos implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);
  private consulta = toSignal(inject(ActivatedRoute).queryParamMap);
  private productoService = inject(ProductoService);
  private categoriaService = inject(CategoriaService);
  carrito = inject(CarritoService);
  productos = signal<Producto[]>([]);
  categorias = signal<Categoria[]>([]);
  cargando = signal(true);
  error = signal('');
  mensaje = signal('');
  busqueda = signal('');
  categoria = signal('');
  soloDisponibles = signal(false);
  filtrosAbiertos = signal(false);
  similaresDe = signal<Producto | null>(null);
  puedeEditar = computed(() => this.auth.hasRole('ROLE_ADMIN', 'ROLE_ALMACENERO'));
  puedeVender = computed(() => this.auth.hasRole('ROLE_ADMIN', 'ROLE_VENDEDOR'));
  disponible = (p: Producto) => p.stock > 0 && p.precioVenta !== null;
  modeloId = computed(() => this.consulta()?.get('modelo'));
  grupos = computed(() => {
    const grupos = new Map<string, Producto[]>();
    for (const p of this.productos()) {
      const clave = claveModelo(p);
      const grupo = grupos.get(clave);
      if (grupo) grupo.push(p);
      else grupos.set(clave, [p]);
    }
    return [...grupos.entries()]
      .map(([clave, variantes]) => {
        variantes.sort(
          (a, b) =>
            (a.talla ?? '').localeCompare(b.talla ?? '', 'es', { numeric: true }) ||
            a.codigo.localeCompare(b.codigo),
        );
        const base = variantes[0];
        const precios = variantes.map((p) => p.precioVenta).filter((v): v is number => v !== null);
        return {
          clave,
          base,
          variantes,
          foto: variantes.find((p) => p.imagenUrl) ?? base,
          precio: precios.length ? Math.min(...precios) : null,
          variosPrecios: new Set(precios).size > 1,
          stock: variantes.reduce((n, p) => n + p.stock, 0),
        };
      })
      .sort(
        (a, b) =>
          a.base.nombre.localeCompare(b.base.nombre, 'es') || a.clave.localeCompare(b.clave),
      );
  });
  modelos = computed(() => {
    const texto = this.busqueda().trim().toLocaleLowerCase();
    return this.grupos().filter(
      (m) =>
        (!this.categoria() || m.base.idCategoria === this.categoria()) &&
        (!this.soloDisponibles() || m.stock > 0) &&
        (!texto ||
          m.variantes.some((p) =>
            [p.nombre, p.codigo, p.color, p.talla].join(' ').toLocaleLowerCase().includes(texto),
          )),
    );
  });
  detalle = computed(() =>
    this.grupos().find((m) => m.variantes.some((p) => p.idProd === this.modeloId())),
  );

  ngOnInit(): void {
    this.cargar();
  }
  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      productos: this.productoService.listar(),
      categorias: this.categoriaService.listar(),
    }).subscribe({
      next: (d) => {
        this.productos.set(d.productos);
        this.categorias.set(d.categorias);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar el catálogo. Intenta nuevamente.'));
      },
    });
  }
  categoriaDe(p: Producto) {
    return this.categorias().find((c) => c.idCategoria === p.idCategoria);
  }
  alAgregar(p: Producto): void {
    this.mensaje.set(p.nombre + (p.talla ? ' · Talla ' + p.talla : '') + ' se agregó a la compra.');
    this.router.navigate(['/productos']);
  }
}
