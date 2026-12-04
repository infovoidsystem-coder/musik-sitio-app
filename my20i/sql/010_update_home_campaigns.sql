UPDATE banners
SET eyebrow = 'MODALIDAD A DISTANCIA',
    title = 'Clases online',
    body = 'Aprendé DJ o producción musical desde donde estés, con clases y seguimiento docente.',
    cta = 'Ver clases online',
    target_url = 'programas/cursos-online.html'
WHERE section = 'hero' AND sort_order = 2 AND title = 'Inscripciones abiertas';

UPDATE banners
SET eyebrow = 'PROMOCIÓN DE DICIEMBRE',
    title = 'Alquiler de cabina en diciembre',
    body = 'Practicá tus mezclas o prepará tu próximo set en una cabina profesional. Consultá la promo y los horarios disponibles.',
    cta = 'Consultar por WhatsApp',
    target_url = 'https://wa.me/5491154190480?text=Hola%2C%20quiero%20consultar%20por%20la%20promo%20de%20alquiler%20de%20cabina%20en%20diciembre.'
WHERE section = 'hero' AND sort_order = 3 AND title = 'DJ Profesional 1 y 2';
