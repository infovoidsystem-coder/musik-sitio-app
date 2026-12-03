# Migración de MUSIK a My20i

El portal nuevo usa exclusivamente My20i. La base contiene una copia de los diez cursos del catálogo y usa las migraciones numeradas 001 a 008. Los usuarios se dan de alta en el portal nuevo. El despliegue ocupa una ruta separada del sitio anterior.

| Función | Origen | Destino y comprobación antes de publicar |
| --- | --- | --- |
| Escuela y alumnos | Auth, perfiles, catálogo, grupos, inscripciones y contenido de Supabase | Migrar las cuentas y sus relaciones. Probar invitación, ingreso, vencimiento y liberación por clase con dos grupos del mismo curso. |
| Club y administración | Roles de Supabase, solicitudes, planes, membresías y fichas | Probar los tres permisos por separado. Comprobar la aprobación de miembros y la edición de vigencias. |
| Materiales y descargas | Registros de Supabase y archivos de Storage | Guardar metadatos en MySQL y archivos en un directorio privado. Autorizar cada descarga según usuario, curso, clase y vigencia. |
| Banners | Datos iniciales en JavaScript y cambios en el perfil del navegador del administrador | Importar los cambios del navegador elegido por el cliente. Publicar la misma versión para todos desde MySQL y comprobar los formatos de cada sección. |
| Agenda y reservas | Tablas de Supabase y copias locales del sitio | Conciliar eventos y reservas, y verificar confirmación, cancelación y cupos con reservas simultáneas. |
| Mensajes y sello MUSIK | Entregas, tracks y archivos de Supabase con copias locales | Probar mensajes privados, revisión de tracks y publicación explícita. |
| Puntos y premios | Supabase y datos de demostración locales | Conciliar movimientos reales y probar que un curso finalizado o un pago confirmado sume puntos una sola vez. |
| Pagos y facturación | Supabase, funciones de pago, Mercado Pago e integración ARCA | Conservar las referencias de pagos y comprobantes. Verificar los avisos y conciliaciones con credenciales de pruebas antes de activar cobros. |
| Musik Shop y páginas públicas | HTML, catálogo JavaScript, imágenes y enlaces del repositorio | Copiar la aplicación, catálogo e imágenes. Verificar enlaces e incluir el catálogo en MySQL si se va a editar desde administración. |

Ejecutar `sql/inventory_supabase.sql` en el SQL Editor para obtener el recuento de tablas sin incluir datos personales. Verificar por separado los cambios propios del navegador, en particular los banners, la agenda y los planes. Los datos de demostración no corresponden a cuentas o movimientos reales.

## Portal de pruebas

La prueba está desplegada en `https://musikargentina.com/musik-pruebas/` y se conecta a la base nueva. Se verificaron por HTTPS el acceso, los grupos, la descarga privada, la publicación de banners, las reservas, los puntos y la suspensión de alumnos con cuentas ficticias. Estas cuentas y sus registros de prueba ya se retiraron de My20i.

Usa PHP 8.1 o superior con PDO MySQL y Fileinfo. El directorio `public/` contiene la interfaz. El código PHP puede mantenerse fuera del directorio web y cargarse mediante una entrada PHP pública que lo incluya. Usar una ruta HTTPS de prueba que no reemplace el sitio publicado. El portal responde 503 hasta que tiene una configuración legible.

Para el diseño del panel, copiar `admin.css` y `assets/musik-logo-hd.png` del sitio principal a las mismas rutas dentro de la carpeta pública del portal.

Facturación permite adjuntar archivos ya emitidos. Una factura interna solo es visible para administración. Una factura asignada también está disponible para su destinatario en el portal. Las descargas del Club exigen acceso vigente. El sello recibe MP3, WAV o enlaces HTTPS. La aprobación y la publicación son acciones separadas. Mensajes entrega avisos dentro del portal.

La vista pública se empaqueta con `python my20i/bin/build-public-preview.py /directorio/nuevo` y se sirve desde `/musik-pruebas/web/`. Los banners se editan desde Administración → Banners, con la sección Cursos para el catálogo. El Campus lee horas y beneficios por alumno. El Club solo habilita nuevas solicitudes cuando administración confirma el pago de un plan vigente. Se puede definir cada arancel en Membresías.

Configurar `MUSIK_PORTAL_CONFIG` con la ruta absoluta del archivo privado, o guardarlo como `portal-config.php` junto a `school.php`. El archivo devuelve los campos `dsn`, `db_user`, `db_password`, `rate_limit_secret`, `storage_path` y `portal_url`. El secreto de límite de intentos debe ser independiente. La carpeta de archivos debe existir fuera del directorio web y permitir escritura al proceso PHP. Conservar la configuración fuera del repositorio.

## Cuentas y fichas

Desde Administración, crear cada cuenta de alumno con nombre y correo. El portal guarda la cuenta, su ficha y los permisos en MySQL y muestra un enlace de activación privado. El administrador puede renovar ese enlace mientras la cuenta siga sin activar.

Emitir los enlaces con `php bin/activation-link.php correo https://portal.example/`. El destinatario elige una contraseña. Cada enlace vence en 24 horas y se usa una sola vez. Hay que transmitirlo por un canal privado.
