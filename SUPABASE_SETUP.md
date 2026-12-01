# Configuración de Supabase para MUSIK

## 1. Crear el proyecto

1. Entrar en https://supabase.com/dashboard y elegir **New project**.
2. Crear una organización si todavía no existe.
3. Nombre sugerido: `musik-club`.
4. Elegir una contraseña de base de datos fuerte y guardarla en un gestor de contraseñas.
5. Elegir la región más próxima disponible y esperar a que termine la creación.

## 2. Crear las tablas y la seguridad

1. Abrir **SQL Editor**.
2. Elegir **New query**.
3. Copiar todo el archivo `supabase/schema.sql`.
4. Ejecutar con **Run**.
5. Crear otra consulta, copiar `supabase/paid_access_model.sql` y ejecutarla.
6. Ejecutar, en este orden, `supabase/access_controls.sql`, `supabase/course_content_workflow.sql` y `supabase/label_track_workflow.sql`.

El esquema incluye perfiles, membresías, cursos, inscripciones, actividades, reservas, contenidos y referencias de pagos. Todas las tablas expuestas tienen Row Level Security.

La segunda migración aplica la regla comercial: registrarse no habilita el panel; un curso pagado deja su contenido disponible permanentemente e incluye Club hasta que finaliza; la membresía mensual mantiene el Club activo mientras esté vigente. Al vencer el Club se bloquea su contenido adicional, sin eliminar cursos comprados.

## 3. Obtener los datos públicos de conexión

En **Project Settings > API** copiar:

- Project URL.
- Publishable key o anon key.

Pegarlos en `auth-config.js`. Es normal que estos dos valores estén en el frontend; la seguridad real está en las políticas RLS.

Nunca colocar en el navegador la `service_role`, la contraseña de Postgres ni secretos de pagos.

## 4. Configurar email, contraseña y recuperación

1. En Supabase abrir **Authentication > Providers > Email** y mantener habilitado Email/Password.
2. En **Authentication > URL Configuration** usar como Site URL:
   - `https://infovoidsystem-coder.github.io/musik-sitio-app/`
3. Agregar como Redirect URLs:
   - `https://infovoidsystem-coder.github.io/musik-sitio-app/admin.html?reset=1`
   - `https://infovoidsystem-coder.github.io/musik-sitio-app/club.html`
   - `http://localhost:4173/admin.html?reset=1`
   - `http://localhost:4173/club.html`
4. Cuando el proyecto se migre al dominio o a la cuenta del cliente, reemplazar la Site URL y agregar las nuevas Redirect URLs antes de retirar las actuales.

El botón **Olvidé mi contraseña** envía el enlace al email escrito en el formulario. Actualmente debe usarse el email del administrador del proyecto; al migrar, se crea o actualiza el usuario administrador con el email del cliente.

## 5. Definir al dueño como administrador

