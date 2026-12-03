<?php
declare(strict_types=1);

function listDocuments(PDO $db, array $account): array
{
    $admin = $account['role'] === 'admin';
    $club = !$admin && !empty(clubState($db, $account['id'])['allowed']);
    $select = 'SELECT d.id, d.kind, d.title, d.file_name, d.visible, d.created_at';
    if ($admin) {
        $select .= ', a.email';
        $query = $db->query("$select FROM portal_documents d LEFT JOIN accounts a ON a.id = d.user_id
                            ORDER BY d.created_at DESC, d.id DESC LIMIT 500");
    } else {
        $query = $db->prepare("$select FROM portal_documents d WHERE d.visible=1 AND
           ((d.kind='invoice' AND d.user_id=?) OR (d.kind='download' AND ?=1))
           ORDER BY d.created_at DESC, d.id DESC LIMIT 500");
        $query->execute([$account['id'], $club ? 1 : 0]);
    }
    return $query->fetchAll();
}

function addDocument(PDO $db, array $config, array $data, ?array $file): array
{
    $kind = $data['kind'] ?? '';
    $target = $data['user_id'] ?? '';
    $title = is_string($data['title'] ?? null) ? trim($data['title']) : '';
    if (!in_array($kind, ['invoice', 'download'], true) || $title === '' || strlen($title) > 190 || !$file
        || ($target !== '' && ($kind !== 'invoice' || !validPortalId($target)))) {
        throw new InvalidArgumentException('Ingresá un título y adjuntá el archivo.');
    }
    $user = $target === '' ? null : $target;
    if ($user) {
        $student = $db->prepare("SELECT id FROM accounts WHERE role = 'student' AND id = ?");
        $student->execute([$user]);
        if (!$student->fetchColumn()) {
            throw new DomainException('La cuenta elegida ya no está disponible.');
        }
    }

    $asset = storePortalFile($config, $file, ['pdf', 'jpg', 'png', 'webp']);
    $id = portalId();
    try {
        $insert = $db->prepare('INSERT INTO portal_documents
            (id,kind,user_id,title,file_path,file_name) VALUES (?,?,?,?,?,?)');
        $insert->execute([$id, $kind, $user, $title, $asset['key'], $asset['name']]);
    } catch (Throwable $error) {
        unlink($asset['path']);
        throw $error;
    }
    return ['id' => $id];
}

function findDocument(PDO $db, array $account, mixed $id): ?array
{
    if (!validPortalId($id)) {
        return null;
    }
    $query = $db->prepare('SELECT kind, user_id, visible, file_path, file_name FROM portal_documents WHERE id=?');
    $query->execute([$id]);
    $row = $query->fetch();
    if (!$row) {
        return null;
    }
    if ($account['role'] === 'admin') {
        return $row;
    }
    $permitted = $row['kind'] === 'invoice' ? $row['user_id'] === $account['id']
        : !empty(clubState($db, $account['id'])['allowed']);
    return $row['visible'] && $permitted ? $row : null;
}

function setDocumentVisibility(PDO $db, array $body): array
{
    if (!validPortalId($body['id'] ?? null) || !is_bool($body['visible'] ?? null)) {
        throw new InvalidArgumentException('Elegí un archivo válido.');
    }
    $query = $db->prepare('UPDATE portal_documents SET visible=? WHERE id=?');
    $query->execute([$body['visible'] ? 1 : 0, $body['id']]);
    return ['saved' => true];
}
