# Migración de MUSIK a My20i

El proyecto de Supabase sigue atendiendo el sitio actual. La base de My20i es independiente y ya tiene una copia de los diez cursos del catálogo. El código PHP de este directorio está en preparación para el entorno de pruebas.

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

El prototipo de Escuela usa PHP 8.1 o superior con PDO MySQL. Su raíz pública es `public/`. La variable de entorno `MUSIK_PORTAL_CONFIG` apunta a un archivo PHP privado que devuelve los campos `dsn`, `db_user`, `db_password` y `rate_limit_secret`. Aplicar las migraciones MySQL numeradas en orden en el entorno de pruebas. Las cuatro primeras ya se ejecutaron en la base nueva. Los endpoints de Escuela y el esquema para banners no están conectados a los portales actuales.
