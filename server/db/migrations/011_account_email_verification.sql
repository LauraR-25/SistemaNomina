ALTER TABLE solicitud_cuenta
  DROP CONSTRAINT IF EXISTS solicitud_cuenta_estado_check;

ALTER TABLE solicitud_cuenta
  ALTER COLUMN estado TYPE VARCHAR(20),
  ADD CONSTRAINT solicitud_cuenta_estado_check
    CHECK (estado IN ('POR_VERIFICAR', 'PENDIENTE', 'APROBADA', 'RECHAZADA', 'EXPIRADA')),
  ADD COLUMN IF NOT EXISTS correo_verificado_en TIMESTAMPTZ;

UPDATE solicitud_cuenta
SET correo_verificado_en = COALESCE(correo_verificado_en, creado_en)
WHERE estado = 'PENDIENTE';

DROP INDEX IF EXISTS uq_solicitud_cuenta_persona_pendiente;
DROP INDEX IF EXISTS uq_solicitud_cuenta_username_pendiente;

CREATE UNIQUE INDEX uq_solicitud_cuenta_persona_pendiente
  ON solicitud_cuenta (empresa_id, persona_id)
  WHERE estado IN ('PENDIENTE', 'POR_VERIFICAR');

CREATE UNIQUE INDEX uq_solicitud_cuenta_username_pendiente
  ON solicitud_cuenta (empresa_id, lower(username))
  WHERE estado IN ('PENDIENTE', 'POR_VERIFICAR');

CREATE TABLE token_verificacion_cuenta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  solicitud_id UUID NOT NULL REFERENCES solicitud_cuenta(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_en TIMESTAMPTZ NOT NULL,
  usado_en TIMESTAMPTZ,
  ip VARCHAR(45),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_token_verificacion_solicitud_creado
  ON token_verificacion_cuenta (solicitud_id, creado_en DESC);
