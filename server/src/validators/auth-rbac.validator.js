export function validarLogin(body = {}) {
  const { username, password, empresaId, empresa } = body;
  const errores = [];
  const empresaIdNormalizada =
    typeof empresaId === 'string' ? empresaId.trim() : '';
  const empresaRif = typeof empresa === 'string' ? empresa.trim() : '';

  if (!username || typeof username !== 'string' || !username.trim()) {
    errores.push('Debes ingresar el nombre de usuario.');
  }

  if (!password || typeof password !== 'string' || password.length === 0) {
    errores.push('Debes ingresar la clave.');
  }

  if (!empresaIdNormalizada && !empresaRif) {
    errores.push('Debes indicar el RIF de la empresa.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: {
      username: typeof username === 'string' ? username.trim() : '',
      password: password || '',
      empresaId: empresaIdNormalizada || null,
      empresaRif: empresaRif || null,
    },
  };
}

export function validarCambioClave(body = {}) {
  const { actual, nueva, confirmar } = body;
  const errores = [];

  if (!actual || typeof actual !== 'string') {
    errores.push('Debes ingresar tu clave actual.');
  }

  if (!nueva || typeof nueva !== 'string') {
    errores.push('Debes ingresar la nueva clave.');
  } else {
    if (nueva.length < 8) {
      errores.push('La nueva clave debe tener al menos 8 caracteres.');
    }
    if (!/[A-ZÁÉÍÓÚÑ]/.test(nueva)) {
      errores.push('La nueva clave debe incluir al menos una letra mayúscula.');
    }
    if (!/[0-9]/.test(nueva)) {
      errores.push('La nueva clave debe incluir al menos un número.');
    }
  }

  if (confirmar !== undefined && nueva !== confirmar) {
    errores.push('La confirmación de la nueva clave no coincide.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: {
      actual: actual || '',
      nueva: nueva || '',
    },
  };
}

function validarClaveNueva(nueva, confirmar, errores) {
  if (typeof nueva !== 'string' || nueva.length === 0) {
    errores.push('Debes ingresar una contraseña nueva.');
  } else {
    if (nueva.length < 8) errores.push('La contraseña debe tener al menos 8 caracteres.');
    if (!/[A-ZÁÉÍÓÚÑ]/.test(nueva)) errores.push('La contraseña debe incluir al menos una letra mayúscula.');
    if (!/[0-9]/.test(nueva)) errores.push('La contraseña debe incluir al menos un número.');
    if (Buffer.byteLength(nueva, 'utf8') > 72) {
      errores.push('La contraseña no puede exceder 72 bytes.');
    }
  }

  if (typeof confirmar !== 'string' || nueva !== confirmar) {
    errores.push('La confirmación de la contraseña no coincide.');
  }
}

export function validarSolicitudRestablecimiento(body = {}) {
  const errores = [];
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const empresa =
    typeof body.empresa === 'string' ? body.empresa.trim().toUpperCase() : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!username || username.length > 60) errores.push('Ingresa un usuario válido.');
  if (!empresa || empresa.length > 30) errores.push('Ingresa el RIF de tu empresa.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    errores.push('Ingresa un correo electrónico válido.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: { username, empresa, email },
  };
}

export function validarSolicitudCuenta(body = {}) {
  const errores = [];
  const empresa =
    typeof body.empresa === 'string' ? body.empresa.trim().toUpperCase() : '';
  const cedula =
    typeof body.cedula === 'string' ? body.cedula.trim().toUpperCase() : '';
  const username =
    typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
  const email =
    typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmar = typeof body.confirmar === 'string' ? body.confirmar : '';

  if (!empresa || empresa.length > 30) errores.push('Ingresa el RIF de tu empresa.');
  if (!cedula || cedula.length > 20) errores.push('Ingresa una cédula válida.');
  if (!username || username.length > 60) {
    errores.push('Ingresa un nombre de usuario válido.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    errores.push('Ingresa un correo electrónico válido.');
  }
  validarClaveNueva(password, confirmar, errores);

  return {
    valido: errores.length === 0,
    errores,
    datos: { empresa, cedula, username, email, password },
  };
}

export function validarRestablecimientoClave(body = {}) {
  const errores = [];
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const nueva = body.nueva;
  const confirmar = body.confirmar;

  if (token.length < 32 || token.length > 200) {
    errores.push('El enlace de restablecimiento no es válido.');
  }
  validarClaveNueva(nueva, confirmar, errores);

  return {
    valido: errores.length === 0,
    errores,
    datos: { token, nueva },
  };
}

export function validarVerificacionCorreoCuenta(body = {}) {
  const errores = [];
  const token = typeof body.token === 'string' ? body.token.trim() : '';

  if (token.length < 32 || token.length > 200) {
    errores.push('El enlace de verificación no es válido.');
  }

  return {
    valido: errores.length === 0,
    errores,
    datos: { token },
  };
}
