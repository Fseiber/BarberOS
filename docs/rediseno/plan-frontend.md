# Plan de rediseño integral del frontend



## Base auditada



- Proyecto: C:\Users\Seiber\Desktop\BarberOS.

- Rama de trabajo: feature/redesign-barberos-ui, creada desde main limpio, commit 385de7a.

- main y la referencia local origin/main coinciden: 0 commits de diferencia.

  No se hizo fetch ni se comprobó el estado actual del despliegue.

- Next.js 16.5.0, React 19.3.1, TypeScript 5.9, Tailwind CSS 4.

- Entorno disponible: Node 24.21.0 y npm 11.19.0; dependencias ya instaladas.

- Las autorizaciones de este nuevo pedido permiten rama, documentación y commits

  locales por etapa. No autorizan push, merge, despliegue o cambios de backend.



## Referencia pendiente



El adjunto recibido contiene exclusivamente Texto pegado.txt; no incluye la imagen

mencionada como referencia principal. No confundir los wireframes en docs/diseno

con esa imagen. Hasta recibirla quedan pendientes composición, tipografía final,

dirección fotográfica y comparación visual. No se declara implementado el rediseño.



## Inventario y alcance por pantalla



| Rutas | Componentes que se reutilizan | Intervención visual |

| --- | --- | --- |

| / | HomePage, Header, Navbar, Footer, SectionTitle | Hero con imagen licenciada, presentación, proceso de reserva, catálogo y equipo reales |

| /servicios | ServiceCard y estados compartidos | Tarjetas, iconografía, precio y duración, enlaces reales |

| /barberos | BarberCard, equipoPublico | Tarjetas dinámicas para todos los perfiles, servicios y avatar disponibles |

| /reservar | FormularioReserva, Paso, ProgresoReserva, ResumenReserva | Pasos, calendario, selección, datos, resumen y confirmación |

| /reserva/[id] | GestionReserva | Ticket, estado, detalles y cancelación autorizada |

| /panel/login, /registro | FormularioLogin, FormularioRegistro | Formularios y mensajes coherentes |

| /cuenta | CuentaCliente | Presentación de la cuenta CLIENT existente |

| /panel, /panel/agenda | ProveedorSesion, MarcoPanel, Agenda, CalendarioSemana, TurnoPanel | Dashboard y agenda según permisos; /panel conserva su redirección |

| /panel/servicios | ServiciosPanel, FormularioServicio | Catálogo administrativo y acciones existentes |

| /panel/barberos | BarberosPanel y formularios de perfil/cuenta/asignación | Gestión profesional, estados y confirmaciones |

| /panel/horarios | HorariosPanel, intervalos y bloqueos existentes | Editor semanal, excepciones, conflictos y ayudas |



No crear módulos de usuarios, historial CLIENT, reprogramación ni métricas que

no existan. La API de usuarios no equivale a un panel visual de usuarios terminado.



## Auditoría visual del código



globals.css combina tokens dorados originales con public-theme azul y reglas

booking-theme/panel-theme. Hay colores literales en JSX y CSS, botones y campos

con convenciones distintas. Unificar el sistema, sin acumular otra capa de

excepciones ni cambiar handlers o contratos.



La base responsive incluye menú público móvil, grillas adaptables, panel lateral

en escritorio y agenda diaria en móvil. La revisión de navegador y las medidas

360/390 px, tablet y escritorio están pendientes. La inspección de código no

demuestra ausencia de desbordamiento ni accesibilidad completa.



Reutilizar Button/EnlaceBoton, EstadoCarga, EstadoVacio, MensajeError,

EtiquetaEstado, SectionTitle, tarjetas y calendarios. Extraer primitivas visuales

solo cuando eliminen duplicación. Mantener etiquetas y semántica accesibles.



## Tokens y decisiones propuestas



- Fondo: #090B10; superficie: #101827.

- Texto: #F8F8F8; secundario: #A8AFBC.

- Acción principal: #C91D25; hover: #E12A32.

- Dorado de identidad: #C6A46A, limitado a pequeños detalles.

- Añadir borde, foco, selección y estados semánticos contrastados.

