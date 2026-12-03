ALTER TABLE banners MODIFY section ENUM('home','news','club','downloads','courses','hero') NOT NULL;

INSERT INTO banners (section, sort_order, eyebrow, title, body, cta, target_url, accent_color, enabled)
SELECT 'hero', seed.slot, seed.eyebrow, seed.title, seed.body, seed.cta, seed.url, seed.color, 1
FROM (
    SELECT 1 AS slot, 'Academia de DJs y productores' AS eyebrow,
        'Mezclá. Producí. Soná profesional.' AS title,
        'Academia de DJs y producción musical. Formación presencial u online, equipamiento profesional y una nueva comunidad para seguir creciendo dentro y fuera de la cabina.' AS body,
        'Ver formación' AS cta, '#academia' AS url, '#00eaf2' AS color
    UNION ALL SELECT 2, 'INSCRIPCIONES', 'Inscripciones abiertas',
        'Encontrá tu próximo curso de DJ o Producción Musical.', 'Ver cursos', 'programas/index.html', '#00eaf2'
    UNION ALL SELECT 3, 'FORMACIÓN DJ', 'DJ Profesional 1 y 2',
        'De tu primera mezcla a una cabina profesional. Elegí el nivel que mejor se adapte a tu experiencia.',
        'Ver programas', 'programas/index.html', '#008cff'
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM banners WHERE section = 'hero' AND sort_order = seed.slot);
