from pathlib import Path
from datetime import date

from PIL import Image
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
OUT = ROOT


def set_cell_shading(cell, fill="E7E7E7"):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_text(cell, text, bold=False):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run(text)
    run.bold = bold
    run.font.name = "Times New Roman"
    run.font.size = Pt(9)
    run.font.color.rgb = RGBColor(0, 0, 0)


def add_page_number(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run()
    fld_char1 = OxmlElement("w:fldChar")
    fld_char1.set(qn("w:fldCharType"), "begin")
    instr_text = OxmlElement("w:instrText")
    instr_text.set(qn("xml:space"), "preserve")
    instr_text.text = " PAGE "
    fld_char2 = OxmlElement("w:fldChar")
    fld_char2.set(qn("w:fldCharType"), "end")
    run._r.append(fld_char1)
    run._r.append(instr_text)
    run._r.append(fld_char2)


def configure_document(doc):
    sec = doc.sections[0]
    sec.top_margin = Inches(1)
    sec.bottom_margin = Inches(1)
    sec.left_margin = Inches(1)
    sec.right_margin = Inches(1)
    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)
    normal.font.color.rgb = RGBColor(0, 0, 0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.1
    for style_name, size in (("Title", 18), ("Heading 1", 15), ("Heading 2", 13), ("Heading 3", 12)):
        style = styles[style_name]
        style.font.name = "Times New Roman"
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(10)
        style.paragraph_format.space_after = Pt(6)
    for section in doc.sections:
        add_page_number(section.footer.paragraphs[0])


def add_cover(doc, subtitle):
    for _ in range(4):
        doc.add_paragraph()
    p = doc.add_paragraph(style="Title")
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run("GESTOR SG-SST V1.0")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(subtitle)
    r.bold = True
    r.font.name = "Times New Roman"
    r.font.size = Pt(14)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run("Proyecto integrador")
    for _ in range(3):
        doc.add_paragraph()
    info = doc.add_table(rows=4, cols=2)
    info.alignment = WD_TABLE_ALIGNMENT.CENTER
    info.autofit = True
    rows = [
        ("Docente", "Julieth Carolina Rios Bocanegra"),
        ("Integrantes", "William David Andrade Pereira"),
        ("", "Jhonathan Alfonso Florian Arevalo"),
        ("Fecha", "10 de diciembre de 2026"),
    ]
    for row, values in zip(info.rows, rows):
        for cell, value in zip(row.cells, values):
            set_cell_text(cell, value)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
    doc.add_page_break()


def add_contents(doc, entries):
    doc.add_heading("Contenido", level=1)
    for entry in entries:
        p = doc.add_paragraph(style="List Number")
        p.add_run(entry)


def add_figure(doc, filename, caption, width=6.2, crop=None):
    path = ASSETS / filename
    if crop:
        source = Image.open(path)
        cropped = source.crop(crop)
        cropped_path = ASSETS / f"_crop_{filename}"
        cropped.save(cropped_path)
        path = cropped_path
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(path), width=Inches(width))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)
    cr = cap.add_run(caption)
    cr.italic = True
    cr.font.name = "Times New Roman"
    cr.font.size = Pt(10)


def add_bullet(doc, text):
    p = doc.add_paragraph(style="List Bullet")
    p.add_run(text)


def add_step(doc, text):
    p = doc.add_paragraph(style="List Number")
    p.add_run(text)


def add_table(doc, headers, rows, widths=None):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    for idx, header in enumerate(headers):
        set_cell_text(table.rows[0].cells[idx], header, bold=True)
        set_cell_shading(table.rows[0].cells[idx])
    for values in rows:
        cells = table.add_row().cells
        for idx, value in enumerate(values):
            set_cell_text(cells[idx], str(value))
            cells[idx].vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
    if widths:
        for row in table.rows:
            for idx, width in enumerate(widths):
                row.cells[idx].width = Inches(width)
    doc.add_paragraph()
    return table


