<?php
declare(strict_types=1);

function memberMessages(PDO $db, array $account): array
{
    if ($account['role'] === 'admin') {
        return $db->query('SELECT m.id,m.title,m.body,m.created_at,a.email FROM portal_messages m
            LEFT JOIN accounts a ON a.id=m.user_id ORDER BY m.created_at DESC LIMIT 200')->fetchAll();
    }
    $query = $db->prepare('SELECT id,title,body,created_at FROM portal_messages
        WHERE user_id=? OR user_id IS NULL ORDER BY created_at DESC LIMIT 200');
    $query->execute([$account['id']]);
    return $query->fetchAll();
}

function sendMemberMessage(PDO $db, string $admin, array $body): array
{
    $student = $body['user_id'] ?? '';
    $title = is_string($body['title'] ?? null) ? trim($body['title']) : '';
    $text = is_string($body['body'] ?? null) ? trim($body['body']) : '';
    if (($student !== '' && !validPortalId($student)) || $title === '' || strlen($title) > 190
        || $text === '' || strlen($text) > 8000) {
        throw new InvalidArgumentException('Completá el destinatario, el asunto y el mensaje.');
    }
    if ($student !== '') {
        $q = $db->prepare("SELECT id FROM accounts WHERE id=? AND role='student'");
        $q->execute([$student]);
        if (!$q->fetchColumn()) throw new DomainException('El destinatario no está disponible.');
    } elseif (($body['broadcast'] ?? '') !== '1') {
        throw new InvalidArgumentException('Marcá la opción para confirmar el mensaje general.');
    }
    $id = portalId();
    $db->prepare('INSERT INTO portal_messages (id,user_id,created_by,title,body) VALUES (?,?,?,?,?)')
        ->execute([$id,$student ?: null,$admin,$title,$text]);
    return ['id' => $id];
}
