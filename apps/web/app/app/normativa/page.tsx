'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { PrivateShell } from '../../components/private-shell';
import { ApiClientError, apiFetch, getMe } from '../../lib/api';
import type { CompanyNormativeCatalog, NormativeCycle } from '../../lib/normative';

const cycleLabels: Record<string, string> = {
  ALL: 'Todos',
  P: 'Planear',
  H: 'Hacer',
  V: 'Verificar',
  A: 'Actuar',
};

const riskLabels = ['', 'I', 'II', 'III', 'IV', 'V'];

function itemCountLabel(count: number) {
  return `${count} ${count === 1 ? 'ítem' : 'ítems'}`;
}

export default function NormativePage() {
  const router = useRouter();
  const [data, setData] = useState<CompanyNormativeCatalog | null>(null);
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getMe()
      .then(async (user) => {
        if (!user.authorizedCompanies.length) {
          router.replace(
            user.registrationIntent === 'COMPANY_MANAGER' ? '/onboarding/empresa' : '/login',
          );
          return;
        }
        const storedId = sessionStorage.getItem('gestor.companyId');
        const companyId = user.authorizedCompanies.some(({ id }) => id === storedId)
          ? storedId!
          : user.authorizedCompanies[0].id;
        sessionStorage.setItem('gestor.companyId', companyId);
        setData(
          await apiFetch<CompanyNormativeCatalog>(
            `/api/v1/companies/${companyId}/normative-catalog`,
          ),
        );
      })
      .catch((caught: unknown) => {
        if (caught instanceof ApiClientError && caught.status === 401) {
          router.replace('/login');
          return;
        }
        setError(
          caught instanceof Error ? caught.message : 'No fue posible cargar el catálogo normativo.',
        );
      });
  }, [router]);

  const filteredCycles = useMemo(() => {
    if (!data) return [];
    const normalizedSearch = search.trim().toLocaleLowerCase('es-CO');
    return data.catalog.cycles
      .filter((cycle) => cycleFilter === 'ALL' || cycle.code === cycleFilter)
      .map((cycle) => ({
        ...cycle,
        sections: cycle.sections
          .map((section) => ({
            ...section,
            items: section.items.filter(
              (item) =>
                !normalizedSearch ||
                item.numeral.toLocaleLowerCase('es-CO').includes(normalizedSearch) ||
                item.title.toLocaleLowerCase('es-CO').includes(normalizedSearch),
            ),
          }))
          .filter((section) => section.items.length > 0),
      }))
      .filter((cycle) => cycle.sections.length > 0 || !normalizedSearch);
  }, [cycleFilter, data, search]);

  if (error) {
    return (
      <PrivateShell title="Normativa" description="Catálogo PHVA aplicable a la empresa.">
        <div className="form-message form-message--error">{error}</div>
      </PrivateShell>
    );
  }

  if (!data) return <div className="route-loading">Cargando catálogo normativo…</div>;

  const { catalog, companyClassification } = data;

  return (
    <PrivateShell
      title="Catálogo normativo PHVA"
      description="Consulta estructurada de los ítems aplicables a la clasificación actual de la empresa."
    >
      {catalog.catalogType === 'TECHNICAL_DEMO' && (
        <div className="normative-warning" role="status">
          <strong>Catálogo técnico de demostración — NO OFICIAL</strong>
          <span>
            La fuente oficial de la Resolución 0312 de 2019 sigue pendiente. Estos ítems validan el
            motor y no representan contenido regulatorio.
          </span>
        </div>
      )}

      <section className="normative-hero">
        <div>
          <span className="normative-kicker">Norma y versión seleccionadas por el backend</span>
          <h2>{catalog.norm.name}</h2>
          <p>{catalog.version.name}</p>
        </div>
        <div className="normative-profile">
          <span>Perfil aplicable</span>
          <strong>{catalog.profile.code}</strong>
          <small>{catalog.profile.name}</small>
        </div>
        <dl className="normative-classification">
          <div>
            <dt>Trabajadores</dt>
            <dd>{companyClassification.workerCount}</dd>
          </div>
          <div>
            <dt>Riesgo</dt>
            <dd>{riskLabels[companyClassification.riskClass]}</dd>
          </div>
          <div>
            <dt>Ítems aplicables</dt>
            <dd>{catalog.summary.totalItems}</dd>
          </div>
        </dl>
      </section>

      <section className="phva-card-grid" aria-label="Resumen por ciclo PHVA">
        {catalog.cycles.map((cycle) => (
          <article className={`phva-card phva-card--${cycle.code.toLowerCase()}`} key={cycle.id}>
            <span className="phva-card__code">{cycle.code}</span>
            <div>
              <h3>{cycleLabels[cycle.code] ?? cycle.name}</h3>
              <p>{itemCountLabel(cycle.totalItems)} aplicables</p>
            </div>
            <strong>{cycle.totalWeight}</strong>
            <small>Peso acumulado</small>
          </article>
        ))}
      </section>

      <section className="normative-browser">
        <div className="normative-filters">
          <label>
            <span>Ciclo PHVA</span>
            <select value={cycleFilter} onChange={(event) => setCycleFilter(event.target.value)}>
              {Object.entries(cycleLabels).map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </label>
          <label className="normative-search">
            <span>Buscar por numeral o descripción</span>
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ej. DEMO-P-001"
              type="search"
              value={search}
            />
          </label>
        </div>

        {filteredCycles.length === 0 ? (
          <div className="normative-empty">No hay ítems que coincidan con los filtros.</div>
        ) : (
          <div className="normative-cycles">
            {filteredCycles.map((cycle) => (
              <CycleCatalog cycle={cycle} key={cycle.id} />
            ))}
          </div>
        )}
      </section>
    </PrivateShell>
  );
}

function CycleCatalog({ cycle }: { cycle: NormativeCycle }) {
  if (cycle.sections.length === 0) return null;
  return (
    <section className="normative-cycle">
      <header>
        <span className={`cycle-badge cycle-badge--${cycle.code.toLowerCase()}`}>{cycle.code}</span>
        <div>
          <h2>{cycleLabels[cycle.code] ?? cycle.name}</h2>
          <p>{itemCountLabel(cycle.totalItems)} en el catálogo resuelto</p>
        </div>
      </header>
      <div className="normative-accordions">
        {cycle.sections.map((section) => (
          <details key={section.id}>
            <summary>
              <span>{section.name}</span>
              <small>{itemCountLabel(section.items.length)}</small>
            </summary>
            <div className="normative-table-wrap">
              <table className="normative-table">
                <thead>
                  <tr>
                    <th>Numeral</th>
                    <th>Descripción</th>
                    <th>Valor</th>
                    <th>Criterio / modo de verificación</th>
                  </tr>
                </thead>
                <tbody>
                  {section.items.map((item) => (
                    <tr key={item.id}>
                      <td><code>{item.numeral}</code></td>
                      <td>{item.title}</td>
                      <td>{item.weight}</td>
                      <td>
                        {item.criterion || item.verificationMode || (
                          <span className="muted-value">No cargado</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
