export interface Producto {
  idProd: string;
  idCategoria: string;
  codigo: string;
  nombre: string;
  talla: string | null;
  color: string | null;
  precioCompra: number | null;
  precioVenta: number | null;
  stock: number;
  stockMinimo: number;
  imagenUrl: string | null;
}

export type ProductoRequest = Omit<Producto, 'idProd' | 'stock'>;

export interface Categoria {
  idCategoria: string;
  nombre: string;
  tipoTalla: 'NUMERICA' | 'LETRAS' | 'SIN_TALLA';
}

export const TALLAS_CALZADO = ['36', '37', '38', '39', '40', '41', '42', '43', '44'];
export const TALLAS_LETRAS = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export function codigoPorTalla(codigo: string, talla: string | null): string {
  return talla ? codigo + '-' + talla.replaceAll(' ', '_').replaceAll('/', '-') : codigo;
}

export function claveModelo(p: Pick<Producto, 'idCategoria' | 'nombre' | 'color'>): string {
  return JSON.stringify(
    [p.idCategoria, p.nombre, p.color ?? ''].map((v) => v.trim().toLocaleLowerCase()),
  );
}
