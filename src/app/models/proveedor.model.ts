export interface Proveedor {
  idProv: string;
  rucDni: string;
  razonSocial: string;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  ciudad: string | null;
  pais: string | null;
}
export type ProveedorRequest = Omit<Proveedor, 'idProv'>;
