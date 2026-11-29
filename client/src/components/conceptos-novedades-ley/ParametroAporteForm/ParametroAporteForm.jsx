import { useState } from 'react';
import { Button } from '../../common/ui/Button/index.js';
import { Checkbox } from '../../common/forms/Checkbox/index.js';
import { DateInput } from '../../common/forms/DateInput/index.js';
import { FormField } from '../../common/forms/FormField/index.js';
import { Input } from '../../common/forms/Input/index.js';
import { Select } from '../../common/forms/Select/index.js';
import {
  crearEstadoParametro,
  prepararPayloadParametro,
} from './parametroAporteForm.model.js';
import styles from './ParametroAporteForm.module.css';

export function ParametroAporteForm({
  initialData,
  tiposAporte = [],
  onSubmit,
  onCancel,
  loading = false,
  submitLabel = 'Guardar',
}) {
  const [estado, setEstado] = useState(() =>
    crearEstadoParametro(initialData ?? {})
  );
  const esEdicion = Boolean(initialData?.id);

  function actualizar(campo, valor) {
    setEstado((actual) => ({ ...actual, [campo]: valor }));
  }

  function manejarEnvio(evento) {
    evento.preventDefault();
    onSubmit?.(prepararPayloadParametro(estado), estado);
  }

  return (
    <form className={styles.formulario} onSubmit={manejarEnvio}>
      <FormField label="Tipo de aporte" required className={styles.completo}>
        <Select
          name="tipo_aporte_id"
          value={String(estado.tipo_aporte_id ?? '')}
          onChange={(evento) => actualizar('tipo_aporte_id', evento.target.value)}
          options={tiposAporte.map((tipo) => ({
            value: String(tipo.id),
            label: `${tipo.codigo} · ${tipo.nombre}`,
          }))}
          placeholder="Seleccione un tipo de aporte"
          required
          disabled={loading || esEdicion}
        />
      </FormField>

      <FormField label="Vigente desde" required>
        <DateInput
          name="vigente_desde"
          value={estado.vigente_desde}
          onChange={(evento) => actualizar('vigente_desde', evento.target.value)}
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Vigente hasta">
        <DateInput
          name="vigente_hasta"
          value={estado.vigente_hasta}
          onChange={(evento) => actualizar('vigente_hasta', evento.target.value)}
          disabled={loading}
        />
      </FormField>

      <FormField label="Porcentaje empleado" required>
        <Input
          name="porcentaje_empleado"
          type="number"
          min="0"
          step="0.0001"
          value={estado.porcentaje_empleado}
          onChange={(evento) => actualizar('porcentaje_empleado', evento.target.value)}
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Porcentaje patronal" required>
        <Input
          name="porcentaje_patronal"
          type="number"
          min="0"
          step="0.0001"
          value={estado.porcentaje_patronal}
          onChange={(evento) => actualizar('porcentaje_patronal', evento.target.value)}
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Tope salario base">
        <Input
          name="tope_salario_base"
          type="number"
          min="0"
          step="0.01"
          value={estado.tope_salario_base}
          onChange={(evento) => actualizar('tope_salario_base', evento.target.value)}
          placeholder="Sin tope"
          disabled={loading}
        />
      </FormField>

      <FormField label="Estado">
        <Checkbox
          label="Parámetro activo"
          checked={Boolean(estado.activo)}
          onChange={(evento) => actualizar('activo', evento.target.checked)}
          disabled={loading}
        />
      </FormField>

      <div className={styles.acciones}>
        <Button variant="secondary" onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
        <Button type="submit" loading={loading}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default ParametroAporteForm;
