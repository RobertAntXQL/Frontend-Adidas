import { Component, DestroyRef, OnInit, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Modal } from '../../core/components/modal/modal';
import { ProductoService } from '../../core/services/producto.service';
import { Categoria, Producto, ProductoRequest } from '../../models/producto.model';

const PATRON_TALLA_NUMERICA = /^[0-9]+([.,][0-9]+| [0-9]+\/[0-9]+)?$/;

@Component({
  selector: 'app-producto-form',
  imports: [ReactiveFormsModule, Modal],
  templateUrl: './producto-form.html',
  styleUrl: './producto-form.css',
})
export class ProductoForm implements OnInit {
  private fb = inject(FormBuilder);
  private productoService = inject(ProductoService);
  private destroyRef = inject(DestroyRef);

  // Lo que recibe del componente padre
  producto = input<Producto | null>(null); // null = crear, con valor = editar
  categorias = input.required<Categoria[]>();

  // Lo que le avisa al padre
  guardado = output<void>();
  cancelado = output<void>();

  tallasLetras = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
  tipoTalla = signal<Categoria['tipoTalla'] | null>(null);
  guardando = signal(false);
  error = signal('');

  form = this.fb.nonNullable.group({
    idCategoria: ['', Validators.required],
    codigo: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(50)]],
    nombre: [
      '',
      [
        Validators.required,
        Validators.minLength(3),
        Validators.pattern(/\S/),
        Validators.maxLength(150),
      ],
    ],
    talla: [''],
    color: ['', Validators.maxLength(50)],
    precioCompra: [0, [Validators.required, Validators.min(0)]],
    precioVenta: [0, [Validators.required, Validators.min(0)]],
    stockMinimo: [8, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    imagenUrl: ['', Validators.maxLength(500)],
  });

  ngOnInit(): void {
    const prod = this.producto();
    if (prod) {
      this.form.patchValue({
        idCategoria: prod.idCategoria,
        codigo: prod.codigo,
        nombre: prod.nombre,
        talla: prod.talla ?? '',
        color: prod.color ?? '',
        precioCompra: prod.precioCompra ?? 0,
        precioVenta: prod.precioVenta ?? 0,
        stockMinimo: prod.stockMinimo,
        imagenUrl: prod.imagenUrl ?? '',
      });
      this.actualizarTipoTalla(prod.idCategoria);
    }

    // Al cambiar de categoría, la talla se reinicia y cambian sus reglas
    this.form.controls.idCategoria.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((id) => {
        this.form.controls.talla.reset('');
        this.actualizarTipoTalla(id);
      });
  }

  private actualizarTipoTalla(idCategoria: string): void {
    const tipo = this.categorias().find((c) => c.idCategoria === idCategoria)?.tipoTalla ?? null;
    this.tipoTalla.set(tipo);

    const talla = this.form.controls.talla;
    if (tipo === 'NUMERICA') {
      talla.setValidators([Validators.required, Validators.pattern(PATRON_TALLA_NUMERICA)]);
    } else if (tipo === 'LETRAS') {
      talla.setValidators([Validators.required]);
    } else {
      talla.clearValidators();
    }
    talla.updateValueAndValidity();
  }

  invalido(control: AbstractControl): boolean {
    return control.invalid && (control.dirty || control.touched);
  }

  guardar(): void {
    if (this.guardando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos: ProductoRequest = {
      idCategoria: v.idCategoria,
      codigo: v.codigo.trim(),
      nombre: v.nombre.trim(),
      talla: this.tipoTalla() === 'SIN_TALLA' ? null : v.talla.trim() || null,
      color: v.color.trim() || null,
      precioCompra: v.precioCompra,
      precioVenta: v.precioVenta,
      stockMinimo: v.stockMinimo,
      imagenUrl: v.imagenUrl.trim() || null,
    };

    this.guardando.set(true);
    this.error.set('');

    const prod = this.producto();
    const peticion = prod
      ? this.productoService.actualizar(prod.idProd, datos)
      : this.productoService.crear(datos);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.guardado.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(this.mensajeError(err));
      },
    });
  }

  private mensajeError(err: HttpErrorResponse): string {
    if (err.status === 0) return 'No se pudo conectar con el servidor.';
    if (err.status === 403) return 'No tienes permiso para esta acción.';
    const campos = err.error?.errors;
    if (campos) return (Object.values(campos) as string[]).join(' ');
    return err.error?.message ?? 'No se pudo guardar el producto.';
  }
}
