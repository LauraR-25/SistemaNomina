import { useState } from 'react';
import { Alert } from '../../components/common/feedback/Alert/index.js';
import { FormField } from '../../components/common/forms/FormField/index.js';
import { Input } from '../../components/common/forms/Input/index.js';
import { PasswordField } from '../../components/common/forms/PasswordField/index.js';
import { Button } from '../../components/common/ui/Button/index.js';
import {
  restablecerClave,
  solicitarCuenta,
  solicitarRestablecimiento,
} from '../../services/cuenta-publica.service.js';
import styles from './CuentaAccesoForm.module.css';

const TITULOS = {
  recuperar: 'Recuperar contraseña',
  registrar: 'Solicitar una cuenta',
  restablecer: 'Crear contraseña nueva',
};

const DESCRIPCIONES = {
  recuperar: 'Te enviaremos un enlace al correo registrado en tu ficha de personal.',
  registrar:
    'Enviaremos un enlace al correo registrado en RR. HH. Debes verificarlo antes de que RR. HH. pueda aprobar la solicitud.',
  restablecer: 'Elige una contraseña segura para volver a ingresar al sistema.',
};

export function CuentaAccesoForm({
  vista,
  token = '',
  onVolverLogin,
  onRestablecida,
}) {
  const [campos, setCampos] = useState({
    empresa: '',
    cedula: '',
    username: '',
    email: '',
    password: '',
    confirmar: '',
  });
  const [cargando, setCargando] = useState(false);
  const [notificacion, setNotificacion] = useState(null);

  function actualizar(campo, valor) {
    setCampos((actuales) => ({ ...actuales, [campo]: valor }));
    setNotificacion(null);
  }

  async function enviar(evento) {
    evento.preventDefault();
    setCargando(true);
    setNotificacion(null);
    let mensajeRestablecimiento = '';

    try {
      let resultado;
      if (vista === 'recuperar') {
        resultado = await solicitarRestablecimiento({
          empresa: campos.empresa,
          username: campos.username,
          email: campos.email,
        });
      } else if (vista === 'registrar') {
        resultado = await solicitarCuenta(campos);
      } else {
        resultado = await restablecerClave({
          token,
          nueva: campos.password,
          confirmar: campos.confirmar,
        });
      }

      if (!resultado.ok) {
        setNotificacion({ tipo: 'error', mensaje: resultado.message });
        return;
      }

      if (vista === 'restablecer') {
        mensajeRestablecimiento = resultado.message;
      } else {
        setNotificacion({ tipo: 'success', mensaje: resultado.message });
      }
    } catch {
      setNotificacion({
        tipo: 'error',
        mensaje: 'No fue posible conectar con el servidor. Inténtalo nuevamente.',
      });
    } finally {
      setCargando(false);
    }

    if (mensajeRestablecimiento) onRestablecida?.(mensajeRestablecimiento);
  }

  return (
    <section className={styles.panel}>
      <header className={styles.cabecera}>
        <p className={styles.etiqueta}>Acceso al sistema</p>
        <h2 className={styles.titulo}>{TITULOS[vista]}</h2>
        <p className={styles.descripcion}>{DESCRIPCIONES[vista]}</p>
      </header>

      <form className={styles.formulario} onSubmit={enviar}>
        {vista !== 'restablecer' && (
          <FormField label="Empresa (RIF)" required>
            <Input
              name="empresa"
              autoComplete="organization"
              placeholder="J-12345678-9"
              value={campos.empresa}
              onChange={(evento) => actualizar('empresa', evento.target.value)}
              required
              disabled={cargando}
            />
          </FormField>
        )}

        {vista === 'recuperar' && (
          <>
            <FormField label="Usuario" required>
              <Input
                name="username"
                autoComplete="username"
                value={campos.username}
                onChange={(evento) => actualizar('username', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
            <FormField label="Correo registrado en Recursos Humanos" required>
              <Input
                name="email"
                type="email"
                autoComplete="email"
                value={campos.email}
                onChange={(evento) => actualizar('email', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
          </>
        )}

        {vista === 'registrar' && (
          <>
            <FormField label="Cédula" required>
              <Input
                name="cedula"
                autoComplete="off"
                value={campos.cedula}
                onChange={(evento) => actualizar('cedula', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
            <FormField label="Usuario deseado" required>
              <Input
                name="username"
                autoComplete="username"
                value={campos.username}
                onChange={(evento) => actualizar('username', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
            <FormField label="Correo registrado en Recursos Humanos" required>
              <Input
                name="email"
                type="email"
                autoComplete="email"
                value={campos.email}
                onChange={(evento) => actualizar('email', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
          </>
        )}

        {vista !== 'recuperar' && (
          <>
            <FormField
              label="Contraseña"
              required
              hint="Mínimo 8 caracteres, una mayúscula y un número."
            >
              <PasswordField
                name="password"
                autoComplete="new-password"
                value={campos.password}
                onChange={(evento) => actualizar('password', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
            <FormField label="Confirmar contraseña" required>
              <PasswordField
                name="confirmar"
                autoComplete="new-password"
                value={campos.confirmar}
                onChange={(evento) => actualizar('confirmar', evento.target.value)}
                required
                disabled={cargando}
              />
            </FormField>
          </>
        )}

        {notificacion && (
          <Alert
            variant={notificacion.tipo}
            titulo={notificacion.tipo === 'success' ? 'Solicitud recibida' : 'No se pudo continuar'}
            descripcion={notificacion.mensaje}
          />
        )}

        <Button type="submit" fullWidth loading={cargando}>
          {vista === 'recuperar'
            ? 'Enviar enlace'
            : vista === 'registrar'
              ? 'Enviar solicitud'
              : 'Guardar contraseña'}
        </Button>
        <Button
          type="button"
          variant="ghost"
          fullWidth
          disabled={cargando}
          onClick={onVolverLogin}
        >
          Volver al inicio de sesión
        </Button>
      </form>
    </section>
  );
}

export default CuentaAccesoForm;
