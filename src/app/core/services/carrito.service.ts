import { Injectable, computed, signal } from '@angular/core';
import { Producto } from '../../models/producto.model';

interface LineaCompra {
  idProd: string;
  nombre: string;
  cantidad: number;
  precio: number;
}

@Injectable({ providedIn: 'root' })
export class CarritoService {
  readonly items = signal<LineaCompra[]>([]);
  readonly unidades = computed(() => this.items().reduce((n, i) => n + i.cantidad, 0));
  readonly total = computed(
    () => this.items().reduce((s, i) => s + Math.round(i.precio * 100) * i.cantidad, 0) / 100,
  );
  readonly enviando = signal(false);

  disponibles(p: Producto): number {
    return Math.max(0, p.stock - (this.items().find((i) => i.idProd === p.idProd)?.cantidad ?? 0));
  }

  agregar(p: Producto, cantidad = 1): string {
    if (this.enviando()) return 'Se está confirmando la venta.';
    if (p.precioVenta === null) return 'El producto aún no tiene precio de venta.';
    if (!Number.isInteger(cantidad) || cantidad < 1)
      return 'La cantidad debe ser un número entero mayor a 0.';
    if (cantidad > this.disponibles(p))
      return 'Stock insuficiente. Disponible: ' + this.disponibles(p) + '.';
    const anterior = this.items().find((i) => i.idProd === p.idProd);
    const linea = {
      idProd: p.idProd,
      nombre: p.nombre + (p.talla ? ' · T. ' + p.talla : '') + (p.color ? ' · ' + p.color : ''),
      precio: p.precioVenta,
      cantidad: (anterior?.cantidad ?? 0) + cantidad,
    };
    this.items.update((items) =>
      anterior ? items.map((i) => (i.idProd === p.idProd ? linea : i)) : [...items, linea],
    );
    return '';
  }

  quitar(id: string): void {
    if (!this.enviando()) this.items.update((lista) => lista.filter((i) => i.idProd !== id));
  }

  restar(id: string): void {
    if (this.enviando()) return;
    this.items.update((lista) =>
      lista
        .map((i) => (i.idProd === id ? { ...i, cantidad: i.cantidad - 1 } : i))
        .filter((i) => i.cantidad > 0),
    );
  }

  actualizarPrecios(productos: Producto[]): void {
    const precios = new Map(productos.map((p) => [p.idProd, p.precioVenta]));
    this.items.update((items) =>
      items.map((i) => ({ ...i, precio: precios.get(i.idProd) ?? i.precio })),
    );
  }

  vaciar(): void {
    this.items.set([]);
  }
}
