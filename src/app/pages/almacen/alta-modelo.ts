import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ProductoService } from '../../core/services/producto.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { mensajeError } from '../../core/utils/mensaje-error';
import {
  Categoria,
  ProductoRequest,
  TALLAS_CALZADO,
  TALLAS_LETRAS,
  codigoPorTalla,
} from '../../models/producto.model';
import { Almacen } from '../../models/almacen.model';

interface VarianteInicial {
  datos: ProductoRequest;
  cantidad: number;
  id: string | null;
}
interface Alta {
  variantes: VarianteInicial[];
  almacen: string;
  motivo: string;
  codigoSinRespuesta?: string;
}

@Component({
  selector: 'app-alta-modelo',
  imports: [FormsModule],
  templateUrl: './alta-modelo.html',
  styleUrl: './alta-modelo.css',
})
export class AltaModelo {
  private productos = inject(ProductoService);
  private movimientos = inject(MovimientoService);
  categorias = input.required<Categoria[]>();
  almacenes = input.required<Almacen[]>();
  guardado = output<void>();
  ocupacion = output<boolean>();
  categoriaSel = signal('');
  categoria = computed(
    () =>
      this.categorias().find((c) => c.idCategoria === this.categoriaSel()) ??
      this.categorias().find((c) => c.idCategoria === 'C001') ??
      this.categorias()[0],
  );
  zona = '';
  codigo = '';
  nombre = '';
  color = '';
  imagen = '';
  compra: number | null = null;
  venta: number | null = null;
  cantidades: Record<string, number | null> = {};
  extra = '';
  adicionales = signal<string[]>([]);
  tallas = computed(() => {
    switch (this.categoria()?.tipoTalla) {
      case 'NUMERICA':
        return [...TALLAS_CALZADO, ...this.adicionales()];
      case 'LETRAS':
        return TALLAS_LETRAS;
      default:
        return ['Única'];
    }
  });
  error = signal('');
  trabajando = signal(false);
  lote = signal<Alta | null>(null);
  verificarEntrada = signal(false);
  cambiarCategoria(id: string): void {
    this.categoriaSel.set(id);
    this.cantidades = {};
    this.adicionales.set([]);
    this.extra = '';
  }
  agregarTalla(): void {
    const t = this.extra.trim().replace(',', '.');
    if (!/^\d+(?:\.\d+| \d+\/[1-9]\d*)?$/.test(t) || t.length > 20 || this.tallas().includes(t)) {
      this.error.set('Ingresa una talla numérica diferente, por ejemplo 45 o 42.5.');
      return;
    }
    this.adicionales.update((l) => [...l, t]);
    this.extra = '';
    this.error.set('');
  }

