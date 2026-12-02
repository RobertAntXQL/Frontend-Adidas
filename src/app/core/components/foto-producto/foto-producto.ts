import { Directive, computed, input, linkedSignal } from '@angular/core';
import { Producto } from '../../../models/producto.model';

type Foto = Pick<Producto, 'codigo' | 'imagenUrl'>;
// Las fotografías de respaldo corresponden a los códigos del catálogo inicial de IHC.
const originales: Record<string, [string, string]> = {
  'ADIZERO-EVO-SL': ['adizero-evo-sl', 'JP7149_HM1.jpg'],
  'CAMPUS-00S': ['campus-00s', 'HQ6638_01_standard.jpg'],
  'FORUM-LOW-01': ['forum-low', 'JQ2656_01_00_standard.jpg'],
  'GAZELLE-OG': ['gazelle', 'JI2062_01_standard.jpg'],
  'SAMBA-OG-01': ['samba-og', 'B75806_01_00_standard.jpg'],
  'SL72-OG-01': ['sl72-og', 'IG2132_01_standard.jpg'],
  'SUPERSTAR-01': ['superstar', 'JI0079_01_standard.jpg'],
  'TECHNO-2000': ['technochaos', 'JR7228_HM1.jpg'],
  'ULTRABOOST-5': ['ultraboost-5', 'ID8848_HM1.jpg'],
};

@Directive({
  selector: 'img[fotoProducto]',
  host: { '[src]': 'src()', '(error)': 'fallida.set(true)' },
})
export class FotoProducto {
  fotoProducto = input.required<Foto>();
  fallida = linkedSignal(() => {
    this.fotoProducto();
    return false;
  });
  src = computed(() => {
    const p = this.fotoProducto();
    const url = p.imagenUrl?.trim();
    const foto = url
      ? url.startsWith('https://assets.adidas.com/')
        ? Object.values(originales).find(([, nombre]) => url.endsWith(nombre))
        : undefined
      : originales[p.codigo.trim().toUpperCase().replace(/\s+/g, '-')];
    if (foto) {
      return this.fallida() ? 'producto-placeholder.svg' : 'catalogo/' + foto[0] + '.webp';
    }
    return url && !this.fallida() ? url : 'producto-placeholder.svg';
  });
}
