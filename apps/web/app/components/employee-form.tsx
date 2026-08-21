'use client';

import type { FormEvent } from 'react';

import type { CatalogItem, Employee } from '../lib/employees';
import { dateInput } from '../lib/employees';

interface EmployeeFormProps {
  employee?: Employee;
  positions: CatalogItem[];
  workCenters: CatalogItem[];
  costCenters: CatalogItem[];
  loading: boolean;
  error: string | null;
  administrative?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function EmployeeForm({ employee, positions, workCenters, costCenters, loading, error, administrative, onSubmit }: EmployeeFormProps) {
  return (
    <form className="employee-form" onSubmit={onSubmit}>
      {administrative ? <section className="employee-admin-note"><strong>Edición administrativa</strong><p>Este registro está finalizado. El motivo y cada campo modificado quedarán en el historial.</p><label><span>Motivo del cambio *</span><textarea maxLength={1000} minLength={3} name="reason" required rows={3} /></label></section> : null}

      <section className="form-section"><div className="form-section__heading"><span className="section-number">01</span><h2>Identificación</h2><p>Datos personales básicos del trabajador.</p></div><div className="company-form-grid">
        <label><span>Tipo de documento *</span><select defaultValue={employee?.documentType ?? 'CC'} name="documentType" required><option>CC</option><option>CE</option><option>PPT</option><option>PA</option><option>TI</option></select></label>
        <label><span>Número de documento *</span><input defaultValue={employee?.documentNumber} maxLength={50} minLength={3} name="documentNumber" required /></label>
        <label><span>Nombres *</span><input defaultValue={employee?.firstNames} maxLength={150} minLength={2} name="firstNames" required /></label>
        <label><span>Apellidos *</span><input defaultValue={employee?.lastNames} maxLength={150} minLength={2} name="lastNames" required /></label>
        <label><span>Fecha de nacimiento *</span><input defaultValue={dateInput(employee?.birthDate)} name="birthDate" required type="date" /></label>
        <label><span>Género *</span><select defaultValue={employee?.gender ?? ''} name="gender" required><option disabled value="">Selecciona</option><option>Femenino</option><option>Masculino</option><option>No binario</option><option>Prefiero no decirlo</option></select></label>
        <label><span>Tipo de sangre</span><input defaultValue={employee?.bloodType ?? ''} maxLength={10} name="bloodType" placeholder="Ej. O+" /></label>
        <label><span>Nivel educativo</span><input defaultValue={employee?.educationLevel ?? ''} maxLength={100} name="educationLevel" /></label>
      </div></section>

      <section className="form-section"><div className="form-section__heading"><span className="section-number">02</span><h2>Información laboral</h2><p>Vinculación, cargo y centro de trabajo.</p></div><div className="company-form-grid">
        <label><span>Fecha de ingreso *</span><input defaultValue={dateInput(employee?.hireDate)} name="hireDate" required type="date" /></label>
        <label><span>Fecha de retiro</span><input defaultValue={dateInput(employee?.terminationDate)} name="terminationDate" type="date" /></label>
        <label><span>Tipo de contrato *</span><input defaultValue={employee?.contractType} maxLength={100} name="contractType" required /></label>
        <label><span>Cargo {administrative || employee ? '*' : ''}</span><select defaultValue={employee?.position?.id ?? ''} name="positionId"><option value="">Selecciona</option>{positions.filter(({ active }) => active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label><span>Ocupación *</span><input defaultValue={employee?.occupation} maxLength={150} name="occupation" required /></label>
        <label><span>Profesión</span><input defaultValue={employee?.profession ?? ''} maxLength={150} name="profession" /></label>
        <label><span>Centro de trabajo *</span><select defaultValue={employee?.workCenter?.id ?? ''} name="workCenterId" required><option disabled value="">Selecciona</option>{workCenters.filter(({ active }) => active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label><span>Centro de costo</span><select defaultValue={employee?.costCenter?.id ?? ''} name="costCenterId"><option value="">Sin asignar</option>{costCenters.filter(({ active }) => active).map((item) => <option key={item.id} value={item.id}>{item.code ? `${item.code} · ` : ''}{item.name}</option>)}</select></label>
        <label><span>Salario / IBC</span><input defaultValue={employee?.salaryIbc ?? ''} min="0" name="salaryIbc" step="0.01" type="number" /></label>
        <label><span>Nivel de riesgo del cargo</span><select defaultValue={employee?.jobRiskLevel ?? ''} name="jobRiskLevel"><option value="">No definido</option>{[1, 2, 3, 4, 5].map((risk) => <option key={risk} value={risk}>Riesgo {risk}</option>)}</select></label>
      </div></section>

      <section className="form-section"><div className="form-section__heading"><span className="section-number">03</span><h2>Seguridad social</h2><p>Entidades de afiliación del trabajador.</p></div><div className="company-form-grid">
        <label><span>EPS *</span><input defaultValue={employee?.eps} maxLength={150} name="eps" required /></label>
        <label><span>ARL *</span><input defaultValue={employee?.arl} maxLength={150} name="arl" required /></label>
        <label><span>Fondo de pensiones *</span><input defaultValue={employee?.pensionFund} maxLength={150} name="pensionFund" required /></label>
        <label><span>Caja de compensación</span><input defaultValue={employee?.compensationFund ?? ''} maxLength={150} name="compensationFund" /></label>
      </div></section>

      <section className="form-section"><div className="form-section__heading"><span className="section-number">04</span><h2>Contacto</h2><p>Ubicación y contacto de emergencia.</p></div><div className="company-form-grid">
        <label><span>Teléfono</span><input defaultValue={employee?.phone ?? ''} maxLength={30} name="phone" /></label>
        <label><span>Correo</span><input defaultValue={employee?.email ?? ''} maxLength={255} name="email" type="email" /></label>
        <label className="field-wide"><span>Dirección</span><input defaultValue={employee?.address ?? ''} maxLength={250} name="address" /></label>
        <label><span>Departamento</span><input defaultValue={employee?.department ?? ''} maxLength={100} name="department" /></label>
        <label><span>Ciudad</span><input defaultValue={employee?.city ?? ''} maxLength={100} name="city" /></label>
        <label><span>Contacto de emergencia</span><input defaultValue={employee?.emergencyContactName ?? ''} maxLength={150} name="emergencyContactName" /></label>
        <label><span>Teléfono de emergencia</span><input defaultValue={employee?.emergencyContactPhone ?? ''} maxLength={30} name="emergencyContactPhone" /></label>
        <label><span>Parentesco</span><input defaultValue={employee?.emergencyRelationship ?? ''} maxLength={100} name="emergencyRelationship" /></label>
      </div></section>

      <div className="form-actions"><p>{employee ? 'Los cambios se guardarán con control de versión.' : 'El registro iniciará como borrador.'}</p>{error ? <span className="form-message form-message--error">{error}</span> : null}<button className="primary-button" disabled={loading} type="submit">{loading ? 'Guardando…' : employee ? 'Guardar cambios' : 'Crear empleado'}</button></div>
    </form>
  );
}