  private preparar(form: NgForm): Alta | null {
    const categoria = this.categoria();
    const almacen = this.zona || (this.almacenes().length === 1 ? this.almacenes()[0].idAlma : '');
    const codigo = this.codigo.trim();
    const precios = [this.compra, this.venta];
    if (
      form.invalid ||
      !categoria ||
      !codigo ||
      !this.nombre.trim() ||
      !almacen ||
      precios.some(
        (v) =>
          v === null ||
          !Number.isFinite(v) ||
          v < 0 ||
          v > 99999999.99 ||
          Math.abs(v * 100 - Math.round(v * 100)) > 0.000001,
      )
    ) {
      form.form.markAllAsTouched();
      this.error.set('Completa código, nombre, almacén y ambos precios con hasta dos decimales.');
      return null;
    }
    const variantes: VarianteInicial[] = [];
    for (const t of this.tallas()) {
      const cantidad = this.cantidades[t] ?? 0;
      if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 2147483647) {
        this.error.set('Indica cantidades enteras válidas para cada talla.');
        return null;
      }
      if (!cantidad) continue;
      const talla = categoria.tipoTalla === 'SIN_TALLA' ? null : t;
      const sku = codigoPorTalla(codigo, talla);
      if (sku.length > 50) {
        this.error.set('El código con la talla debe tener como máximo 50 caracteres.');
        return null;
      }
      variantes.push({
        id: null,
        cantidad,
        datos: {
          idCategoria: categoria.idCategoria,
          codigo: sku,
          nombre: this.nombre.trim(),
          color: this.color.trim() || null,
          imagenUrl: this.imagen.trim() || null,
          talla,
          precioCompra: this.compra,
          precioVenta: this.venta,
          stockMinimo: 8,
        },
      });
    }
    if (!variantes.length) {
      this.error.set('Ingresa stock en al menos una talla.');
      return null;
    }
    const referencia = Array.from(crypto.getRandomValues(new Uint32Array(4)), (valor) =>
      valor.toString(16).padStart(8, '0'),
    ).join('');
    const motivo = 'Stock inicial de ' + codigo + ' · ' + referencia;
    return { variantes, almacen, motivo };
  }

  async guardar(form: NgForm): Promise<void> {
    if (this.trabajando() || this.verificarEntrada()) return;
    this.error.set('');
    const alta = this.lote() ?? this.preparar(form);
    if (!alta) return;
    this.trabajando.set(true);
    this.ocupacion.emit(true);
    let enviandoEntrada = false;
    try {
      const catalogo = await firstValueFrom(this.productos.listar());
      for (const v of alta.variantes) {
        if (v.id) continue;
        const igual = catalogo.find((p) => p.codigo.toUpperCase() === v.datos.codigo.toUpperCase());
        const mismaTalla = catalogo.some(
          (p) =>
            p.idCategoria === v.datos.idCategoria &&
            p.nombre.trim().toLowerCase() === v.datos.nombre.toLowerCase() &&
            (p.color ?? '').trim().toLowerCase() === (v.datos.color ?? '').toLowerCase() &&
            p.talla === v.datos.talla,
        );
        if (
          igual &&
          alta.codigoSinRespuesta === v.datos.codigo &&
          igual.nombre === v.datos.nombre &&
          igual.talla === v.datos.talla &&
          igual.color === v.datos.color &&
          igual.stock === 0 &&
          igual.idCategoria === v.datos.idCategoria &&
          igual.precioCompra === v.datos.precioCompra &&
          igual.precioVenta === v.datos.precioVenta
        ) {
          v.id = igual.idProd;
          alta.codigoSinRespuesta = undefined;
        } else if (igual || mismaTalla) {
          this.error.set(
            'La variante ' + v.datos.codigo + ' ya existe. Puedes reponerla desde Nueva Operación.',
          );
          return;
        }
      }
      this.lote.set(alta);
      for (const v of alta.variantes) {
        if (v.id) continue;
        alta.codigoSinRespuesta = v.datos.codigo;
        const guardada = await firstValueFrom(this.productos.crear(v.datos));
        v.id = guardada.idProd;
        alta.codigoSinRespuesta = undefined;
      }
      enviandoEntrada = true;
      await firstValueFrom(
        this.movimientos.registrar({
          tipo: 'Entrada',
          idAlma: alta.almacen,
          idProv: null,
          motivo: alta.motivo,
          items: alta.variantes.map((v) => ({
            idProd: v.id!,
            cantidad: v.cantidad,
            precio: v.datos.precioCompra,
          })),
        }),
      );
      this.guardado.emit();
    } catch (err) {
      const definitivo = err instanceof HttpErrorResponse && err.status >= 400 && err.status < 500;
      if (definitivo) alta.codigoSinRespuesta = undefined;
      if (enviandoEntrada && !definitivo) {
        this.verificarEntrada.set(true);
        this.error.set(
          'Se perdió la confirmación de la entrada. Verifica el historial antes de reponer stock.',
        );
      } else {
        this.error.set(
          (err instanceof HttpErrorResponse
            ? mensajeError(err, 'No se pudo completar el alta.')
            : 'No se pudo completar el alta.') +
            (alta.variantes.some((v) => v.id)
              ? ' Las variantes creadas siguen en el balance. Puedes reanudar el alta.'
              : ''),
        );
        if (definitivo && !alta.variantes.some((v) => v.id)) this.lote.set(null);
      }
    } finally {
      this.trabajando.set(false);
      this.ocupacion.emit(false);
    }
  }
  async comprobarEntrada(): Promise<void> {
    const alta = this.lote();
    if (!alta || this.trabajando()) return;
    this.trabajando.set(true);
    try {
      const historial = await firstValueFrom(this.movimientos.listar());
      if (historial.some((m) => m.movimiento.motivo === alta.motivo)) this.guardado.emit();
      else
        this.error.set(
          'La entrada aún no figura en el historial. Comprueba nuevamente o revisa el balance y la bitácora antes de registrar una entrada manual.',
        );
    } catch (err) {
      this.error.set(
        err instanceof HttpErrorResponse
          ? mensajeError(err, 'No se pudo comprobar el historial.')
          : 'No se pudo comprobar el historial.',
      );
    } finally {
      this.trabajando.set(false);
    }
  }
}
