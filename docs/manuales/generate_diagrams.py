from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent / "diagramas"
OUT.mkdir(exist_ok=True)

try:
    FONT = ImageFont.truetype("arial.ttf", 24)
    SMALL = ImageFont.truetype("arial.ttf", 19)
    TINY = ImageFont.truetype("arial.ttf", 16)
    BOLD = ImageFont.truetype("arialbd.ttf", 25)
except OSError:
    FONT = ImageFont.load_default()
    SMALL = FONT
    TINY = FONT
    BOLD = FONT

BLACK = "#111111"
GRAY = "#eeeeee"
MID = "#666666"

def canvas(title, w=1600, h=900):
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    d.text((50, 25), title, font=BOLD, fill=BLACK)
    d.line((50, 70, w-50, 70), fill=BLACK, width=2)
    return im, d

def box(d, xy, text, fill="white", width=2, font=SMALL):
    x1,y1,x2,y2=xy
    d.rectangle(xy, outline=BLACK, fill=fill, width=width)
    lines=text.split("\n")
    y=y1+12
    for line in lines:
        d.text((x1+12,y), line, font=font, fill=BLACK)
        y += 25

def arrow(d, a, b, label=None):
    d.line((a[0],a[1],b[0],b[1]), fill=BLACK, width=2)
    # simple triangular arrow head
    import math
    ang=math.atan2(b[1]-a[1], b[0]-a[0])
    p1=(b[0]-12*math.cos(ang-0.45), b[1]-12*math.sin(ang-0.45))
    p2=(b[0]-12*math.cos(ang+0.45), b[1]-12*math.sin(ang+0.45))
    d.polygon([b,p1,p2], fill=BLACK)
    if label:
        d.text(((a[0]+b[0])//2, (a[1]+b[1])//2-25), label, font=TINY, fill=BLACK)

def architecture():
    im,d=canvas("Arquitectura de Gestor SG-SST V1.0")
    box(d,(100,180,420,360),"Usuario\nNavegador web",GRAY)
    box(d,(600,130,1000,410),"apps/web\nNext.js 16\nReact 19\nTailwind CSS",GRAY)
    box(d,(1150,130,1510,410),"apps/api\nNestJS 11\nMódulos de dominio\nGuards y DTOs",GRAY)
    box(d,(1150,570,1510,760),"Prisma Client 6.12\nMigraciones y seed",GRAY)
    box(d,(600,570,1000,760),"PostgreSQL 17\nDocker Compose\nVolumen persistente",GRAY)
    box(d,(100,570,420,760),"StorageService\nArchivos locales\nde desarrollo",GRAY)
    arrow(d,(420,270),(600,270),"HTTP")
    arrow(d,(1000,270),(1150,270),"REST /api/v1")
    arrow(d,(1330,410),(1330,570),"ORM")
    arrow(d,(1150,665),(1000,665),"SQL")
    arrow(d,(1150,330),(420,650),"archivos")
    im.save(OUT/"01-arquitectura.png")

def er():
    im,d=canvas("Modelo entidad–relación simplificado")
    box(d,(70,130,370,300),"User\nPK id\nemailNormalized\nstatus")
    box(d,(470,130,820,350),"Company\nPK id\nlegalName\ndocumentNormalized\nriskClass\nworkerCount")
    box(d,(930,130,1280,380),"Employee\nPK id\nFK companyId\ndocumentNormalized\nregistrationStatus\nemploymentStatus")
    box(d,(1370,130,1550,380),"EmployeePrivateHealth\nPK id\nUK employeeId\n(cifrado)")
    box(d,(470,500,820,710),"EmployeeLaborNovelty\nPK id\nFK companyId\nFK employeeId\ntype, dates, status")
    box(d,(930,500,1280,730),"EmployeeDocument\nPK id\nFK employeeId\nFK fileId\nvalidity")
    box(d,(70,500,370,730),"Audit\nPK id\nFK companyId\nFK normVersionId\nstatus\nsnapshots")
    box(d,(1370,500,1550,730),"AuditItemResponse\nPK id\nFK auditItemId\nversion\nanswer\nscore")
    arrow(d,(370,215),(470,215),"creates / scopes")
    arrow(d,(820,215),(930,215),"has")
    arrow(d,(1280,215),(1370,215),"1 : 0..1")
    arrow(d,(650,350),(650,500),"has")
    arrow(d,(1100,380),(1100,500),"has")
    arrow(d,(370,615),(470,615),"company scope")
    arrow(d,(1280,615),(1370,615),"versions")
    d.text((70,800),"Las relaciones completas están definidas en apps/api/prisma/schema.prisma; este esquema resume los módulos documentados.",font=TINY,fill=MID)
    im.save(OUT/"02-er.png")

def usecases():
    im,d=canvas("Casos de uso principales")
    box(d,(90,160,280,240),"Supervisor",GRAY)
    box(d,(90,340,280,420),"Auditor",GRAY)
    box(d,(90,540,280,620),"Administrador",GRAY)
    uses=[("Gestionar empresa",500,145),("Gestionar empleados",500,250),("Registrar novedades",500,355),("Consultar normativa PHVA",500,460),("Evaluar auditoría",950,145),("Revisar y aprobar",950,250),("Administrar usuarios",950,355),("Consultar trazabilidad",950,460)]
    for text,x,y in uses: box(d,(x,y,x+360,y+70),text)
    for y in (180,285,390,495): arrow(d,(280,y),(500,y))
    arrow(d,(280,380),(500,285)); arrow(d,(280,380),(950,180)); arrow(d,(280,580),(950,390)); arrow(d,(280,580),(950,495)); arrow(d,(280,380),(950,285))
    im.save(OUT/"03-casos-uso.png")

def classes():
    im,d=canvas("Clases de dominio representativas")
    box(d,(80,130,390,400),"Company\n+ id: UUID\n+ legalName: string\n+ riskClass: int\n+ declaredWorkerCount: int\n+ getApplicability()",GRAY)
    box(d,(520,130,830,480),"Employee\n+ id: UUID\n+ registrationStatus\n+ employmentStatus\n+ salaryIbc: Decimal\n+ finalize()\n+ changeStatus()",GRAY)
    box(d,(960,130,1280,440),"EmployeeLaborNovelty\n+ type\n+ status\n+ startDate\n+ endDate\n+ register()",GRAY)
    box(d,(80,560,390,840),"Audit\n+ status\n+ snapshots\n+ transition()\n+ reopen()",GRAY)
    box(d,(520,560,830,840),"AuditItemResponse\n+ version\n+ answer\n+ score\n+ createVersion()",GRAY)
    box(d,(960,560,1280,840),"AuditItemReview\n+ status\n+ reason\n+ approve()\n+ return()",GRAY)
    arrow(d,(390,260),(520,260),"1 : N")
    arrow(d,(830,300),(960,300),"1 : N")
    arrow(d,(390,700),(520,700),"1 : N")
    arrow(d,(830,700),(960,700),"version review")
    im.save(OUT/"04-clases.png")

def sequence(title, filename, actors, messages):
    im,d=canvas(title, w=1800, h=1050)
    xs=[120+360*i for i in range(len(actors))]
    for x,a in zip(xs,actors):
        box(d,(x-100,110,x+100,175),a,GRAY,font=TINY)
        d.line((x,175,x,980),fill=MID,width=1)
    y=230
    for src,dst,msg in messages:
        i=actors.index(src); j=actors.index(dst)
        arrow(d,(xs[i],y),(xs[j],y),msg)
        y+=65
    im.save(OUT/filename)

def activity(title, filename, steps):
    im,d=canvas(title, w=1300, h=1050)
    x=650; y=120
    for idx,step in enumerate(steps):
        if step.startswith("DECISIÓN"):
            d.polygon([(x,y),(x+130,y+55),(x,y+110),(x-130,y+55)], outline=BLACK, fill=GRAY)
            d.text((x-105,y+42),step.replace("DECISIÓN ",""),font=TINY,fill=BLACK)
            y+=160
        else:
            box(d,(x-230,y,x+230,y+70),step,GRAY if idx in (0,len(steps)-1) else "white",font=TINY)
            y+=115
        if idx < len(steps)-1:
            d.line((x,y-45,x,y),fill=BLACK,width=2)
    im.save(OUT/filename)

architecture(); er(); usecases(); classes()
sequence("Secuencia: autenticación y sesión", "05-secuencia-auth.png", ["Usuario", "Web", "AuthController", "AuthService", "Prisma/PostgreSQL"], [("Usuario","Web","POST /login"),("Web","AuthController","credenciales"),("AuthController","AuthService","validar y crear sesión"),("AuthService","Prisma/PostgreSQL","User + UserSession"),("Prisma/PostgreSQL","AuthService","usuario ACTIVE"),("AuthService","Web","JWT + refresh opaco"),("Web","Usuario","navegación privada")])
sequence("Secuencia: registrar novedad laboral", "06-secuencia-novedad.png", ["Supervisor", "Web", "EmployeesController", "EmployeesService", "Prisma/PostgreSQL"], [("Supervisor","Web","Nueva novedad"),("Web","EmployeesController","POST /employees/:id/labor-novelties"),("EmployeesController","EmployeesService","DTO + scope"),("EmployeesService","Prisma/PostgreSQL","crear EmployeeLaborNovelty"),("Prisma/PostgreSQL","EmployeesService","registro persistido"),("EmployeesService","Web","201 + detalle"),("Web","Supervisor","historial actualizado")])
sequence("Secuencia: evaluación y revisión", "07-secuencia-auditoria.png", ["Auditor", "Web", "AuditsController", "AuditsService", "Prisma/PostgreSQL", "Supervisor"], [("Auditor","Web","responder ítem"),("Web","AuditsController","PATCH /audits/:id/items/:itemId/response"),("AuditsController","AuditsService","validar asignación y versión"),("AuditsService","Prisma/PostgreSQL","append AuditItemResponse"),("Auditor","Web","solicitar revisión"),("Web","AuditsController","POST /audits/:id/items/:itemId/reviews"),("AuditsService","Prisma/PostgreSQL","append AuditItemReview"),("Prisma/PostgreSQL","Supervisor","revisión pendiente o aprobada")])
activity("Actividad: onboarding empresarial", "08-actividad-onboarding.png", ["Inicio", "Completar formulario empresarial", "DECISIÓN ¿datos válidos y NIT libre?", "Crear Company y asignar SUPERVISOR", "Registrar AuditLog", "Confirmar empresa", "Fin"])
activity("Actividad: registrar novedad", "09-actividad-novedad.png", ["Inicio", "Abrir ficha del trabajador", "Seleccionar tipo, fechas y estado", "DECISIÓN ¿campos y fechas válidos?", "Guardar EmployeeLaborNovelty", "Mostrar historial", "Fin"])
print("Diagramas generados en", OUT)
