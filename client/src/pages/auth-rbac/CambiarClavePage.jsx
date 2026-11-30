import { useState } from 'react';
import {
  Alert,
  Button,
  FormField,
  PageHeader,
  PasswordField,
} from '../../components/common/index.js';
import { useAuth } from '../../hooks/auth-rbac/useAuth.js';
import { AuthLayout } from '../../layouts/AuthLayout.jsx';
import styles from './CambiarClavePage.module.css';

function FormularioClave({ obligatoria, onCerrarSesion }) {
  const { cambiarClave, loading } = useAuth();
  const [campos, setCampos] = useState({
    actual: '',
    nueva: '',
    confirmar: '',
  });
  const [mensaje, setMensaje] = useState(null);

  function actualizar(campo, valor) {
    setCampos((actual) => ({ ...actual, [campo]: valor }));
  }

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setMensaje(null);

    if (campos.nueva !== campos.confirmar) {
      setMensaje({
        tipo: 'error',
        texto: 'La confirmación de la nueva clave no coincide.',
      });
      return;
    }

    const resultado = await cambiarClave({
      actual: campos.actual,
      nueva: campos.nueva,
      confirmar: campos.confirmar,
    });

    if (!resultado.ok) {
      setMensaje({ tipo: 'error', texto: resultado.message });
      return;
    }

    setCampos({ actual: '', nueva: '', confirmar: '' });
    setMensaje({ tipo: 'exito', texto: resultado.message });
  }

  return (
    <form className={styles.formulario} onSubmit={manejarEnvio}>
      {mensaje && (
        <Alert variant={mensaje.tipo} descripcion={mensaje.texto} />
      )}

      <FormField label="Clave actual" required>
        <PasswordField
          name="actual"
          value={campos.actual}
          onChange={(evento) => actualizar('actual', evento.target.value)}
          autoComplete="current-password"
          placeholder="Ingresa tu clave actual"
          required
          disabled={loading}
        />
      </FormField>

      <FormField
        label="Nueva clave"
        hint="Mínimo 8 caracteres, una mayúscula y un número."
        required
      >
        <PasswordField
          name="nueva"
          value={campos.nueva}
          onChange={(evento) => actualizar('nueva', evento.target.value)}
          autoComplete="new-password"
          placeholder="Ingresa la nueva clave"
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Confirmar nueva clave" required>
        <PasswordField
          name="confirmar"
          value={campos.confirmar}
          onChange={(evento) => actualizar('confirmar', evento.target.value)}
          autoComplete="new-password"
          placeholder="Repite la nueva clave"
          required
          disabled={loading}
        />
      </FormField>

      <div className={styles.acciones}>
        {obligatoria && (
          <Button
            variant="secondary"
            onClick={onCerrarSesion}
            disabled={loading}
          >
            Cerrar sesión
          </Button>
        )}
        <Button type="submit" loading={loading}>
          Guardar nueva clave
        </Button>
      </div>
    </form>
  );
}

export function CambiarClavePage({ obligatoria = false, onCerrarSesion }) {
  if (obligatoria) {
    return (
      <AuthLayout>
        <div className={styles.pagina}>
          <div className={styles.encabezado}>
            <h1 className={styles.titulo}>Cambio de clave obligatorio</h1>
            <p className={styles.descripcion}>
              Por seguridad debes definir una nueva clave antes de continuar.
            </p>
          </div>
          <FormularioClave
            obligatoria
            onCerrarSesion={onCerrarSesion}
          />
        </div>
      </AuthLayout>
    );
  }

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Cambiar mi clave"
        descripcion="Actualiza la clave de acceso de tu usuario."
        breadcrumbs={[{ label: 'Seguridad' }, { label: 'Cambiar clave' }]}
      />
      <div className={styles.tarjeta}>
        <FormularioClave />
      </div>
    </div>
  );
}

export default CambiarClavePage;
