CREATE UNIQUE INDEX uq_usuario_empresa_username_ci
  ON usuario (empresa_id, lower(username));

CREATE UNIQUE INDEX uq_usuario_empresa_persona
  ON usuario (empresa_id, persona_id)
  WHERE persona_id IS NOT NULL;

CREATE TABLE solicitud_cuenta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  empresa_id UUID NOT NULL REFERENCES empresa(id) ON DELETE CASCADE,
  persona_id UUID NOT NULL REFERENCES persona(id) ON DELETE CASCADE,
  username VARCHAR(60) NOT NULL,
  password_hash VARCHAR(255),
  estado VARCHAR(12) NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA', 'EXPIRADA')),
  expira_en TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  revisado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
  revisado_en TIMESTAMPTZ,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_solicitud_cuenta_persona_pendiente
  ON solicitud_cuenta (empresa_id, persona_id)
  WHERE estado = 'PENDIENTE';

CREATE UNIQUE INDEX uq_solicitud_cuenta_username_pendiente
  ON solicitud_cuenta (empresa_id, lower(username))
  WHERE estado = 'PENDIENTE';

CREATE INDEX idx_solicitud_cuenta_empresa_estado
  ON solicitud_cuenta (empresa_id, estado, creado_en DESC);

CREATE TABLE token_restauracion_clave (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_en TIMESTAMPTZ NOT NULL,
  usado_en TIMESTAMPTZ,
  ip VARCHAR(45),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_token_restauracion_usuario_creado
  ON token_restauracion_clave (usuario_id, creado_en DESC);
