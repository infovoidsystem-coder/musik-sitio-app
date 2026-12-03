<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/school.php';
require_once dirname(__DIR__) . '/admin.php';

function legacyBannerImage(string $directory, mixed $data): ?array
{
    if (!$data) {
        return null;
    }
    $formats = ['image/webp' => 'webp', 'image/jpeg' => 'jpg', 'image/png' => 'png'];
    if (!is_string($data) || strlen($data) > 12 * 1024 * 1024
        || !preg_match('~\Adata:(image/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)\z~D', $data, $parts)) {
        throw new InvalidArgumentException('La exportación incluye una imagen con formato inválido.');
    }
    $image = base64_decode($parts[2], true);
    if ($image === false || (new finfo(FILEINFO_MIME_TYPE))->buffer($image) !== $parts[1]) {
        throw new InvalidArgumentException('La exportación incluye una imagen dañada.');
    }
    $key = bin2hex(random_bytes(24)) . '.' . $formats[$parts[1]];
    $path = $directory . DIRECTORY_SEPARATOR . $key;
    if (file_put_contents($path, $image, LOCK_EX) !== strlen($image)) {
        throw new RuntimeException('No se pudo guardar la imagen importada.');
    }
    return ['key' => $key, 'path' => $path];
}

if (PHP_SAPI !== 'cli' || count($argv) !== 2) {
    exit("Uso: php bin/import-banners.php /ruta/privada/musik-banners.json\n");
}

$db = null;
$assets = [];
try {
    $configPath = getenv('MUSIK_PORTAL_CONFIG');
    if (!$configPath || !is_readable($configPath)) {
        throw new RuntimeException('Configurá MUSIK_PORTAL_CONFIG.');
    }
    $config = require $configPath;
    $directory = realpath($config['storage_path']);
    if (!$directory || !is_dir($directory) || !is_writable($directory)) {
        throw new RuntimeException('Falta configurar el directorio privado de archivos.');
    }
    $file = file_get_contents($argv[1], false, null, 0, 32 * 1024 * 1024 + 1);
    if ($file === false || strlen($file) > 32 * 1024 * 1024) {
        throw new InvalidArgumentException('La exportación no se puede leer o supera los 32 MB.');
    }
    $records = json_decode($file, true, flags: JSON_THROW_ON_ERROR);
    if (!is_array($records) || !array_is_list($records)) {
        throw new InvalidArgumentException('Elegí la exportación de banners del panel.');
    }
    $db = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $db->beginTransaction();
    $find = $db->prepare('SELECT id FROM banners WHERE id = ? FOR UPDATE');
    $save = $db->prepare('INSERT INTO banners
        (id,section,eyebrow,title,body,meta,details,prices,cta,target_url,accent_color,image_path,enabled,sort_order)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $skipped = 0;
    foreach ($records as $position => $record) {
        $id = filter_var($record['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $section = $record['section'] ?? 'home';
        $title = trim((string) ($record['title'] ?? ''));
        $url = trim((string) ($record['url'] ?? ''));
        $color = $record['color'] ?? '#00eaf2';
        if (!$id || !in_array($section, ['home', 'news', 'club', 'downloads', 'courses'], true)
            || $title === '' || !isBannerLink($url) || !preg_match('/\A#[a-f0-9]{6}\z/i', $color)) {
            throw new InvalidArgumentException('La exportación incluye un banner inválido.');
        }
        $find->execute([$id]);
        if ($find->fetchColumn() !== false) {
            $skipped++;
            continue;
        }
        $asset = legacyBannerImage($directory, $record['image'] ?? null);
        if ($asset) {
            $assets[] = $asset['path'];
        }
        $details = $record['details'] ?? '';
        $save->execute([$id, $section, $record['eyebrow'] ?? '', $title, $record['text'] ?? '', $record['meta'] ?? '',
            is_array($details) ? implode("\n", $details) : $details, json_encode($record['prices'] ?? [], JSON_THROW_ON_ERROR),
            $record['cta'] ?? '', $url, $color, $asset['key'] ?? null, !empty($record['enabled']) ? 1 : 0, $position]);
    }
    $db->commit();
    echo 'Importados: ' . (count($records) - $skipped) . ". Ya existentes: $skipped.\n";
} catch (Throwable $error) {
    if ($db?->inTransaction()) {
        $db->rollBack();
    }
    foreach ($assets as $asset) {
        unlink($asset);
    }
    $message = $error instanceof PDOException ? 'No se pudo importar la colección. Se revirtió la operación.' : $error->getMessage();
    fwrite(STDERR, $message . "\n");
    exit(1);
}
