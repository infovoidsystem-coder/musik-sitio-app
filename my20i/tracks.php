<?php
declare(strict_types=1);

function tracksFor(PDO $db, ?array $account): array
{
    $select = 'SELECT id, artist, title, genre, description, audio_url, audio_file IS NOT NULL AS has_file,
                      status, published, created_at FROM portal_tracks';
    if (($account['role'] ?? null) === 'admin') {
        return $db->query("$select ORDER BY created_at DESC LIMIT 500")->fetchAll();
    }
    if (!$account) {
        return $db->query("$select WHERE published=1 AND status='approved' ORDER BY created_at DESC LIMIT 100")->fetchAll();
    }
    $query = $db->prepare("$select WHERE user_id=? ORDER BY created_at DESC LIMIT 500");
    $query->execute([$account['id']]);
    return $query->fetchAll();
}

function submitTrack(PDO $db, array $config, string $student, array $data, ?array $file): array
{
    $artist = trim((string) ($data['artist'] ?? ''));
    $title = trim((string) ($data['title'] ?? ''));
    $genre = trim((string) ($data['genre'] ?? ''));
    $description = trim((string) ($data['description'] ?? ''));
    $url = safeContentUrl(trim((string) ($data['audio_url'] ?? '')));
    if ($artist === '' || strlen($artist) > 150 || $title === '' || strlen($title) > 190
        || strlen($genre) > 100 || strlen($description) > 8000 || strlen($url ?? '') > 2048
        || (!$url && !$file) || ($url && $file)) {
        throw new InvalidArgumentException('Ingresá artista, título y un enlace HTTPS o un archivo de audio.');
    }
    $id = portalId();
    $asset = $file ? storePortalFile($config, $file, ['mp3', 'wav']) : null;
    try {
        $db->prepare('INSERT INTO portal_tracks (id,user_id,artist,title,genre,description,audio_url,audio_file)
                      VALUES (?,?,?,?,?,?,?,?)')->execute([$id,$student,$artist,$title,$genre,$description,$url,$asset['key'] ?? null]);
    } catch (Throwable $error) {
        if ($asset) unlink($asset['path']);
        throw $error;
    }
    return ['id' => $id];
}

function reviewTrack(PDO $db, array $body): array
{
    $id = $body['id'] ?? null;
    $status = $body['status'] ?? null;
    $published = $body['published'] ?? null;
    if (!validPortalId($id) || !in_array($status, ['pending','approved','rejected'], true) || !is_bool($published)
        || ($published && $status !== 'approved')) {
        throw new InvalidArgumentException('Aprobá el track antes de publicarlo.');
    }
    $query = $db->prepare('UPDATE portal_tracks SET status=?, published=? WHERE id=?');
    $query->execute([$status,$published ? 1 : 0,$id]);
    return ['saved' => true];
}

function trackAudio(PDO $db, ?array $account, mixed $id): ?array
{
    if (!validPortalId($id)) return null;
    $query = $db->prepare('SELECT title, audio_file, user_id, status, published FROM portal_tracks WHERE id=?');
    $query->execute([$id]);
    $item = $query->fetch();
    if (!$item || !$item['audio_file']) return null;
    return (($account['role'] ?? null) === 'admin' || $item['user_id'] === ($account['id'] ?? null)
        || ($item['status'] === 'approved' && $item['published'])) ? $item : null;
}
