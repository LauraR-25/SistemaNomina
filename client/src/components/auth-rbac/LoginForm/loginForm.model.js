export function crearEstadoLoginInicial() {
  return {
    username: '',
    password: '',
    empresa: '',
    loading: false,
    notificacion: null,
  };
}

export function crearErroresLogin() {
  return {
    username: '',
    password: '',
    empresa: '',
  };
}

export function validarCredenciales({
  username = '',
  password = '',
  empresa = '',
}) {
  const errores = crearErroresLogin();

  if (!String(username).trim()) {
    errores.username = 'Ingresa tu usuario.';
  }

  if (!String(password).trim()) {
    errores.password = 'Ingresa tu contraseña.';
  }

  if (!String(empresa).trim()) {
    errores.empresa = 'Ingresa el RIF de tu empresa.';
  }

  return errores;
}

export function esEstadoValido(errores) {
  return !errores.username && !errores.password && !errores.empresa;
}

export default crearEstadoLoginInicial;
