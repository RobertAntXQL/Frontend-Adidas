import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PrediccionService } from '../../core/services/prediccion.service';
import { ProductoService } from '../../core/services/producto.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import { Producto } from '../../models/producto.model';
import { Horizonte, PrediccionGuardada, Pronostico } from '../../models/ml.model';
@Component({
  selector: 'app-predicciones',
  imports: [FormsModule, DatePipe, DecimalPipe, RouterLink],
  templateUrl: './predicciones.html',
  styleUrl: './predicciones.css',
})
export class Predicciones implements OnInit {
  private servicio = inject(PrediccionService);
  private productosService = inject(ProductoService);
  horizonte = signal<Horizonte>('SEMANAL');
  resultado = signal<Pronostico | null>(null);
  historial = signal<PrediccionGuardada[]>([]);
  productos = signal<Producto[]>([]);
  generando = signal(false);
  cargandoHistorial = signal(true);
  error = signal('');
  errorHistorial = signal('');
  errorProductos = signal('');
  soloDeficit = signal(false);
  busqueda = signal('');
  ordenadas = computed(() =>
    [...(this.resultado()?.predicciones ?? [])].sort(
      (a, b) => b.deficitEstimado - a.deficitEstimado,
    ),
  );
  conDeficit = computed(() => this.ordenadas().filter((p) => p.deficitEstimado > 0));
  totalDemanda = computed(() => this.ordenadas().reduce((s, p) => s + p.cantidadEstimada, 0));
  totalDeficit = computed(() => this.conDeficit().reduce((s, p) => s + p.deficitEstimado, 0));
  visibles = computed(() =>
    this.ordenadas().filter(
      (p) =>
        (!this.soloDeficit() || p.deficitEstimado > 0) &&
        [p.nombre, p.codigo, p.talla]
          .join(' ')
          .toLocaleLowerCase()
          .includes(this.busqueda().trim().toLocaleLowerCase()),
    ),
  );
  ngOnInit(): void {
    this.cargarHistorial();
    this.productosService.listar().subscribe({
      next: (p) => this.productos.set(p),
      error: (err) =>
        this.errorProductos.set(
          mensajeError(
            err,
            'No se pudo cargar el catálogo. El historial mostrará los identificadores de producto.',
          ),
        ),
    });
  }
  cargarHistorial(): void {
    this.cargandoHistorial.set(true);
    this.errorHistorial.set('');
    this.servicio.historial().subscribe({
      next: (h) => {
        this.historial.set(h);
        this.cargandoHistorial.set(false);
      },
      error: (err) => {
        this.cargandoHistorial.set(false);
        this.errorHistorial.set(
          mensajeError(err, 'No se pudo cargar el historial de predicciones.'),
        );
      },
    });
  }
  nombreProducto(id: string): string {
    const p = this.productos().find((p) => p.idProd === id);
    return p ? p.nombre + ' · Talla ' + (p.talla || 'Única') : id;
  }
  generar(): void {
    if (this.generando()) return;
    this.error.set('');
    this.generando.set(true);
    this.servicio.generar(this.horizonte()).subscribe({
      next: (r) => {
        this.resultado.set(r);
        this.generando.set(false);
        this.cargarHistorial();
      },
      error: (err) => {
        this.generando.set(false);
        this.error.set(
          err.status === 503
            ? 'El servicio de predicción está temporalmente sin conexión. Comunícalo al administrador para revisar Python y el acceso al historial.'
            : mensajeError(
                err,
                'No se pudo calcular la demanda. Intenta nuevamente o comunícalo al administrador para revisar el servicio y el historial de ventas.',
              ),
        );
      },
    });
  }
}
