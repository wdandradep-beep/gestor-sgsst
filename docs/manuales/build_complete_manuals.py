from pathlib import Path
from datetime import date
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
DIAGRAMS = ROOT / "diagramas"
OUT = ROOT
TODAY = "10 de diciembre de 2026"

def shade(cell, fill="E7E7E7"):
    tcpr=cell._tc.get_or_add_tcPr(); shd=tcpr.find(qn("w:shd"))
    if shd is None: shd=OxmlElement("w:shd"); tcpr.append(shd)
    shd.set(qn("w:fill"), fill)

def cell_text(cell, text, bold=False, size=9):
    cell.text=""; p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(0)
    r=p.add_run(str(text)); r.bold=bold; r.font.name="Times New Roman"; r.font.size=Pt(size); r.font.color.rgb=RGBColor(0,0,0)

def page_field(p):
    p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run(); begin=OxmlElement("w:fldChar"); begin.set(qn("w:fldCharType"),"begin"); instr=OxmlElement("w:instrText"); instr.set(qn("xml:space"),"preserve"); instr.text=" PAGE "; end=OxmlElement("w:fldChar"); end.set(qn("w:fldCharType"),"end"); r._r.extend([begin,instr,end])

def setup(doc):
    sec=doc.sections[0]; sec.top_margin=Inches(1); sec.bottom_margin=Inches(1); sec.left_margin=Inches(1); sec.right_margin=Inches(1)
    n=doc.styles["Normal"]; n.font.name="Times New Roman"; n.font.size=Pt(12); n.font.color.rgb=RGBColor(0,0,0); n.paragraph_format.space_after=Pt(6); n.paragraph_format.line_spacing=1.1
    for name,size in (("Title",18),("Heading 1",15),("Heading 2",13),("Heading 3",12)):
        s=doc.styles[name]; s.font.name="Times New Roman"; s.font.size=Pt(size); s.font.bold=True; s.font.color.rgb=RGBColor(0,0,0); s.paragraph_format.space_before=Pt(10); s.paragraph_format.space_after=Pt(6)
    for sec in doc.sections: page_field(sec.footer.paragraphs[0])

def cover(doc, subtitle):
    for _ in range(4): doc.add_paragraph()
    p=doc.add_paragraph(style="Title"); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run("GESTOR SG-SST V1.0")
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run(subtitle); r.bold=True; r.font.name="Times New Roman"; r.font.size=Pt(14)
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run("Manual para la versión local documentada")
    for _ in range(3): doc.add_paragraph()
    t=doc.add_table(rows=5,cols=2); t.alignment=WD_TABLE_ALIGNMENT.CENTER
    data=[("Asignatura","Ingeniería de Software II"),("Docente","Julieth Carolina Rios Bocanegra"),("Integrantes","William David Andrade Pereira"),("","Jhonathan Alfonso Florian Arevalo"),("Fecha","10 de diciembre de 2026")]
    for row,vals in zip(t.rows,data):
        for c,v in zip(row.cells,vals): cell_text(c,v); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
    doc.add_page_break()

def toc(doc, entries):
    doc.add_heading("Contenido",1)
    for e in entries: doc.add_paragraph(e, style="List Number")

def table(doc, headers, rows, size=8):
    t=doc.add_table(rows=1,cols=len(headers)); t.style="Table Grid"; t.alignment=WD_TABLE_ALIGNMENT.CENTER
    for c,h in zip(t.rows[0].cells,headers): cell_text(c,h,True,size); shade(c)
    for vals in rows:
        cells=t.add_row().cells
        for c,v in zip(cells,vals): cell_text(c,v,False,size); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
    doc.add_paragraph(); return t

def fig(doc, path, caption, width=6.2):
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run().add_picture(str(path),width=Inches(width))
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run(caption); r.italic=True; r.font.name="Times New Roman"; r.font.size=Pt(10)

def step(doc,text): doc.add_paragraph(text,style="List Number")
def bullet(doc,text): doc.add_paragraph(text,style="List Bullet")
def code(doc,text):
    p=doc.add_paragraph(); r=p.add_run(text); r.font.name="Consolas"; r.font.size=Pt(9)

