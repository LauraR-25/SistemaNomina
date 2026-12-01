import {
  createContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  createElement,
} from 'react';
import {
  configurarManejadoresSesion,
  configurarSesionApi,
  peticionApi,
  renovarSesionApi,
} from '../services/api.js';
import { enviarLogin } from '../services/auth-rbac.service.js';
import { DEMO_LOCAL_ENABLED } from '../services/local-demo.config.js';
import { normalizarSesionDemoLocal } from '../services/local-demo.service.js';

const STORAGE_KEY = 'nomina_sesion';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(() => {
    try {
      const guardada = localStorage.getItem(STORAGE_KEY);
      if (!guardada) return null;
      const sesionGuardada = JSON.parse(guardada);
      if (!sesionGuardada?.token) return null;
      if (sesionGuardada.modoDemoLocal && !DEMO_LOCAL_ENABLED) return null;
      return normalizarSesionDemoLocal(sesionGuardada);
    } catch {
      return null;
    }
  });

  const [seguridadNominaAceptada, setSeguridadNominaAceptada] = useState(false);
  const [notificacion, setNotificacion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [renovandoSesion, setRenovandoSesion] = useState(false);
  const [accesoDenegado, setAccesoDenegado] = useState(null);
  const refrescoInicial = useRef(false);

  useLayoutEffect(() => {
    configurarSesionApi(sesion);
  }, [sesion]);

  useEffect(() => {
    configurarManejadoresSesion({
      onSesionRenovada: (sesionNueva) => {
        setSesion(sesionNueva);
      },
      onSesionExpirada: () => {
        setSesion(null);
        setSeguridadNominaAceptada(false);
        setAccesoDenegado(null);
        setNotificacion({
          tipo: 'error',
          mensaje: 'Tu sesión expiró. Inicia sesión nuevamente.',
        });
      },
      onRenovacionIniciada: () => {
        setRenovandoSesion(true);
      },
      onRenovacionFinalizada: () => {
        setRenovandoSesion(false);
      },
      onAccesoDenegado: (detalle) => {
        setAccesoDenegado({
          code: detalle?.code ?? null,
          mensaje:
            detalle?.mensaje ||
            'No tienes permiso para realizar esta acción. Si crees que es un error, contacta al administrador.',
        });
      },
    });
  }, []);

  useEffect(() => {
    if (refrescoInicial.current) return;
    refrescoInicial.current = true;
    if (!sesion?.token) return undefined;
    if (sesion.modoDemoLocal) return undefined;

    let activo = true;

    renovarSesionApi().then((sesionRenovada) => {
      if (!activo) return;
      if (!sesionRenovada) {
        setSesion(null);
        setSeguridadNominaAceptada(false);
        setNotificacion({
          tipo: 'error',
          mensaje: 'La sesión guardada expiró o ya no pudo renovarse. Inicia sesión nuevamente.',
        });
      }
    });

    return () => {
      activo = false;
    };
    // Solo se ejecuta una vez al montar la aplicación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      if (sesion) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sesion));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  }, [sesion]);

  async function iniciarSesion({ username, password, empresa }) {
    setLoading(true);
    setNotificacion(null);
    setAccesoDenegado(null);

    try {
      const resultado = await enviarLogin({ username, password, empresa });

      if (!resultado.ok) {
        setSesion(null);
        setSeguridadNominaAceptada(false);
        setNotificacion({
          tipo: 'error',
          mensaje: resultado.message,
        });
        return resultado;
      }

      setSesion(resultado.sesion);
      setSeguridadNominaAceptada(false);
      setNotificacion({
        tipo: 'exito',
        mensaje: resultado.message,
      });

      return resultado;
    } catch {
      const errorRes = {
        ok: false,
        message: 'Error de conexión con el servidor.',
        sesion: null,
      };
      setNotificacion({
        tipo: 'error',
        mensaje: errorRes.message,
      });
      return errorRes;
    } finally {
      setLoading(false);
    }
  }

  function aceptarSeguridadNomina() {
    if (!sesion) return false;
    setSeguridadNominaAceptada(true);
    return true;
  }

  async function cambiarClave(datos) {
    setLoading(true);
    try {
      const resultado = await peticionApi('/auth/cambiar-clave', {
        method: 'POST',
        body: JSON.stringify(datos),
      });

      if (resultado.ok && resultado.data?.sesion) {
        setSesion(resultado.data.sesion);
      }

      return resultado;
    } catch {
      return {
        ok: false,
        message: 'Error de conexión con el servidor.',
        data: null,
      };
    } finally {
      setLoading(false);
    }
  }

  async function refrescarSesion() {
    if (sesion?.modoDemoLocal) return sesion;
    const sesionNueva = await renovarSesionApi();
    if (sesionNueva) setSesion(sesionNueva);
    return sesionNueva;
  }

  function cerrarSesion() {
    if (!sesion?.modoDemoLocal) {
      void peticionApi('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({}),
      }).catch(() => {});
    }
    setSesion(null);
    setSeguridadNominaAceptada(false);
    setAccesoDenegado(null);
    setNotificacion(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  function limpiarAccesoDenegado() {
    setAccesoDenegado(null);
  }

  function tienePerfil(nombrePerfil) {
    if (!sesion?.perfiles) return false;
    return sesion.perfiles.some((p) => p.nombre_perfil === nombrePerfil);
  }

  function tieneOpcion(nombreOpcion) {
    if (!sesion?.opciones) return false;
    return sesion.opciones.some((o) => o.nombre === nombreOpcion);
  }

  return createElement(
    AuthContext.Provider,
    {
      value: {
        sesion,
        usuario: sesion?.usuario || null,
        empresa: sesion?.empresa || null,
        perfiles: sesion?.perfiles || [],
        opciones: sesion?.opciones || [],
        metodos: sesion?.metodos || [],
        seguridadNominaAceptada,
        notificacion,
        loading,
        renovandoSesion,
        accesoDenegado,
        iniciarSesion,
        aceptarSeguridadNomina,
        cambiarClave,
        refrescarSesion,
        cerrarSesion,
        limpiarAccesoDenegado,
        tienePerfil,
        tieneOpcion,
      },
    },
    children
  );
}

export default AuthContext;