def build_user_manual():
    doc = Document()
    configure_document(doc)
    add_cover(doc, "MANUAL DE USUARIO")
    add_contents(doc, [
        "Presentación y alcance",
        "Acceso y navegación",
        "Información de la empresa",
        "Gestión de empleados",
        "Novedades laborales",
        "Soportes documentales",
        "Información privada de salud",
        "Catálogo normativo PHVA",
        "Auditorías",
        "Mensajes frecuentes y recomendaciones",
        "Control de cambios",
    ])

    doc.add_heading("1. Presentación y alcance", level=1)
    doc.add_paragraph(
        "En este manual explicamos el uso de Gestor SG-SST V1.0 para consultar y administrar la información de una empresa y de sus trabajadores. "
        "El recorrido principal se concentra en el registro ordenado de novedades laborales, sus fechas, estados, observaciones y datos complementarios, "
        "como apoyo a la gestión laboral y a los procesos de nómina. Las acciones visibles dependen del rol y de los permisos asignados."
    )
    doc.add_heading("2. Acceso y navegación", level=1)
    doc.add_paragraph("Para ingresar, abra la dirección local de la aplicación y complete los campos de acceso.")
    add_step(doc, "En el campo Correo electrónico, escriba el correo de la cuenta autorizada.")
    add_step(doc, "En el campo Contraseña, escriba la contraseña correspondiente.")
    add_step(doc, "Seleccione Iniciar sesión.")
    doc.add_paragraph("Resultado esperado: el sistema valida la sesión y muestra la pantalla privada de gestión empresarial.")
    doc.add_paragraph("La barra de navegación permite acceder a Empresa, Empleados, Normativa y Auditorías. Seleccione Cerrar sesión al terminar.")
    add_figure(doc, "01-acceso.png", "Figura 1. Pantalla de acceso local.")
    doc.add_heading("3. Información de la empresa", level=1)
    add_step(doc, "Seleccione Empresa en la barra de navegación.")
    add_step(doc, "Revise la razón social, el nombre comercial y el estado de la empresa.")
    add_step(doc, "Consulte Responsables, Clasificación, Ubicación y contacto e Identificación.")
    add_step(doc, "Verifique trabajadores declarados, clase de riesgo, código CIIU, actividad económica y perfil normativo.")
    add_step(doc, "Seleccione Editar información cuando tenga autorización para actualizar los datos.")
    add_figure(doc, "02-empresa.png", "Figura 2. Información empresarial y clasificación.", width=6.1)

    doc.add_heading("4. Gestión de empleados", level=1)
    doc.add_paragraph("Desde Empleados podemos localizar un trabajador, revisar su ficha y consultar la información disponible según los permisos de la cuenta.")
    add_step(doc, "Seleccione Empleados.")
    add_step(doc, "Use Buscar para localizar por nombre o documento.")
    add_step(doc, "Aplique filtros de Estado laboral, Registro, Cargo, Centro de trabajo o Soportes cuando sea necesario.")
    add_step(doc, "Seleccione Aplicar filtros y luego Ver ficha en el registro correspondiente.")
    add_figure(doc, "03-empleados.png", "Figura 3. Listado de empleados y filtros.", width=6.1)
    doc.add_heading("4.1 Editar la información del trabajador", level=2)
    add_step(doc, "En la ficha, seleccione Editar datos.")
    add_step(doc, "Revise Identificación, Información laboral, Seguridad social y Contacto.")
    add_step(doc, "Actualice los campos necesarios y respete los campos marcados con asterisco.")
    add_step(doc, "Verifique documento, cargo, centro de trabajo, centro de costo, afiliaciones y contacto.")
    add_step(doc, "Seleccione Guardar cambios.")
    doc.add_paragraph("Resultado esperado: la información actualizada queda registrada y el sistema retorna a la ficha del trabajador con control de versión.")
    add_figure(doc, "04-editar-empleado.png", "Figura 4. Formulario Editar empleado.", width=6.1)
    doc.add_heading("4.2 Finalizar y consultar el estado laboral", level=2)
    add_step(doc, "Abra una ficha en estado Borrador y compruebe que la información obligatoria esté completa.")
    add_step(doc, "Seleccione Finalizar registro y confirme la operación.")
    doc.add_paragraph("La ficha muestra Finalizado y Registro finalizado. La información continúa disponible para consulta y las acciones de edición se ajustan al estado del registro.")
    add_step(doc, "Para cambiar el estado laboral, seleccione Marcar inactivo cuando corresponda y confirme la operación.")
    add_step(doc, "Consulte Historial para revisar los cambios administrativos y laborales registrados.")

    doc.add_heading("5. Novedades laborales", level=1)
    doc.add_paragraph("La pestaña Novedades laborales permite registrar y consultar incapacidades, accidentes, vacaciones, licencias y ausencias, conservando fechas, estados, observaciones y datos complementarios.")
    add_step(doc, "En la ficha del trabajador, seleccione Novedades laborales.")
    add_step(doc, "En Tipo, seleccione Incapacidad, Accidente, Vacaciones, Licencia o Ausencia.")
    add_step(doc, "En Estado, seleccione Registrada, En curso, Finalizada o Cancelada.")
    add_step(doc, "Diligencie Fecha inicial y complete Fecha final cuando corresponda.")
    add_step(doc, "Complete Origen de incapacidad, Entidad emisora, Días autorizados, Detalles del accidente y Observaciones según el caso.")
    add_step(doc, "Seleccione Registrar novedad.")
    doc.add_paragraph("Resultado esperado: el registro aparece en Historial de novedades con tipo, estado, período, observaciones y responsable.")
    doc.add_paragraph("Verifique la ficha del trabajador antes de guardar y mantenga coherencia entre fechas, estado y tipo de novedad.")
    add_figure(doc, "05-novedades.png", "Figura 5. Registro e historial de novedades laborales.", width=6.1)

    doc.add_heading("6. Soportes documentales", level=1)
    add_step(doc, "En la ficha del trabajador, seleccione Soportes.")
    add_step(doc, "Seleccione una categoría: Identificación, Contrato, Afiliación seguridad social, Examen ocupacional, Capacitación, Certificado, EPP u Otro.")
    add_step(doc, "Seleccione Archivo y elija un documento PDF, JPG, JPEG, PNG o WEBP de máximo 10 MB.")
    add_step(doc, "Complete Fecha del documento, Vencimiento y Descripción cuando corresponda.")
    add_step(doc, "Seleccione Cargar soporte.")
    doc.add_paragraph("Resultado esperado: el soporte aparece en Soportes activos con sus fechas y estado de vigencia. Según los permisos, se puede consultar mediante Descargar o retirar de la lista activa mediante Archivar.")
    add_figure(doc, "06-soportes.png", "Figura 6. Formulario de carga y soportes activos.", width=6.1)

    doc.add_heading("7. Información privada de salud", level=1)
    add_step(doc, "Abra la ficha del trabajador y seleccione Salud privada.")
    add_step(doc, "Compruebe el indicador Acceso restringido.")
    add_step(doc, "Consulte los campos disponibles únicamente con el permiso específico asignado.")
    doc.add_paragraph("La sección presenta el contenido protegido y conserva el modo de solo lectura cuando el registro está finalizado. No copie ni comparta esta información fuera de los canales autorizados.")
    add_figure(doc, "07-salud-privada.png", "Figura 7. Información privada de salud con acceso restringido.", width=6.1)

    doc.add_heading("8. Catálogo normativo PHVA", level=1)
    doc.add_paragraph("La vista Normativa presenta el catálogo aplicable a la clasificación actual de la empresa y organiza la consulta por los ciclos Planear, Hacer, Verificar y Actuar.")
    add_step(doc, "Seleccione Normativa.")
    add_step(doc, "Revise el perfil aplicable, los trabajadores, el riesgo y la cantidad de ítems.")
    add_step(doc, "Use el selector Ciclo PHVA para mostrar Todos, Planear, Hacer, Verificar o Actuar.")
    add_step(doc, "Use Buscar por numeral o descripción para localizar un registro.")
    add_step(doc, "Seleccione una sección para expandirla y consultar Numeral, Descripción, Valor y Criterio / modo de verificación.")
    doc.add_paragraph("La cantidad de ítems, los ciclos y los pesos se presentan según la información obtenida por la aplicación.")
    add_figure(doc, "08-normativa.png", "Figura 8. Catálogo PHVA, clasificación y filtros.", width=6.1, crop=(0, 620, 1265, 1411))

    doc.add_heading("9. Auditorías", level=1)
    add_step(doc, "Seleccione Auditorías.")
    add_step(doc, "Use Buscar para localizar una auditoría por código o nombre.")
    add_step(doc, "En Estado, seleccione el estado que desea consultar.")
    add_step(doc, "Seleccione Aplicar filtros.")
    add_step(doc, "Abra la tarjeta requerida para consultar su detalle.")
    doc.add_paragraph("Cada tarjeta muestra el código, nombre, perfil snapshot, fecha, auditor responsable, porcentaje evaluado y estado actual.")
    add_figure(doc, "09-auditorias.png", "Figura 9. Listado de auditorías y filtro por estado.", width=6.1)

    doc.add_heading("10. Mensajes frecuentes y recomendaciones", level=1)
    add_table(doc, ["Situación", "Acción recomendada"], [
        ("No se muestra la información esperada", "Compruebe el rol, los permisos y la empresa seleccionada."),
        ("Un campo obligatorio impide guardar", "Revise los campos marcados con asterisco y corrija el formato indicado."),
        ("No encuentra un empleado", "Amplíe la búsqueda, revise los filtros y seleccione Aplicar filtros."),
        ("El archivo no se carga", "Verifique la extensión permitida y el límite de 10 MB."),
        ("La ficha está finalizada", "Consulte la información y el historial; las acciones disponibles dependen del estado y los permisos."),
    ], widths=[2.2, 4.0])
    doc.add_paragraph("Recomendaciones de uso:")
    add_bullet(doc, "Cierre la sesión al terminar.")
    add_bullet(doc, "Verifique el trabajador y la empresa antes de guardar cambios.")
    add_bullet(doc, "Mantenga fechas, estados y observaciones consistentes.")
    add_bullet(doc, "Proteja la información privada y compártala solo con usuarios autorizados.")
    add_bullet(doc, "Use nombres de archivo descriptivos para los soportes documentales.")

    doc.add_heading("11. Control de cambios", level=1)
    add_table(doc, ["Versión", "Fecha", "Descripción"], [
        ("1.0", "10/12/2026", "Primera versión del Manual de Usuario con evidencia visual del entorno local."),
    ], widths=[1.0, 1.4, 3.8])
    doc.save(OUT / "Manual_Usuario_Gestor_SGSST_V1.0.docx")


