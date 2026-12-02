import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Categoria, Producto, TALLAS_CALZADO, TALLAS_LETRAS } from '../../models/producto.model';
import { CarritoService } from '../../core/services/carrito.service';
import { FotoProducto } from '../../core/components/foto-producto/foto-producto';
import { ProductoSimilares } from '../producto-similares/producto-similares';

@Component({
  selector: 'app-producto-detalle',
  imports: [CurrencyPipe, RouterLink, FotoProducto, ProductoSimilares],
  templateUrl: './producto-detalle.html',
  styleUrl: './producto-detalle.css',
})
export class ProductoDetalle {
  carrito = inject(CarritoService);
  variantes = input.required<Producto[]>();
  idInicial = input<string | null>();
  tipoTalla = input<Categoria['tipoTalla']>();
  puedeVender = input(false);
  agregado = output<Producto>();
  seleccion = signal<Producto | null>(null);
  elegido = computed(
    () =>
      this.seleccion() ??
      this.variantes().find((p) => p.idProd === this.idInicial()) ??
      this.variantes()[0],
  );
  foto = computed(() =>
    this.elegido().imagenUrl
      ? this.elegido()
      : (this.variantes().find((p) => p.imagenUrl) ?? this.elegido()),
  );
  total = computed(() => this.variantes().reduce((n, p) => n + p.stock, 0));
  casillas = computed(() => {
    const productos = this.variantes();
    const habituales =
      this.tipoTalla() === 'NUMERICA'
        ? TALLAS_CALZADO
        : this.tipoTalla() === 'LETRAS'
          ? TALLAS_LETRAS
          : [];
    const tallas = [...new Set([...habituales, ...productos.map((p) => p.talla || 'Única')])];
    if (this.tipoTalla() === 'NUMERICA')
      tallas.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    return tallas.flatMap((talla) => {
      const filas = productos.filter((p) => (p.talla || 'Única') === talla);
      return filas.length
        ? filas.map((p) => ({
            clave: p.idProd,
            talla,
            producto: p as Producto | null,
            duplicada: filas.length > 1,
          }))
        : [{ clave: 'sin-' + talla, talla, producto: null as Producto | null, duplicada: false }];
    });
  });
  recomendando = signal(false);
  error = signal('');
  agregar(): void {
    const p = this.seleccion();
    if (!p || !this.puedeVender()) return;
    const error = this.carrito.agregar(p);
    this.error.set(error);
    if (!error) this.agregado.emit(p);
  }
}