def user_manual():
    d=Document(); setup(d); cover(d,"MANUAL DE USUARIO")
    toc(d,["Presentación, alcance y roles","Acceso y navegación","Empresa y clasificación","Empleados","Novedades laborales","Soportes documentales","Salud privada","Normativa PHVA","Auditorías","Mensajes, preguntas frecuentes y soporte","Control de versión"])
    d.add_heading("1. Presentación, alcance y roles",1)
    d.add_paragraph("En este manual explicamos cómo usamos Gestor SG-SST V1.0 para administrar información empresarial, trabajadores, soportes, novedades laborales, normativa y auditorías. Las novedades laborales conservan fechas, estados, observaciones y datos complementarios que sirven como insumo para la gestión laboral y los procesos de nómina.")
    d.add_paragraph("La interfaz muestra únicamente las acciones permitidas para la sesión activa. El backend valida nuevamente cada operación y el alcance de la empresa.")
    table(d,["Rol","Acciones principales"],[("PLATFORM_ADMIN","Administra usuarios y asignaciones; consulta y gestiona información empresarial según permisos."),("SUPERVISOR","Gestiona su empresa, empleados, catálogos, novedades, documentos y el ciclo de revisión de auditorías."),("AUDITOR","Consulta el catálogo autorizado, responde auditorías asignadas y carga evidencias según la asignación."),("Usuario autorizado","Consulta información empresarial o sensible solo si cuenta con el permiso correspondiente.")])
    d.add_heading("2. Acceso y navegación",1)
    d.add_paragraph("Requisitos: navegador actualizado, conexión al entorno local y una cuenta autorizada. En la instalación local la dirección es http://localhost:3000/login.")
    step(d,"Abra la dirección de acceso y escriba Correo electrónico y Contraseña."); step(d,"Seleccione Iniciar sesión."); step(d,"Revise la barra de navegación y seleccione Empresa, Empleados, Normativa o Auditorías según la tarea."); step(d,"Seleccione Cerrar sesión al finalizar.")
    d.add_paragraph("La recuperación de cuenta se gestiona por el canal administrativo definido para el entorno; no se solicita información sensible por la interfaz de soporte.")
    fig(d,ASSETS/"01-acceso.png","Figura 1. Pantalla de acceso local.")
    d.add_heading("3. Empresa y clasificación",1)
    d.add_paragraph("Rol autorizado: SUPERVISOR de la empresa o PLATFORM_ADMIN con permiso. Condición previa: sesión ACTIVE y empresa autorizada.")
    step(d,"Seleccione Empresa."); step(d,"Revise razón social, NIT, representante legal, responsable SG-SST, ubicación y contacto."); step(d,"Verifique trabajadores declarados, clase de riesgo, CIIU y perfil normativo calculado."); step(d,"Seleccione Editar información, cambie los campos autorizados y confirme Guardar cambios.")
    d.add_paragraph("Resultado esperado: se actualiza la ficha y el sistema conserva el control de versión."); fig(d,ASSETS/"02-empresa.png","Figura 2. Información empresarial y clasificación.")
    d.add_heading("4. Empleados",1)
    d.add_paragraph("Rol autorizado: SUPERVISOR con permiso EMPLOYEE_VIEW o EMPLOYEE_MANAGE; PLATFORM_ADMIN según sus permisos. Condición previa: empresa autorizada y catálogos disponibles.")
    step(d,"Seleccione Empleados y use Buscar o los filtros."); step(d,"Seleccione Ver ficha en el registro requerido."); step(d,"Consulte Identificación, Información laboral, Seguridad social, Contacto, Novedades, Soportes y Salud privada según permiso.")
    fig(d,ASSETS/"03-empleados.png","Figura 3. Listado y filtros de empleados.")
    d.add_heading("4.1 Crear o editar",2)
    step(d,"Seleccione Nuevo empleado o Editar datos."); step(d,"Complete los campos obligatorios y relacione cargo, centro de trabajo y centro de costo cuando corresponda."); step(d,"Seleccione Guardar."); step(d,"Compruebe el estado Borrador y el mensaje de confirmación.")
    fig(d,ASSETS/"04-editar-empleado.png","Figura 4. Formulario de edición de empleado.")
    d.add_heading("4.2 Finalizar, estado e historial",2)
    step(d,"Abra un registro Borrador y seleccione Finalizar registro."); step(d,"Confirme la operación y compruebe Finalizado."); step(d,"Use Marcar inactivo para cambiar el estado laboral cuando corresponda."); step(d,"Abra Historial para revisar estado anterior, nuevo estado, fecha y usuario responsable.")
    d.add_heading("5. Novedades laborales",1)
    d.add_paragraph("Rol autorizado: SUPERVISOR con EMPLOYEE_MANAGE. Condición previa: ficha de empleado dentro del alcance de la empresa.")
    step(d,"En la ficha, seleccione Novedades laborales y luego Nueva novedad."); step(d,"Seleccione Tipo: Incapacidad, Accidente, Vacaciones, Licencia o Ausencia."); step(d,"Complete Estado, Fecha inicial, Fecha final cuando aplique y Observaciones."); step(d,"Diligencie datos específicos como Origen, Entidad emisora, Días autorizados o Detalles del accidente."); step(d,"Seleccione Registrar novedad y compruebe el registro cronológico.")
    fig(d,ASSETS/"05-novedades.png","Figura 5. Registro e historial de novedades laborales.")
    d.add_heading("6. Soportes documentales",1)
    d.add_paragraph("Rol autorizado: SUPERVISOR con DOCUMENT_MANAGE; los usuarios autorizados consultan según sus permisos. Condición previa: archivo permitido y menor o igual a 10 MB.")
    step(d,"Seleccione Soportes y luego Cargar soporte."); step(d,"Elija la categoría, archivo, fecha del documento y vencimiento."); step(d,"Seleccione Cargar soporte."); step(d,"Compruebe el estado Vigente, Por vencer o Vencido."); step(d,"Use Descargar o Archivar según los permisos.")
    fig(d,ASSETS/"06-soportes.png","Figura 6. Carga y estados de soportes.")
    d.add_heading("7. Salud privada",1)
    d.add_paragraph("Rol autorizado: usuario con SENSITIVE_INFORMATION_VIEW. Condición previa: autorización explícita y ficha dentro del alcance.")
    step(d,"Abra la ficha del empleado y seleccione Salud privada."); step(d,"Revise el indicador Acceso restringido."); step(d,"Consulte o actualice solo los campos habilitados y seleccione Guardar cuando corresponda.")
    d.add_paragraph("El sistema separa esta información de la ficha laboral general y restringe su consulta."); fig(d,ASSETS/"07-salud-privada.png","Figura 7. Información privada de salud.")
    d.add_heading("8. Normativa PHVA",1)
    d.add_paragraph("Rol autorizado: usuario autenticado con permiso NORMATIVE_CATALOG_VIEW. Condición previa: empresa autorizada para la consulta contextual.")
    step(d,"Seleccione Normativa."); step(d,"Revise perfil aplicable, trabajadores, riesgo y cantidad de ítems."); step(d,"Use Ciclo PHVA para seleccionar Todos, Planear, Hacer, Verificar o Actuar."); step(d,"Use Buscar por numeral o descripción y abra las secciones necesarias.")
    fig(d,ASSETS/"08-normativa.png","Figura 8. Catálogo PHVA y filtros.",width=6.1)
    d.add_heading("9. Auditorías",1)
    d.add_paragraph("Rol autorizado: SUPERVISOR para administrar y revisar; AUDITOR para evaluar auditorías asignadas. Condición previa: auditoría y asignación válidas.")
    step(d,"Seleccione Auditorías y filtre por código, nombre o estado."); step(d,"Abra la auditoría y revise su perfil snapshot, estado y porcentaje evaluado."); step(d,"El AUDITOR responde ítems y agrega evidencias según su asignación."); step(d,"El SUPERVISOR solicita revisión, devuelve o aprueba una versión de respuesta y conserva el historial.")
    fig(d,ASSETS/"09-auditorias.png","Figura 9. Consulta de auditorías.")
    d.add_heading("10. Mensajes, preguntas frecuentes y soporte",1)
    table(d,["Pregunta o mensaje","Qué hacemos"],[("No veo una empresa o trabajador","Verificamos la sesión, el rol, los permisos y la empresa seleccionada."),("El sistema rechaza un campo","Revisamos los campos obligatorios, el formato y los mensajes en español."),("No puedo editar una ficha finalizada","Consultamos el historial y solicitamos la corrección administrativa autorizada."),("El soporte aparece vencido","Cargamos una versión actualizada y conservamos el registro anterior archivado."),("La consulta de salud está restringida","Solicitamos al administrador el permiso específico; no compartimos datos por canales informales."),("Necesito soporte técnico","Reportamos ruta, fecha, usuario afectado sin contraseña, mensaje visible y pasos para reproducir.")])
    d.add_heading("11. Control de versión",1); table(d,["Versión","Fecha","Descripción"],[("1.0","10/12/2026","Manual de usuario completo con roles, procedimientos, capturas y soporte.")])
    d.save(OUT/"Manual_Usuario_Gestor_SGSST_V1.0_Completo.docx")

