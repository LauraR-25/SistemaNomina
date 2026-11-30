-- El modelo oficial exige que un usuario nuevo deba cambiar la clave en su
-- primer inicio de sesión. La columna ya existe; solo se ajusta su default.
ALTER TABLE usuario
  ALTER COLUMN debe_cambiar_clave SET DEFAULT TRUE;