Primero crear el usuario del dueño desde **Authentication > Users > Add user** con `info.void.system@gmail.com`. Después ejecutar en SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'info.void.system@gmail.com';
```

## 6. Pagos

La tabla `payments` guarda importe, estado e identificador del proveedor. La creación y actualización de pagos debe realizarse desde una función segura o backend usando webhooks de Mercado Pago u otro proveedor. No almacenar números de tarjeta, códigos de seguridad ni secretos del proveedor.

## 7. Conectar las publicaciones de Instagram

La página de inicio ya consume la función segura `instagram-feed`. El token nunca se coloca en GitHub ni en el navegador.

1. En Meta for Developers crear una app y habilitar **Instagram API with Instagram Login** para la cuenta profesional `@musik_academy`.
2. Obtener el identificador de la cuenta y un access token de larga duración.
3. En Supabase, abrir **Edge Functions > Secrets** y crear:
   - `INSTAGRAM_USER_ID`
   - `INSTAGRAM_ACCESS_TOKEN`
4. Desplegar `supabase/functions/instagram-feed/index.ts` como función `instagram-feed`.
5. Al publicar una novedad en Instagram, el inicio de MUSIK mostrará automáticamente las seis publicaciones más recientes. La respuesta se almacena en caché durante 10 minutos.

No guardar el token de Instagram en `auth-config.js`, archivos `.env` versionados ni GitHub Pages.

## 8. Ficha, pago y vigencia del alumno

Ejecutar `supabase/access_controls.sql` después de `paid_access_model.sql`. Esta migración agrega:

- acceso automático solamente cuando existe un pago aprobado;
- habilitación o bloqueo manual desde la ficha del alumno;
- fecha de vencimiento administrativa opcional;
- control para mantener o retirar el contenido asignado.

El alumno completa sus datos antes de ir a Mercado Pago. `create-checkout` guarda la ficha en `profiles`; el webhook activa la membresía o inscripción únicamente cuando Mercado Pago confirma el cobro. Para aplicar los cambios también hay que volver a desplegar `create-checkout` y `mercadopago-webhook`.

## 9. Material por curso y sello MUSIK

`course_content_workflow.sql` completa la biblioteca por curso. En el panel administrativo se selecciona el curso destinatario al publicar; Supabase muestra ese material únicamente a usuarios con una inscripción activa o completada en ese curso. El material de Club continúa dependiendo de la vigencia de la membresía.

`label_track_workflow.sql` separa dos decisiones distintas: **aprobar para el sello MUSIK** y **publicar en el sitio**. Un track aprobado no se muestra públicamente hasta que el administrador elige expresamente “Publicar en el sitio”.

### Prueba de acceso y contenidos sin cobro

Aplicá `supabase/functional_access.sql` en el entorno de prueba después de `access_controls.sql`, `course_content_workflow.sql` y `member_downloads.sql`. En **Cursos y alumnos → Asignar alumno**, inscribí cada cuenta de prueba en un curso distinto. En **Miembros**, habilitá el acceso manual de ambas cuentas. Publicá un archivo distinto para cada curso y comprobá con sesiones separadas que cada alumno solo vea y pueda abrir el suyo. Probá también pausar el acceso y volver a entrar con esa cuenta.

### Alta de alumnos y solicitudes del Club

Con `functional_access.sql` ya aplicado, ejecutá `supabase/club_admission.sql`. Crea las columnas necesarias, carga los programas faltantes sin cambiar los precios existentes y separa la aprobación del Club del acceso a cada curso. Revisá los socios existentes antes de habilitar este flujo: las cuentas previas necesitan una aprobación explícita para conservar el acceso al Club.

Desplegá `invite-student` con la cuenta de Supabase del proyecto y agregá `https://infovoidsystem-coder.github.io/musik-sitio-app/club.html?invite=1` a las URLs de redirección de Authentication. Usá la URL equivalente si cambia el dominio. Probá que la invitación llegue y abra el formulario para elegir contraseña.

La URL autorizada redirige a `alumno.html` conservando el fragmento de la invitación de Supabase. La pantalla verifica la cuenta invitada antes de mostrar el formulario. Las inscripciones y los permisos del Club se comprueban al abrir el panel.

En **Miembros → Invitar alumno**, completá la ficha. En **Cursos y alumnos → Asignar alumno**, habilitá el curso. Las solicitudes del público se aprueban desde **Miembros → Solicitudes al Club**.

### Grupos y recorrido por clases

Aplicá `supabase/course_roadmap.sql` después de `club_admission.sql`. En **Cursos y alumnos → Grupos y clases**, creá un grupo por horario o edición, indicá la cantidad de clases y asigná los alumnos a ese grupo. El botón **Liberar clase** habilita la siguiente clase solo para ese grupo. En **Publicar material**, elegí el curso y el número de clase para programar su disponibilidad. El material histórico sin número conserva las reglas de acceso anteriores.

### Puntos, premios y progreso académico

Ejecutá también `supabase/loyalty_points.sql`. Esta migración crea el saldo de puntos, movimientos, premios y asignaciones. Cada pago online realizado desde la página y confirmado por Mercado Pago suma automáticamente 250 puntos; las cargas manuales no suman puntos de compra. Cada curso completado suma 500 puntos. Desde el panel de administración se pueden crear premios, ajustar puntajes y asignar beneficios manualmente.

