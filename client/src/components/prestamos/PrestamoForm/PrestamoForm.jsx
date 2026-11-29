import { useState } from 'react';
import { Button } from '../../common/ui/Button/index.js';
import { DateInput } from '../../common/forms/DateInput/index.js';
import { FormField } from '../../common/forms/FormField/index.js';
import { Input } from '../../common/forms/Input/index.js';
import { Select } from '../../common/forms/Select/index.js';
import { Textarea } from '../../common/forms/Textarea/index.js';
import {
  MODALIDADES_DESCUENTO,
  calcularCuota,
  crearEstadoPrestamo,
  prepararPayloadPrestamo,
} from './prestamoForm.model.js';
import styles from './PrestamoForm.module.css';

function nombrePersona(contrato) {
  const persona = contrato?.persona ?? contrato ?? {};
  return [persona.primer_nombre, persona.primer_apellido]
    .filter(Boolean)
    .join(' ');
}

export function PrestamoForm({
  initialData,
  contratos = [],
  conceptos = [],
  onSubmit,
  onCancel,
  loading = false,
  submitLabel = 'Guardar',
}) {
  const [estado, setEstado] = useState(() =>
    crearEstadoPrestamo(initialData ?? {})
  );

  function actualizar(campo, valor) {
    setEstado((actual) => ({ ...actual, [campo]: valor }));
  }

  function manejarEnvio(evento) {
    evento.preventDefault();
    onSubmit?.(prepararPayloadPrestamo(estado), estado);
  }

  const cuotaEstimada = calcularCuota(
    Number(estado.monto_aprobado || 0),
    Math.max(1, Number(estado.nro_cuotas || 1))
  );

  return (
    <form className={styles.formulario} onSubmit={manejarEnvio}>
      <FormField label="Contrato" required className={styles.completo}>
        {contratos.length > 0 ? (
          <Select
            name="contrato_id"
            value={estado.contrato_id}
            onChange={(evento) => actualizar('contrato_id', evento.target.value)}
            options={contratos.map((contrato) => ({
              value: String(contrato.id),
              label: `${nombrePersona(contrato)} · ${contrato.persona?.cedula ?? contrato.cedula ?? ''} · ${contrato.cargo_nombre ?? contrato.cargo?.nombre ?? ''}`,
            }))}
            placeholder="Seleccione un contrato"
            required
            disabled={loading}
          />
        ) : (
          <Input
            name="contrato_id"
            value={estado.contrato_id}
            onChange={(evento) => actualizar('contrato_id', evento.target.value)}
            placeholder="Identificador del contrato"
            required
            disabled={loading}
          />
        )}
      </FormField>

      <FormField label="Concepto de descuento" required>
        {conceptos.length > 0 ? (
          <Select
            name="concepto_id"
            value={estado.concepto_id}
            onChange={(evento) => actualizar('concepto_id', evento.target.value)}
            options={conceptos.map((concepto) => ({
              value: String(concepto.id),
              label: concepto.nombre,
            }))}
            placeholder="Seleccione un concepto"
            required
            disabled={loading}
          />
        ) : (
          <Input
            name="concepto_id"
            value={estado.concepto_id}
            onChange={(evento) => actualizar('concepto_id', evento.target.value)}
            placeholder="Identificador del concepto"
            required
            disabled={loading}
          />
        )}
      </FormField>

      <FormField label="Monto aprobado" required>
        <Input
          name="monto_aprobado"
          type="number"
          min="0.01"
          step="0.01"
          value={estado.monto_aprobado}
          onChange={(evento) => {
            actualizar('monto_aprobado', evento.target.value);
            actualizar('monto_total', evento.target.value);
          }}
          placeholder="0.00"
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Modalidad de descuento" required>
        <Select
          name="modalidad_descuento"
          value="CUOTA_FIJA"
          options={MODALIDADES_DESCUENTO}
          disabled
        />
      </FormField>

      <FormField label="Número de cuotas" required>
        <Input
          name="nro_cuotas"
          type="number"
          min="1"
          step="1"
          value={estado.nro_cuotas}
          onChange={(evento) => {
            actualizar('nro_cuotas', evento.target.value);
            actualizar('cuotas', evento.target.value);
          }}
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Valor de cuota">
        <Input
          name="valor_cuota"
          type="number"
          value={cuotaEstimada}
          placeholder="Se calcula automáticamente"
          disabled
        />
      </FormField>

      <FormField label="Fecha de aprobación" required>
        <DateInput
          name="fecha_aprobacion"
          value={estado.fecha_aprobacion}
          onChange={(evento) => actualizar('fecha_aprobacion', evento.target.value)}
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Inicio del descuento" required>
        <DateInput
          name="fecha_inicio_descuento"
          value={estado.fecha_inicio_descuento}
          onChange={(evento) =>
            actualizar('fecha_inicio_descuento', evento.target.value)
          }
          required
          disabled={loading}
        />
      </FormField>

      <FormField label="Observación" className={styles.completo}>
        <Textarea
          name="observacion"
          value={estado.observacion}
          onChange={(evento) => actualizar('observacion', evento.target.value)}
          maxLength={250}
          rows={3}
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

export default PrestamoForm;
