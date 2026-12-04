INSERT INTO banners (section, sort_order, eyebrow, title, body, cta, target_url, accent_color, enabled)
SELECT 'home', 1, 'MUSIK SHOP', 'Tu próximo setup',
    'Equipos nuevos y usados con asesoramiento especializado.',
    'Explorar equipos', 'shop.html', '#cf00ff', 1
WHERE NOT EXISTS (
    SELECT 1 FROM banners WHERE section = 'home' AND target_url = 'shop.html'
);
