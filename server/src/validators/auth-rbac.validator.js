export function validarLogin(body = {}) {
  const { username, password, empresaId, empresa } = body;
  const errores = [];
  const empresaIdNormalizada =
    typeof empresaId === 'string' ? empresaId.trim() : '';
  const empresaRif =
    typeof empresa === 'string' ? empresa.trim() : '';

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