- Diferenciar marca, error, éxito y estados de turno mediante texto e iconos.

- Títulos editoriales elegantes; controles, navegación y paneles sans-serif.

- Fuentes locales o de sistema para evitar dependencia de red en build.

- Espaciado consistente, controles táctiles amplios, foco visible y movimiento reducido.

- Imagen del hero: asset local con licencia documentada o creado para el proyecto;

  ambientación sin atribuir una fotografía genérica al negocio o a sus profesionales.



Confirmar proporciones y composición con la referencia antes de implementar.



## Etapas de implementación



0. Auditoría, baseline y este plan. Recibir imagen y completar revisión responsive.

1. Tokens y componentes comunes. Validar regresiones, typecheck, lint y build;

   commit local de sistema de diseño.

2. Inicio, servicios, barberos, header y footer con datos reales; revisar móvil

   y escritorio; verificar y crear commit local.

3. Reservas, gestión, login, registro y cuenta; conservar flujo y validaciones;

   pruebas simuladas de escritura y navegador aislado; verificar y commit local.

4. Paneles ADMIN/BARBER y gestiones ya existentes; conservar permisos, intervalos,

   bloqueos, versiones y reactivaciones; verificar y commit local.

5. Responsive, teclado, contraste, foco, modales, tablas, calendarios, textos largos,

   imágenes, carga, error y vacío. Suite completa e informe final con evidencias,

   limitaciones y lista real de commits. Sin push ni despliegue.



## Invariantes funcionales



Preservar Backend completo, Prisma, migraciones, PostgreSQL, seeds, HTTP, JWT,

cookies HttpOnly, CSRF, roles y permisos. La sesión actual usa cookie; no volver

al almacenamiento legado de JWT en el navegador ni introducir Server Actions.



Conservar useSesionVerificada y la identidad de componentes: revalidar sesión

no debe perder borradores. Mantener normalización Android 1430 -> 14:30, incluso

al guardar sin blur, y sus límites. No volver a filtrar barberos por nombres.



Conservar baja lógica/reactivación, conflictos TURNOS_AFECTADOS, exclusión del

combo, zona Argentina, disponibilidad, idempotencia, snapshots, superposición,

token privado y reglas temporales de estados y cancelación.



## Baseline ejecutado



Comando desde Frontend:



node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/*.test.cjs



Resultado antes del rediseño: 135 aprobadas, 0 fallidas, 0 omitidas.

Incluye horarios Android, sesión/borradores, catálogo, baja lógica de barberos,

servicios, agenda y flujo de reservas con respuestas simuladas.

No se escribieron datos en PostgreSQL ni se crearon reservas reales.



Typecheck, lint, build y validación en navegador del rediseño: pendientes,

porque todavía no se modificó código visual. No equivaler tests simulados

a una prueba real de navegador o a teclado Android físico.



## Aislamiento de pruebas



No usar producción como fixture. Revisar BARBEROS_API_URL antes de levantar Next

y emplear API en memoria para todas las escrituras. La configuración actual exige

un origen HTTPS explícito en build de producción; prever un origen de prueba

aislado y nunca guardar credenciales en documentación, capturas o commits.



Antes de cada etapa ejecutar los checks pertinentes; al final ejecutar toda la

suite frontend, typecheck, lint, build y controles de permisos/flujo en navegador.

El informe final solo se creará cuando existan resultados del rediseño.



## Referencia recibida

Imagen aportada por el usuario: barbería oscura, botones rojos, títulos serif,

superficies azul oscuro, barber pole tricolor y detalles dorados. Se adopta su

lenguaje visual sin replicar métricas, historial o reprogramación ilustrativos.


## Cierre de las etapas 1 a 5
Se implementaron las etapas y se crearon commits locales separados. Las menciones
anteriores a imagen pendiente y verificación pendiente describen el estado de la
auditoría inicial: la referencia fue recibida y la revisión de navegador se ejecutó.
Suite final 138/138; typecheck, lint y build aprobados. Consultar informe-final.md
para alcance de cada comprobación y pendientes de Android/backend real.
