import {
  Alert,
  Button,
  EmptyState,
  Loader,
  PageHeader,
} from '../../components/common/index.js';
import { useMiPerfil } from '../../hooks/auth-rbac/useMiPerfil.js';
import styles from './MiPerfilPage.module.css';

function Dato({ etiqueta, valor }) {
  return (
    <div className={styles.dato}>
      <dt className={styles.etiqueta}>{etiqueta}</dt>
      <dd className={styles.valor}>{valor || '—'}</dd>
    </div>
  );
}

function nombreCompleto(persona) {
  if (!persona) return '';
  return [
    persona.primerNombre,
    persona.segundoNombre,
    persona.primerApellido,
    persona.segundoApellido,
  ]
    .filter(Boolean)
    .join(' ');
}

export function MiPerfilPage() {
  const { perfil, loading, error, cargar } = useMiPerfil();

  return (
    <div className={styles.pagina}>
      <PageHeader
        titulo="Mi perfil"
        descripcion="Datos de tu usuario y de la persona vinculada."
        breadcrumbs={[{ label: 'Mi perfil' }]}
      />

      {loading && !perfil && (
        <Loader variant="bloque" mensaje="Cargando perfil..." />
      )}

      {error && (
        <Alert variant="error" titulo="No se pudo cargar el perfil">
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={cargar}>
            Reintentar
          </Button>
        </Alert>
      )}

      {!loading && !error && perfil && (
        <div className={styles.tarjetas}>
          <section className={styles.tarjeta}>
            <h2 className={styles.tituloSeccion}>Cuenta</h2>
            <dl className={styles.lista}>
              <Dato etiqueta="Usuario" valor={perfil.usuario?.username} />
              <Dato
                etiqueta="Último acceso"
                valor={
                  perfil.usuario?.ultimoAcceso
                    ? new Date(perfil.usuario.ultimoAcceso).toLocaleString('es')
                    : null
                }
              />
            </dl>
          </section>

          <section className={styles.tarjeta}>
            <h2 className={styles.tituloSeccion}>Persona</h2>
            {perfil.persona ? (
              <dl className={styles.lista}>
                <Dato
                  etiqueta="Nombre completo"
                  valor={nombreCompleto(perfil.persona)}
                />
                <Dato etiqueta="Cédula" valor={perfil.persona.cedula} />
                <Dato etiqueta="Correo" valor={perfil.persona.email} />
                <Dato etiqueta="Teléfono" valor={perfil.persona.telefono} />
                <Dato etiqueta="Dirección" valor={perfil.persona.direccion} />
              </dl>
            ) : (
              <EmptyState
                titulo="Sin persona vinculada"
                mensaje="Tu usuario no tiene una persona asociada."
                image={false}
              />
            )}
          </section>

          <section className={styles.tarjeta}>
            <h2 className={styles.tituloSeccion}>Empresa</h2>
            <dl className={styles.lista}>
              <Dato
                etiqueta="Razón social"
                valor={perfil.empresa?.razonSocial}
              />
              <Dato etiqueta="Nombre comercial" valor={perfil.empresa?.nombreComercial} />
              <Dato etiqueta="RIF" valor={perfil.empresa?.rif} />
              <Dato etiqueta="Moneda" valor={perfil.empresa?.monedaCodigo} />
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}

export default MiPerfilPage;
