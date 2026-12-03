<?php
declare(strict_types=1);

function adminProfile(PDO $db, string $action, mixed $id, array $data): array
{
    if (!validPortalId($id)) {
        throw new InvalidArgumentException('Elegí una cuenta de alumno.');
    }
    $query = $db->prepare("SELECT a.id, a.email, p.full_name, p.artist_name, p.phone, p.document_number,
        p.birth_date, p.address, p.emergency_contact, p.admin_notes, p.account_status, p.access_mode,
        p.content_enabled, p.access_ends_at FROM profiles p JOIN accounts a ON a.id=p.id
        WHERE a.id=? AND a.role='student'");
    $query->execute([$id]);
    $profile = $query->fetch();
    if (!$profile) {
        throw new DomainException('La cuenta de alumno no está disponible.');
    }
    $timezone = new DateTimeZone('America/Argentina/Buenos_Aires');
    if ($action === 'student-profile') {
        $profile['access_ends_date'] = $profile['access_ends_at']
            ? (new DateTimeImmutable($profile['access_ends_at'], new DateTimeZone('UTC')))->setTimezone($timezone)->format('Y-m-d')
            : null;
        unset($profile['access_ends_at']);
        return $profile;
    }
    $fields = ['full_name' => 150, 'artist_name' => 80, 'phone' => 40, 'document_number' => 30,
        'address' => 255, 'emergency_contact' => 150, 'admin_notes' => 8000];
    $values = [];
    foreach ($fields as $field => $limit) {
        $value = $data[$field] ?? '';
        if (!is_string($value) || strlen($value) > $limit || ($field === 'full_name' && trim($value) === '')) {
            throw new InvalidArgumentException('Revisá los datos de la ficha y el nombre completo.');
        }
        $values[] = trim($value) ?: null;
    }
    foreach (['birth_date', 'access_ends_date'] as $field) {
        $value = $data[$field] ?? '';
        if (!is_string($value)) {
            throw new InvalidArgumentException('Revisá el formato de las fechas.');
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, $timezone);
        if ($value !== '' && (!$date || $date->format('Y-m-d') !== $value)) {
            throw new InvalidArgumentException('Revisá el formato de las fechas.');
        }
        $values[] = !$date ? null : ($field === 'birth_date' ? $value : $date->setTime(23, 59, 59)
            ->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'));
    }
    $mode = $data['access_mode'] ?? '';
    $status = $data['account_status'] ?? '';
    if (!in_array($mode, ['automatic', 'manual_on', 'manual_off'], true)
        || !in_array($status, ['activo', 'pendiente', 'pausado', 'finalizado'], true)) {
        throw new InvalidArgumentException('Revisá el estado y el modo de acceso.');
    }
    $setFields = implode('=?, ', array_keys($fields)) . '=?';
    $update = $db->prepare("UPDATE profiles p JOIN accounts a ON a.id=p.id SET $setFields,
        birth_date=?, access_ends_at=?, access_mode=?, account_status=?, content_enabled=?
        WHERE p.id=? AND a.role='student'");
    $update->execute([...$values, $mode, $status, ($data['content_enabled'] ?? '') === '1' ? 1 : 0, $id]);
    return ['saved' => true];
}
