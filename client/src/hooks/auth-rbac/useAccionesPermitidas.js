import { usePermisos } from './usePermisos.js';

export function useAccionesPermitidas(pagina) {
  const { acciones } = usePermisos();
  return acciones(pagina);
}

export default useAccionesPermitidas;
