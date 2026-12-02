import {
  afterNextRender,
  Directive,
  ElementRef,
  HostListener,
  inject,
  output,
} from '@angular/core';

/** El diálogo nativo conserva el foco, bloquea el fondo y permite cerrar con Escape. */
@Directive({ selector: 'dialog[appModal]' })
export class Modal {
  private elemento = inject(ElementRef<HTMLDialogElement>);
  cerrado = output<void>();

  constructor() {
    afterNextRender(() => this.elemento.nativeElement.showModal());
  }

  @HostListener('cancel', ['$event']) cancelar(evento: Event): void {
    evento.preventDefault();
    this.cerrado.emit();
  }
}