def technical_manual():
    d=Document(); setup(d); cover(d,"MANUAL TÉCNICO")
    toc(d,["Descripción y alcance","Arquitectura","Tecnologías y código fuente","Diagramas del sistema","Base de datos","Instalación y configuración","API y endpoints","Seguridad","Pruebas y trazabilidad","Despliegue, respaldo y mantenimiento","Control de cambios"])
    d.add_heading("1. Descripción y alcance",1)
    d.add_paragraph("Gestor SG-SST V1.0 es un monolito modular web que administra contexto empresarial, empleados, novedades laborales, documentos, privacidad, normativa y auditorías. La versión documentada corresponde al cierre de la Fase 7 y está preparada para ejecutarse localmente con PostgreSQL 17.")
    d.add_paragraph("Funcionalidades implementadas: autenticación y sesiones, RBAC multiempresa, onboarding, empresa y catálogos, empleados y estados, novedades laborales como insumo para gestión de nómina, documentos y privacidad cifrada, catálogo normativo PHVA, auditorías con snapshot, evaluación, evidencias, revisión append-only, scoring e historial.")
    d.add_paragraph("El siguiente desarrollo previsto corresponde a Fase 8. El catálogo regulatorio oficial completo aún requiere una fuente oficial; el repositorio identifica de forma explícita el fixture técnico no oficial.")
    table(d,["Clasificación de alcance","Contenido"],[("Implementado","Módulos y rutas descritos en este manual, con pruebas unitarias e integración."),("Pendiente de fuente","Carga del catálogo oficial completo de la Resolución 0312 de 2019; el fixture técnico permanece rotulado como no oficial."),("Siguiente fase","Fase 8, cuya definición no modifica el funcionamiento documentado de esta entrega.")])
    d.add_paragraph("La versión corregida de los requerimientos funcionales y no funcionales se conserva en el README.md del repositorio y se relaciona con pruebas en la sección 9 de este manual.")
    d.add_heading("2. Arquitectura",1)
    d.add_paragraph("La solución utiliza un monorepo TypeScript y una arquitectura de monolito modular. La web consume la API REST con prefijo /api/v1. NestJS concentra guards, DTOs y servicios de dominio; Prisma aplica el acceso tipado a PostgreSQL; StorageService encapsula archivos locales.")
    fig(d,DIAGRAMS/"01-arquitectura.png","Figura 1. Arquitectura de despliegue local.")
    d.add_paragraph("Responsabilidades: apps/web presenta rutas y formularios; apps/api autentica, valida, autoriza y ejecuta casos de uso; packages/shared mantiene contratos compartidos; PostgreSQL conserva la información transaccional; Docker Compose proporciona el servicio local.")
    d.add_heading("3. Tecnologías y código fuente",1)
    table(d,["Componente","Versión / uso"],[("Node.js / npm","Node.js >=22 y npm >=10"),("Web","Next.js 16.3.1, React 19.1.1, Tailwind CSS 3.4.17"),("API","NestJS 11.1.6, class-validator y class-transformer"),("Datos","PostgreSQL 17-alpine"),("ORM","Prisma y @prisma/client 6.12.0"),("Seguridad","JWT, bcryptjs, hash SHA-256 para refresh con pepper, AES-256-GCM para salud"),("Pruebas","Jest, Supertest e integración con PostgreSQL")])
    d.add_paragraph("Repositorio: https://github.com/wdandradep-beep/gestor-sgsst")
    table(d,["Carpeta","Responsabilidad"],[("apps/web","App Router, pantallas y componentes Next.js."),("apps/api/src","Módulos NestJS por dominio, guards, DTOs y servicios."),("apps/api/prisma","schema.prisma, migraciones, seed y fixture normativo."),("apps/api/storage","Archivos locales de desarrollo."),("apps/api/test","Pruebas unitarias e integración."),("packages/shared","Tipos y contratos compartidos."),("docs","Arquitectura, autenticación y manuales.")])
    d.add_heading("4. Diagramas del sistema",1)
    for fname,cap,desc in [("02-er.png","Figura 2. Modelo entidad–relación simplificado.","El modelo usa claves UUID, claves foráneas restrictivas, índices y restricciones únicas. Employee se relaciona con Company y catálogos; salud, documentos, novedades e historial mantienen relaciones separadas."),("03-casos-uso.png","Figura 3. Casos de uso y roles.","Los actores se conectan con operaciones según permisos efectivos y alcance de empresa."),("04-clases.png","Figura 4. Clases de dominio representativas.","Las clases muestran operaciones de dominio y relaciones relevantes para empresa, empleados, novedades y auditoría."),("05-secuencia-auth.png","Figura 5. Secuencia de autenticación.","El endpoint de login valida credenciales, estado y sesión antes de devolver JWT y refresh opaco."),("06-secuencia-novedad.png","Figura 6. Secuencia de registro de novedad.","El controlador valida DTO, permiso y company scope; el servicio persiste EmployeeLaborNovelty."),("07-secuencia-auditoria.png","Figura 7. Secuencia de evaluación y revisión.","Las respuestas son versionadas y las revisiones se asocian a una versión concreta."),("08-actividad-onboarding.png","Figura 8. Actividad de onboarding empresarial.","La transacción crea Company, asigna SUPERVISOR y registra AuditLog, con validación previa."),("09-actividad-novedad.png","Figura 9. Actividad de registro de novedad.","El flujo valida campos y fechas antes de persistir la novedad y actualizar el historial.")]:
        d.add_heading(cap.split(". ",1)[1],2); d.add_paragraph(desc); fig(d,DIAGRAMS/fname,cap,width=6.2)
    d.add_heading("5. Base de datos",1)
    d.add_paragraph("El motor es PostgreSQL 17 y el esquema se gestiona mediante Prisma 6.12.0. Las tablas principales se agrupan en identidad y autorización, empresa, empleados, documentos, normativa y auditorías.")
    table(d,["Grupo","Modelos principales","Integridad aplicada"],[("Identidad","User, UserProfile, UserSession, Role, Permission, UserRoleAssignment","emailNormalized único, sesiones revocables y asignaciones históricas."),("Empresa","Company, CompanyWorkCenter, CompanyPosition, CompanyCostCenter","documentNormalized único, rowVersion, relaciones restrictivas."),("Empleados","Employee, EmployeePrivateHealth, EmployeeStatusHistory, EmployeeLaborNovelty","documento único por empresa, historial append-only, salud separada y cifrada."),("Documentos","File, EmployeeDocument, EmployeeDocumentAccessGrant","archivo validado, vigencia, archivo lógico y concesiones."),("Normativa","Norm, NormVersion, PhvaCycle, NormSection, NormItem, ApplicabilityProfile, ApplicabilityRule, ApplicabilityProfileItem","versiones coexistentes, perfiles persistidos y pesos Decimal."),("Auditoría","Audit, AuditItem, AuditItemResponse, AuditItemReview, AuditEvidence, AuditStatusHistory, AuditLog","snapshot, versiones de respuesta, revisiones históricas y trazabilidad.")])
    d.add_paragraph("Migraciones versionadas: apps/api/prisma/migrations. Seed idempotente: apps/api/prisma/seed.ts. Fixture técnico: apps/api/prisma/technical-norm-fixture.ts. Validación: npm run prisma:validate.")
    d.add_heading("6. Instalación y configuración",1)
    d.add_paragraph("Prerrequisitos: Windows, PowerShell, Node.js 22+, npm 10+, Git y Docker Desktop. Puertos locales: web 3000, API 3001 y PostgreSQL 5432.")
    for cmd in ["git clone https://github.com/wdandradep-beep/gestor-sgsst.git","cd gestor-sgsst","npm install","Copy-Item .env.example .env","Copy-Item apps/api/.env.example apps/api/.env","Copy-Item apps/web/.env.example apps/web/.env.local","docker compose up -d postgres","npm run prisma:generate","npm exec -w @gestor-sgsst/api prisma -- migrate deploy","npm run prisma:seed","npm run dev"]: code(d,cmd)
    d.add_paragraph("Use valores de ejemplo locales en .env; no publique secretos, hashes, tokens ni claves. Compruebe la instalación abriendo http://localhost:3000/login y verificando docker compose ps.")
    fig(d,ASSETS/"10-vscode.png","Figura 10. Código abierto en Visual Studio Code.")
    fig(d,ASSETS/"12-docker-contenedores.png","Figura 11. Contenedor del proyecto en ejecución.")
    fig(d,ASSETS/"13-docker-imagenes.png","Figura 12. Imagen PostgreSQL 17-alpine.")
    fig(d,ASSETS/"14-docker-volumenes.png","Figura 13. Volumen persistente de PostgreSQL.")
    d.add_heading("7. API y endpoints",1)
    d.add_paragraph("Todos los endpoints se sirven bajo http://localhost:3001/api/v1. Las solicitudes protegidas requieren sesión válida y la autorización efectiva se comprueba en backend.")
    table(d,["Módulo","Métodos y rutas principales","Rol / permiso"],[("Auth","POST /auth/register, /auth/login, /auth/refresh, /auth/logout; GET /auth/me","Públicos solo registro, login y refresh; me requiere sesión."),("Admin","GET /admin/users; POST/DELETE /admin/users/:userId/assignments; POST suspend/reactivate; DELETE usuario","PLATFORM_ADMIN, PLATFORM_USER_ADMIN."),("Empresa","POST /onboarding/company; GET/PATCH /companies/:companyId; GET applicability; POST logo","COMPANY_MANAGER para onboarding; SUPERVISOR o PLATFORM_ADMIN según permiso."),("Catálogos","GET|POST|PATCH /companies/:companyId/work-centers, positions, cost-centers","SUPERVISOR escritura; AUDITOR lectura si aplica."),("Empleados","GET|POST /employees; GET|PATCH /employees/:employeeId; finalize, status, history","EMPLOYEE_VIEW o EMPLOYEE_MANAGE y company scope."),("Novedades","GET|POST /employees/:employeeId/labor-novelties; PATCH .../:noveltyId","SUPERVISOR con EMPLOYEE_MANAGE."),("Documentos / salud","GET|POST .../documents; download, archive, access-grants; GET|PUT .../private-health","DOCUMENT_MANAGE o SENSITIVE_INFORMATION_VIEW."),("Normativa","GET /norms, /norms/:normId/versions.../catalog; GET /companies/:companyId/normative-catalog","NORMATIVE_CATALOG_VIEW."),("Auditorías","GET|POST /audits; assignments, transitions, evaluation, responses, reviews, evidence","SUPERVISOR o AUDITOR según asignación y permiso.")])
    d.add_paragraph("Ejemplo ficticio de consulta: GET /api/v1/companies/company-demo/normative-catalog. Respuesta esperada: clasificación de la empresa y catálogo PHVA. Errores normalizados: 400 validación, 401 sesión, 403 permiso, 404 recurso fuera del alcance, 409 concurrencia, 422 regla de dominio y 500 error controlado.")
    d.add_heading("7.1 Contratos representativos",2)
    table(d,["Método y ruta","Propósito y autorización","Entrada ficticia","Respuesta esperada"],[("POST /auth/login","Crear sesión; público","{ email, password }","200: accessToken y refreshToken opaco; 401 si credenciales o estado no permiten acceso."),("POST /employees","Crear empleado; EMPLOYEE_MANAGE + alcance","{ companyId, documentNumber, firstNames, lastNames, hireDate, workCenterId, eps, arl, pensionFund }","201: ficha con estado DRAFT; 400/409 para validación o duplicado."),("POST /employees/:id/labor-novelties","Registrar novedad; EMPLOYEE_MANAGE + alcance","{ type: VACATION, startDate, endDate, status, observations }","201: novedad persistida; 422 si fechas o reglas no son válidas."),("PATCH /companies/:id","Actualizar empresa; SUPERVISOR autorizado o PLATFORM_ADMIN","{ expectedVersion: 1, declaredWorkerCount: 30, riskClass: 2 }","200: empresa y nueva rowVersion; 409 RESOURCE_MODIFIED si cambió la versión."),("PATCH /audits/:id/items/:itemId/response","Crear nueva versión de respuesta; AUDITOR asignado","{ answer: COMPLIES, observation, justification }","200: respuesta versionada; 403/404 fuera de alcance."),("POST /audits/:id/items/:itemId/reviews","Revisar respuesta; SUPERVISOR","{ responseId, status: APPROVED, reason? }","201: revisión append-only; 409 si esa versión ya tiene aprobación equivalente.")])
    d.add_paragraph("Todas las rutas devuelven DTOs explícitos y el contrato de error { code, message, details, traceId }. Las respuestas no incluyen credenciales, hashes de contraseña, hashes de refresh ni objetos internos de Prisma.")
    d.add_heading("8. Seguridad",1)
    bullet(d,"El access token JWT contiene identificadores de usuario y sesión; roles y permisos se consultan desde PostgreSQL.")
    bullet(d,"El refresh token es opaco, rotatorio y se almacena como hash con pepper.")
    bullet(d,"Las contraseñas se almacenan con bcrypt y nunca se devuelven en DTOs.")
    bullet(d,"@Public(), AuthGuard, PermissionsGuard y CompanyAccessService centralizan autenticación, RBAC y alcance multiempresa.")
    bullet(d,"Salud privada se mantiene separada y cifrada con AES-256-GCM.")
    bullet(d,"Archivos se validan por extensión, MIME, firma y tamaño; las mutaciones críticas usan rowVersion.")
    bullet(d,"Errores siguen code, message, details y traceId sin exponer datos internos.")
    d.add_heading("9. Pruebas y trazabilidad",1)
    d.add_paragraph("Las pruebas se ejecutan con PostgreSQL local. La validación cerrada de Fase 7 registró 3 pruebas unitarias y 101 de integración, 104 en total.")
    table(d,["Requisito / área","Evidencia"],[("RF-01, RF-02","auth-rbac.e2e.ts: login, sesiones, permisos y scope."),("RF-03 a RF-12","company.e2e.ts y employees.e2e.ts: empresa, empleados, documentos y salud."),("RF-13 a RF-20","labor-novelties.e2e.ts: novedades, fechas, estados, trazabilidad e historial."),("Normativa PHVA","normative.e2e.ts: perfiles, ciclos, pesos Decimal e integridad."),("Auditorías","audits.e2e.ts: snapshot, evaluación, evidencias, revisión, scoring y estados."),("RNF-01 a RNF-04","Guards, permisos, CompanyAccessService y pruebas 401/403/404."),("RNF-05 a RNF-12","Pruebas de validación, control de versión, persistencia, cifrado y errores normalizados.")])
    d.add_paragraph("Comandos de calidad: npm run lint; npm run typecheck; npm run build; npm test; npm run prisma:validate.")
    d.add_heading("10. Despliegue, respaldo y mantenimiento",1)
    d.add_paragraph("El ambiente documentado es local: Docker Desktop ejecuta PostgreSQL y npm run dev inicia web y API. No se documenta un despliegue productivo porque la versión entregada se valida en desarrollo.")
    bullet(d,"Actualización: descargar cambios, ejecutar npm install si cambian dependencias, aplicar migrate deploy, seed cuando corresponda y ejecutar validaciones.")
    bullet(d,"Registros: revisar la terminal de NestJS, la terminal de Next.js y los mensajes normalizados de la API.")
    bullet(d,"Respaldo local: conservar el volumen postgres_data o realizar un dump con pg_dump antes de cambios de infraestructura.")
    bullet(d,"Recuperación: restaurar el dump en PostgreSQL, verificar migraciones y ejecutar prisma validate; no usar docker compose down -v como operación rutinaria.")
    d.add_heading("11. Control de cambios",1)
    table(d,["Versión","Fecha","Descripción"],[("1.0","10/12/2026","Manual técnico con arquitectura, diagramas, API, seguridad, pruebas e instalación local.")])
    d.save(OUT/"Manual_Tecnico_Gestor_SGSST_V1.0.docx")

if __name__=="__main__":
    user_manual(); technical_manual(); print("Manuales completos generados")
