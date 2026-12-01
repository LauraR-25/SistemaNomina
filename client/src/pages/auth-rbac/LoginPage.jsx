import { useEffect, useRef, useState } from 'react';
import { LoginForm } from '../../components/auth-rbac/LoginForm/index.js';
import { Alert } from '../../components/common/feedback/Alert/index.js';
import { Loader } from '../../components/common/feedback/Loader/index.js';
import { AuthLayout } from '../../layouts/AuthLayout.jsx';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { CuentaAccesoForm } from './CuentaAccesoForm.jsx';
import { resolverNotificacionLogin } from './loginPage.model.js';
import { verificarCorreoCuenta } from '../../services/cuenta-publica.service.js';
import { DEMO_LOCAL_ENABLED } from '../../services/local-demo.config.js';
import { DEMO_LOCAL_CREDENTIALS } from '../../services/local-demo.service.js';
import styles from './LoginPage.module.css';

export function LoginPage({ onContinuar }) {
  const { iniciarSesion, cerrarSesion, loading, notificacion } = useAuth();
  const temporizador = useRef(null);
  const verificacionIniciada = useRef(false);
  const tokenVerificar =
    new URLSearchParams(window.location.search).get('verificar-cuenta') || '';
  const [estadoVerificacion, setEstadoVerificacion] = useState(
    tokenVerificar ? { cargando: true } : null
  );
  const [estadoLogin, setEstadoLogin] = useState(null);
  const [tokenRestablecer, setTokenRestablecer] = useState(
    () => new URLSearchParams(window.location.search).get('restablecer') || ''
  );
  const [vista, setVista] = useState(tokenRestablecer ? 'restablecer' : 'login');
  const [mensajeFinal, setMensajeFinal] = useState('');

  useEffect(
    () => () => {
      if (temporizador.current) {
        clearTimeout(temporizador.current);
      }
    },
    []
  );

  useEffect(() => {
    if (!tokenVerificar || verificacionIniciada.current) return;
    verificacionIniciada.current = true;
    window.history.replaceState({}, '', window.location.pathname);

    verificarCorreoCuenta({ token: tokenVerificar })
      .then((resultado) => setEstadoVerificacion({
        cargando: false,
        ok: resultado.ok,
        mensaje: resultado.message,
      }))
      .catch(() => setEstadoVerificacion({
        cargando: false,
        ok: false,
        mensaje: 'No fue posible verificar el correo. Inténtalo nuevamente.',
      }));
  }, [tokenVerificar]);

  async function manejarEnvio(credenciales) {
    if (temporizador.current) {
      clearTimeout(temporizador.current);
      temporizador.current = null;
    }

    const resultado = await iniciarSesion(credenciales);
    setEstadoLogin({ status: resultado?.status });

    if (resultado?.ok && typeof onContinuar === 'function') {
      temporizador.current = setTimeout(onContinuar, 1100);
    }
  }

  const notificacionVisible = resolverNotificacionLogin(
    notificacion,
    estadoLogin?.status
  );

  function terminarRestablecimiento(mensaje) {
    window.history.replaceState({}, '', window.location.pathname);
    setTokenRestablecer('');
    setMensajeFinal(mensaje);
    setVista('login');
    cerrarSesion();
  }

  return (
    <AuthLayout>
      <div className={styles.pagina}>
        {estadoVerificacion && (
          <Alert
            variant={estadoVerificacion.cargando
              ? 'info'
              : estadoVerificacion.ok
                ? 'success'
                : 'error'}
            titulo={estadoVerificacion.cargando
              ? 'Verificando correo'
              : estadoVerificacion.ok
                ? 'Correo verificado'
                : 'No se pudo verificar'}
            descripcion={estadoVerificacion.cargando
              ? 'Estamos validando el enlace de un solo uso.'
              : estadoVerificacion.mensaje}
          />
        )}
        {vista === 'login' ? (
          <>
            {mensajeFinal && (
              <Alert
                variant="success"
                titulo="Contraseña actualizada"
                descripcion={mensajeFinal}
              />
            )}
            <LoginForm
              onSubmit={manejarEnvio}
              loading={loading}
              notificacion={notificacionVisible}
              modoDemoLocal={DEMO_LOCAL_ENABLED}
              credencialesDemo={DEMO_LOCAL_ENABLED ? DEMO_LOCAL_CREDENTIALS : null}
            />
            <div className={styles.acciones}>
              <button
                type="button"
                className={styles.enlace}
                onClick={() => {
                  setMensajeFinal('');
                  setVista('recuperar');
                }}
              >
                Olvidé mi contraseña
              </button>
              <button
                type="button"
                className={styles.enlace}
                onClick={() => {
                  setMensajeFinal('');
                  setVista('registrar');
                }}
              >
                Crear una cuenta
              </button>
            </div>
          </>
        ) : (
          <CuentaAccesoForm
            vista={vista}
            token={tokenRestablecer}
            onVolverLogin={() => {
              setTokenRestablecer('');
              window.history.replaceState({}, '', window.location.pathname);
              setVista('login');
            }}
            onRestablecida={terminarRestablecimiento}
          />
        )}

        <p className={styles.contacto}>
          ¿Problemas para acceder? Contacta a Recursos Humanos o al administrador.
        </p>
      </div>

      {loading && (
        <Loader variant="pantalla" size="lg" mensaje="Autenticando..." />
      )}
    </AuthLayout>
  );
}

export default LoginPage;
