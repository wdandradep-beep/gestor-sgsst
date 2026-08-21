'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PrivateShell } from '../../components/private-shell';
import { ApiClientError, apiBlob, apiFetch, getMe } from '../../lib/api';
import type { Applicability, Company } from '../../lib/company';
import { riskNames } from '../../lib/company';

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return <div className="detail-item"><dt>{label}</dt><dd>{value || 'No registrado'}</dd></div>;
}

export default function CompanyPage() {
  const router = useRouter();
  const [company, setCompany] = useState<Company | null>(null);
  const [applicability, setApplicability] = useState<Applicability | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    void getMe()
      .then(async (user) => {
        if (!user.authorizedCompanies.length) {
          router.replace(user.registrationIntent === 'COMPANY_MANAGER' ? '/onboarding/empresa' : '/login');
          return;
        }
        const storedId = sessionStorage.getItem('gestor.companyId');
        const companyId = user.authorizedCompanies.some((item) => item.id === storedId)
          ? storedId!
          : user.authorizedCompanies[0].id;
        sessionStorage.setItem('gestor.companyId', companyId);
        const [companyData, profileData] = await Promise.all([
          apiFetch<Company>(`/api/v1/companies/${companyId}`),
          apiFetch<Applicability>(`/api/v1/companies/${companyId}/applicability`),
        ]);
        setCompany(companyData);
        setApplicability(profileData);
        if (companyData.logo) {
          const blob = await apiBlob(companyData.logo.url);
          objectUrl = URL.createObjectURL(blob);
          setLogoUrl(objectUrl);
        }
      })
      .catch((caught: unknown) => {
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace('/login');
          return;
        }
        setError(caught instanceof Error ? caught.message : 'No fue posible cargar la empresa.');
      });

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [router]);

  if (error) {
    return <PrivateShell title="Empresa" description="Información general de la organización."><div className="form-message form-message--error">{error}</div></PrivateShell>;
  }

  if (!company || !applicability) {
    return <div className="route-loading">Cargando información empresarial…</div>;
  }

  return (
    <PrivateShell
      title={company.legalName}
      description="Información empresarial y clasificación normativa actual."
      action={company.canManage ? <Link className="outline-button" href="/app/empresa/editar">Editar información</Link> : undefined}
    >
      <section className="company-hero-card">
        <div className="company-logo-frame">{logoUrl ? <Image alt={`Logo de ${company.legalName}`} height={80} src={logoUrl} unoptimized width={80} /> : <span>{company.legalName.slice(0, 2).toUpperCase()}</span>}</div>
        <div><span className="status-pill status-pill--positive">Empresa activa</span><h2>{company.tradeName || company.legalName}</h2><p>{company.documentType} {company.documentNumber}</p></div>
        <div className="profile-card"><span>Perfil normativo actual</span><strong>{applicability.profile.code}</strong><small>{applicability.profile.name}</small></div>
      </section>

      <div className="company-sections">
        <section className="info-card"><div className="info-card__heading"><h2>Responsables</h2><span>Gobierno del SG-SST</span></div><dl className="details-grid"><Detail label="Representante legal" value={company.legalRepresentative} /><Detail label="Responsable SG-SST" value={company.sgsstResponsible} /><Detail label="Correo SG-SST" value={company.sgsstEmail} /></dl></section>
        <section className="info-card"><div className="info-card__heading"><h2>Clasificación</h2><span>Base de aplicabilidad</span></div><dl className="details-grid"><Detail label="Trabajadores declarados" value={company.declaredWorkerCount} /><Detail label="Clase de riesgo" value={`Riesgo ${riskNames[company.riskClass]}`} /><Detail label="Código CIIU" value={company.ciiuCode} /><Detail label="Actividad económica" value={company.economicActivity} /></dl><div className="information-note">La clasificación se calcula con el catálogo normativo persistido y se aplicará a auditorías futuras.</div></section>
        <section className="info-card"><div className="info-card__heading"><h2>Ubicación y contacto</h2><span>Sede principal</span></div><dl className="details-grid"><Detail label="Departamento" value={company.department} /><Detail label="Ciudad" value={company.city} /><Detail label="Dirección" value={company.address} /><Detail label="Teléfono" value={company.phone} /><Detail label="Correo empresarial" value={company.companyEmail} /><Detail label="Sitio web" value={company.website} /></dl></section>
        <section className="info-card"><div className="info-card__heading"><h2>Identificación</h2><span>Datos legales</span></div><dl className="details-grid"><Detail label="Razón social" value={company.legalName} /><Detail label="Nombre comercial" value={company.tradeName} /><Detail label="Tipo de persona" value={company.personType === 'LEGAL' ? 'Persona jurídica' : 'Persona natural'} /><Detail label="Régimen tributario" value={company.taxRegime} /></dl></section>
      </div>
    </PrivateShell>
  );
}
