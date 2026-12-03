<?php
declare(strict_types=1);

function portalStorage(array $config): string
{
    $path = realpath($config['storage_path'] ?? '');
    $root = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if (!$path || !$root || !is_dir($path) || $path === $root
        || str_starts_with($path, $root . DIRECTORY_SEPARATOR)) {
        throw new RuntimeException('Private file storage is unavailable');
    }
    return $path;
}

function storePortalFile(array $config, array $file, array $accepted): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK
        || !is_uploaded_file($file['tmp_name']) || $file['size'] > 16 * 1024 * 1024) {
        throw new InvalidArgumentException('Elegí un archivo de hasta 16 MB.');
    }
    $types = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp',
        'audio/mpeg' => 'mp3', 'audio/wav' => 'wav', 'audio/x-wav' => 'wav'];
    $extension = $types[(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name'])] ?? '';
    if (!in_array($extension, $accepted, true)) {
        throw new InvalidArgumentException('El archivo tiene un formato no admitido.');
    }
    $name = preg_replace('/[^a-zA-Z0-9._ -]/', '_', basename($file['name'])) ?: 'Archivo';
    $key = bin2hex(random_bytes(24)) . '.' . $extension;
    $path = portalStorage($config) . DIRECTORY_SEPARATOR . $key;
    if (!move_uploaded_file($file['tmp_name'], $path)) {
        throw new RuntimeException('File upload could not be stored');
    }
    return ['key' => $key, 'name' => substr($name, 0, 200), 'path' => $path, 'extension' => $extension];
}

function sendPortalFile(array $config, string $key, string $name, bool $inline): never
{
    if (!preg_match('/\A[a-f0-9]{48}\.(pdf|jpg|png|webp|mp3|wav)\z/', $key, $match)) {
        respond(404, ['error' => 'Archivo no disponible.']);
    }
    $path = portalStorage($config) . DIRECTORY_SEPARATOR . $key;
    if (!is_file($path) || is_link($path)) {
        respond(404, ['error' => 'Archivo no disponible.']);
    }
    $mime = ['pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp',
        'mp3' => 'audio/mpeg', 'wav' => 'audio/wav'];
    header('Content-Type: ' . $mime[$match[1]]);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . "; filename*=UTF-8''" . rawurlencode($name));
    readfile($path);
    exit;
}
