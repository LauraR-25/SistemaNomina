import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext.jsx';
import { accionesParaPagina } from '../../config/permisos.config.js';

function normalizar(valor) {
  return String(valor ?? '').trim().toLocaleLowerCase('es');
}

export function usePermisos() {
  const context = useContext(AuthContext);

  const perfiles = context?.perfiles || [];
  const opciones = context?.opciones || [];
  const metodos = Array.isArray(context?.metodos) ? context.metodos : [];

  function tienePerfil(nombrePerfil) {
    return perfiles.some(
      (perfil) => normalizar(perfil?.nombre_perfil ?? perfil?.nombre) === normalizar(nombrePerfil)
    );
  }

  function tieneOpcion(nombreOpcion) {
    return opciones.some((opcion) => normalizar(opcion?.nombre) === normalizar(nombreOpcion));
  }

  function tieneMetodo(subsistema, clase, metodo) {
    const buscado = [subsistema, clase, metodo].map(normalizar).join('|');

    return metodos.some((item) => {
      const llave = [item?.subsistema, item?.clase, item?.metodo]
        .map(normalizar)
        .join('|');
      return llave === buscado;
    });
  }

  function acciones(pagina) {
    return accionesParaPagina(pagina, tieneMetodo);
  }

  return {
    perfiles,
    opciones,
    metodos,
    tienePerfil,
    tieneOpcion,
    tieneMetodo,
    acciones,
  };
}

export default usePermisos;
