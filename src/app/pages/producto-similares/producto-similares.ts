import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Modal } from '../../core/components/modal/modal';
import { FotoProducto } from '../../core/components/foto-producto/foto-producto';
import { ProductoService } from '../../core/services/producto.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Producto, claveModelo } from '../../models/producto.model';
import { ProductoSimilar } from '../../models/ml.model';
interface OpcionDisponible extends ProductoSimilar {
  talla: string | null;
}
@Component({
  selector: 'app-producto-similares',
  imports: [CurrencyPipe, DecimalPipe, RouterLink, Modal, FotoProducto],
  templateUrl: './producto-similares.html',
  styleUrl: './producto-similares.css',
})
export class ProductoSimilares implements OnInit {
  private productoService = inject(ProductoService);
  producto = input.required<Producto>();
  cerrar = output<void>();
  similares = signal<OpcionDisponible[]>([]);
  cargando = signal(true);
  error = signal('');
  ngOnInit(): void {
    this.cargar();
  }
  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    forkJoin({
      sugerencias: this.productoService.similares(this.producto().idProd),
      catalogo: this.productoService.listar(),
    }).subscribe({
      next: ({ sugerencias, catalogo }) => {
        const encontrados: OpcionDisponible[] = [];
        const porId = new Map(catalogo.map((p) => [p.idProd, p]));
        const mostrados = new Set([claveModelo(this.producto())]);
        for (const sugerencia of sugerencias) {
          const actual = porId.get(sugerencia.idProd);
          if (
            actual &&
            actual.idProd !== this.producto().idProd &&
            actual.idCategoria === this.producto().idCategoria &&
            !mostrados.has(claveModelo(actual)) &&
            actual.stock > 0 &&
            actual.precioVenta !== null
          ) {
            mostrados.add(claveModelo(actual));
            encontrados.push({
              ...sugerencia,
              nombre: actual.nombre,
              codigo: actual.codigo,
              talla: actual.talla,
              color: actual.color,
              precioVenta: actual.precioVenta,
              stock: actual.stock,
              imagenUrl: actual.imagenUrl,
              similitud: Math.max(0, Math.min(100, sugerencia.similitud)),
            });
          }
        }
        this.similares.set(encontrados);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(
          err.status === 503
            ? 'El servicio de recomendaciones está temporalmente sin conexión. Comunícalo al administrador.'
            : mensajeError(
                err,
                'No se pudieron consultar las recomendaciones. Intenta nuevamente.',
              ),
        );
        this.cargando.set(false);
      },
    });
  }
}
