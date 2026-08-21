import Link from 'next/link';

export default function Home() {
  return (
    <main className="home-page">
      <section className="home-card">
        <span className="home-card__badge">Gestor SG-SST V1.0</span>
        <h1>Acceso seguro para una gestión responsable.</h1>
        <p>
          Autentícate o crea una cuenta para comenzar. Cada permiso y empresa autorizada se
          valida directamente en el servidor.
        </p>
        <div className="home-card__actions">
          <Link className="primary-link" href="/login">
            Iniciar sesión
          </Link>
          <Link className="secondary-link" href="/crear-cuenta">
            Crear cuenta
          </Link>
        </div>
      </section>
    </main>
  );
}
