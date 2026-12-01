import { useEffect, useMemo, useRef } from 'react';
import { Badge, Checkbox } from '../../common/index.js';
import {
  agruparMetodos,
  alternarSeleccionGrupoMetodos,
  alternarSeleccionMetodo,
  contarMetodosSeleccionados,
} from './metodosTree.model.js';
import styles from './MetodosTree.module.css';

function CheckboxGrupo({ ids, seleccionados, deshabilitado, onChange, etiqueta }) {
  const referencia = useRef(null);
  const marcadas = ids.filter((id) => seleccionados.has(String(id))).length;
  const todas = ids.length > 0 && marcadas === ids.length;
  const parcial = marcadas > 0 && !todas;

  useEffect(() => {
    if (referencia.current) {
      referencia.current.indeterminate = parcial;
    }
  }, [parcial]);

  return (
    <Checkbox
      ref={referencia}
      checked={todas}
      disabled={deshabilitado}
      label={`${etiqueta} (${marcadas}/${ids.length})`}
      className={styles.grupoCheck}
      onChange={(evento) => onChange(evento.target.checked)}
    />
  );
}

export function MetodosTree({
  metodos = [],
  seleccionados = [],
  onSeleccionChange,
  soloLectura = false,
  readonly = false,
  titulo = 'Métodos por subsistema y clase',
}) {
  const esSoloLectura = soloLectura || readonly;
  const grupos = useMemo(() => agruparMetodos(metodos), [metodos]);
  const seleccionadosSet = useMemo(
    () => new Set(seleccionados.map(String)),
    [seleccionados]
  );
  const cantidadSeleccionadas = contarMetodosSeleccionados(
    metodos,
    seleccionados
  );

  function cambiarMetodo(metodo) {
    if (esSoloLectura) return;
    onSeleccionChange?.(alternarSeleccionMetodo(seleccionados, metodo.id));
  }

  function cambiarGrupo(ids, marcado) {
    if (esSoloLectura) return;
    onSeleccionChange?.(
      alternarSeleccionGrupoMetodos(seleccionados, ids, marcado)
    );
  }

  const nombresSubsistemas = Object.keys(grupos).sort((a, b) =>
    a.localeCompare(b, 'es')
  );

  return (
    <section className={styles.arbol} aria-label={titulo}>
      <header className={styles.cabecera}>
        <div>
          <h3 className={styles.titulo}>{titulo}</h3>
          <p className={styles.descripcion}>
            {nombresSubsistemas.length} subsistemas · {metodos.length} métodos
          </p>
        </div>
        <Badge variant={esSoloLectura ? 'neutral' : 'accent'} size="sm">
          {cantidadSeleccionadas}/{metodos.length} seleccionados
        </Badge>
      </header>

      {nombresSubsistemas.length === 0 ? (
        <p className={styles.vacio}>No hay métodos disponibles.</p>
      ) : (
        <div className={styles.grupos}>
          {nombresSubsistemas.map((nombreSubsistema) => {
            const clases = grupos[nombreSubsistema];
            const nombresClases = Object.keys(clases).sort((a, b) =>
              a.localeCompare(b, 'es')
            );
            const idsSubsistema = nombresClases.flatMap((nombreClase) =>
              clases[nombreClase].map((metodo) => metodo.id)
            );

            return (
              <article key={nombreSubsistema} className={styles.grupo}>
                <div className={styles.grupoHeader}>
                  <CheckboxGrupo
                    ids={idsSubsistema}
                    seleccionados={seleccionadosSet}
                    deshabilitado={esSoloLectura}
                    onChange={(marcado) => cambiarGrupo(idsSubsistema, marcado)}
                    etiqueta={nombreSubsistema}
                  />
                  <Badge variant="info" size="sm">
                    {nombreSubsistema}
                  </Badge>
                </div>

                <div className={styles.clases}>
                  {nombresClases.map((nombreClase) => {
                    const metodosClase = clases[nombreClase];
                    const idsClase = metodosClase.map((metodo) => metodo.id);

                    return (
                      <div key={nombreClase} className={styles.clase}>
                        <CheckboxGrupo
                          ids={idsClase}
                          seleccionados={seleccionadosSet}
                          deshabilitado={esSoloLectura}
                          onChange={(marcado) => cambiarGrupo(idsClase, marcado)}
                          etiqueta={nombreClase}
                        />
                        <div className={styles.metodos}>
                          {metodosClase.map((metodo) => (
                            <Checkbox
                              key={metodo.id}
                              checked={seleccionadosSet.has(String(metodo.id))}
                              disabled={esSoloLectura}
                              label={
                                <span className={styles.etiquetaMetodo}>
                                  <strong>{metodo.metodo}</strong>
                                  <small>{metodo.descripcion || nombreClase}</small>
                                </span>
                              }
                              onChange={() => cambiarMetodo(metodo)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MetodosTree;