def build_install_manual():
    doc = Document()
    configure_document(doc)
    add_cover(doc, "MANUAL DE INSTALACIÓN")
    add_contents(doc, [
        "Propósito y alcance",
        "Arquitectura del proyecto",
        "Requisitos previos",
        "Obtener el código fuente",
        "Configurar variables de entorno",
        "Instalar dependencias",
        "Levantar PostgreSQL con Docker",
        "Preparar Prisma y la base de datos",
        "Ejecutar el seed",
        "Iniciar la aplicación",
        "Verificar la instalación",
        "Comandos de validación y solución de problemas",
        "Control de cambios",
    ])
    doc.add_heading("1. Propósito y alcance", level=1)
    doc.add_paragraph("Este manual describe la instalación local de Gestor SG-SST V1.0 en Windows utilizando PowerShell. Los pasos se basan en la configuración real del repositorio y permiten preparar el entorno web, la API, PostgreSQL y Prisma.")
    doc.add_heading("2. Arquitectura del proyecto", level=1)
    doc.add_paragraph("El proyecto utiliza un monorepo TypeScript con una aplicación web en Next.js, una API en NestJS, el paquete compartido y PostgreSQL administrado mediante Docker Compose.")
    add_table(doc, ["Ruta", "Responsabilidad"], [
        ("apps/web", "Interfaz web Next.js, React y Tailwind CSS."),
        ("apps/api", "API NestJS, Prisma, autenticación, autorización y servicios de dominio."),
        ("packages/shared", "Tipos y elementos compartidos del monorepo."),
        ("apps/api/prisma", "Schema, migraciones y seed idempotente."),
        ("docker-compose.yml", "Servicio PostgreSQL 17 para desarrollo local."),
    ], widths=[2.0, 4.2])
    doc.add_heading("3. Requisitos previos", level=1)
    add_bullet(doc, "Windows 10 u 11 con PowerShell disponible.")
    add_bullet(doc, "Node.js 22 o superior y npm 10 o superior, de acuerdo con package.json.")
    add_bullet(doc, "Docker Desktop instalado y ejecutándose.")
    add_bullet(doc, "Git para obtener el repositorio.")
    add_bullet(doc, "Al menos 4 GB de memoria disponible para el entorno local.")
    doc.add_paragraph("Las versiones de Prisma utilizadas por el backend son 6.12.0 y deben mantenerse en esa versión.")
    add_figure(doc, "10-vscode.png", "Figura 1. Proyecto abierto en Visual Studio Code.", width=6.2)

    doc.add_heading("4. Obtener el código fuente", level=1)
    doc.add_paragraph("Abra PowerShell y ubíquese en la carpeta donde desea guardar el proyecto. Luego clone el repositorio y entre en la carpeta creada:")
    for cmd in [
        "git clone https://github.com/wdandradep-beep/gestor-sgsst.git",
        "cd gestor-sgsst",
    ]:
        p = doc.add_paragraph()
        r = p.add_run(cmd)
        r.font.name = "Consolas"
        r.font.size = Pt(10)
    doc.add_paragraph("Si el código ya está en el equipo, simplemente abra PowerShell en la raíz del proyecto.")

    doc.add_heading("5. Configurar variables de entorno", level=1)
    doc.add_paragraph("Copie los archivos de ejemplo y complete únicamente los valores locales requeridos. No publique los archivos .env ni incluya en ellos contraseñas reales, tokens o claves privadas.")
    for cmd in [
        "Copy-Item .env.example .env",
        "Copy-Item apps/api/.env.example apps/api/.env",
        "Copy-Item apps/web/.env.example apps/web/.env",
    ]:
        p = doc.add_paragraph()
        r = p.add_run(cmd)
        r.font.name = "Consolas"
        r.font.size = Pt(10)
    doc.add_paragraph("La configuración real contempla PostgreSQL en localhost:5432, la API en el puerto 3001 y la web en el puerto 3000. El archivo apps/api/.env.example incluye los nombres de las variables necesarias para JWT, almacenamiento local, hashing y cifrado de salud; sus valores deben gestionarse de forma privada.")

    doc.add_heading("6. Instalar dependencias", level=1)
    doc.add_paragraph("Desde la raíz del monorepo ejecute:")
    p = doc.add_paragraph()
    r = p.add_run("npm install")
    r.font.name = "Consolas"
    r.font.size = Pt(10)
    doc.add_paragraph("La instalación usa los workspaces de npm para apps/web, apps/api y packages/shared.")

    doc.add_heading("7. Levantar PostgreSQL con Docker", level=1)
    doc.add_paragraph("Con Docker Desktop abierto, ejecute en PowerShell:")
    for cmd in [
        "docker compose up -d postgres",
        "docker compose ps",
    ]:
        p = doc.add_paragraph()
        r = p.add_run(cmd)
        r.font.name = "Consolas"
        r.font.size = Pt(10)
    doc.add_paragraph("El servicio esperado se llama gestor-sgsst-postgres y debe aparecer en estado activo. El healthcheck utiliza pg_isready para comprobar que PostgreSQL está disponible.")
    add_figure(doc, "12-docker-contenedores.png", "Figura 2. Docker Desktop con el contenedor del proyecto en ejecución.", width=6.2)
    doc.add_paragraph("En la vista Containers debe observarse el servicio del proyecto en estado activo y el indicador Engine running en la parte inferior.")
    add_figure(doc, "13-docker-imagenes.png", "Figura 3. Imagen PostgreSQL utilizada por Docker Compose.", width=6.2)
    doc.add_paragraph("En Images se verifica la imagen postgres con la etiqueta 17-alpine, que corresponde a la configuración del archivo docker-compose.yml.")
    add_figure(doc, "14-docker-volumenes.png", "Figura 4. Volumen persistente de PostgreSQL.", width=6.2)
    doc.add_paragraph("En Volumes se verifica el volumen gestor-sgsst_postgres_data, encargado de conservar los datos de PostgreSQL entre reinicios del contenedor.")
    doc.add_paragraph("Para detener únicamente el servicio sin eliminar los datos locales:")
    p = doc.add_paragraph()
    r = p.add_run("docker compose stop postgres")
    r.font.name = "Consolas"
    r.font.size = Pt(10)

    doc.add_heading("8. Preparar Prisma y la base de datos", level=1)
    doc.add_paragraph("Desde la raíz del proyecto ejecute las siguientes instrucciones:")
    for cmd in [
        "npm run prisma:generate",
        "npm run prisma:validate",
        "npx prisma migrate deploy --schema apps/api/prisma/schema.prisma",
    ]:
        p = doc.add_paragraph()
        r = p.add_run(cmd)
        r.font.name = "Consolas"
        r.font.size = Pt(10)
    doc.add_paragraph("Si el proyecto ya contiene todas las migraciones aplicadas, Prisma informará que la base de datos está actualizada. No edite schema.prisma directamente en un entorno de entrega sin revisar antes la migración correspondiente.")

    doc.add_heading("9. Ejecutar el seed", level=1)
    doc.add_paragraph("Para cargar datos locales de demostración de forma repetible, ejecute:")
    p = doc.add_paragraph()
    r = p.add_run("npm run prisma:seed")
    r.font.name = "Consolas"
    r.font.size = Pt(10)
    doc.add_paragraph("El seed prepara roles, permisos, cuentas demo, empresa, trabajadores, soportes, catálogo técnico, auditorías demostrativas y novedades laborales. Las cuentas y sus contraseñas deben consultarse únicamente en el entorno local y no deben copiarse a documentación pública.")

    doc.add_heading("10. Iniciar la aplicación", level=1)
    doc.add_paragraph("En la raíz del monorepo ejecute:")
    p = doc.add_paragraph()
    r = p.add_run("npm run dev")
    r.font.name = "Consolas"
    r.font.size = Pt(10)
    doc.add_paragraph("El script inicia simultáneamente la web en http://localhost:3000 y la API en el puerto 3001. Para ejecutar cada servicio por separado puede usar npm run dev:web o npm run dev:api.")

    doc.add_heading("11. Verificar la instalación", level=1)
    add_step(doc, "Abra http://localhost:3000/login en el navegador.")
    add_step(doc, "Inicie sesión con una cuenta demo local definida por el seed, sin registrar la contraseña en archivos del proyecto.")
    add_step(doc, "Compruebe que se muestre la pantalla Empresa y que la navegación incluya los módulos autorizados.")
    add_step(doc, "Abra Empleados y confirme que el listado se cargue correctamente.")
    add_step(doc, "Consulte Normativa y Auditorías para verificar la comunicación con la API y PostgreSQL.")
    doc.add_paragraph("Si la pantalla de login no carga, confirme que el proceso web esté usando el puerto 3000. Si la API no responde, revise que PostgreSQL esté saludable y que DATABASE_URL coincida con la configuración local.")

    doc.add_heading("12. Comandos de validación y solución de problemas", level=1)
    add_table(doc, ["Comando", "Finalidad"], [
        ("npm run lint", "Revisar reglas de estilo en los workspaces."),
        ("npm run typecheck", "Comprobar tipos TypeScript."),
        ("npm run build", "Construir shared, web y api."),
        ("npm test", "Ejecutar pruebas unitarias e integración."),
        ("npm run prisma:validate", "Validar el schema de Prisma."),
    ], widths=[2.0, 4.2])
    doc.add_paragraph("Problemas frecuentes:")
    add_bullet(doc, "Puerto ocupado: cierre la instancia anterior o cambie el puerto únicamente mediante la configuración documentada.")
    add_bullet(doc, "Base de datos no disponible: revise Docker Desktop y ejecute docker compose ps.")
    add_bullet(doc, "Error de conexión: compruebe DATABASE_URL y que PostgreSQL use el puerto 5432.")
    add_bullet(doc, "Migraciones pendientes: ejecute npm run prisma:validate y revise las migraciones existentes antes de continuar.")

    doc.add_heading("13. Control de cambios", level=1)
    add_table(doc, ["Versión", "Fecha", "Descripción"], [
        ("1.0", "10/12/2026", "Primera versión del Manual de Instalación para Windows y PowerShell."),
    ], widths=[1.0, 1.4, 3.8])
    doc.save(OUT / "Manual_Instalacion_Gestor_SGSST_V1.0_Docker.docx")


if __name__ == "__main__":
    build_user_manual()
    build_install_manual()
    print("Manuales generados")
