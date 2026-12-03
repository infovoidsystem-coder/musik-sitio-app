<?php
declare(strict_types=1);

function campusDetails(PDO $db, string $student): array
{
    $query = $db->prepare("SELECT COALESCE(c.practice_hours,0) AS practice_hours,c.benefits
        FROM accounts a LEFT JOIN student_campus c ON a.id=c.user_id WHERE a.id=? AND a.role='student'");
    $query->execute([$student]);
    return $query->fetch() ?: ['practice_hours' => 0, 'benefits' => null];
}

function saveCampusDetails(PDO $db, mixed $id, array $data): array
{
    $hours = (string) ($data['practice_hours'] ?? '');
    $benefits = is_string($data['benefits'] ?? null) ? trim($data['benefits']) : '';
    if (!validPortalId($id) || !preg_match('/\A\d{1,5}(\.\d{1,2})?\z/', $hours) || strlen($benefits) > 8000) {
        throw new InvalidArgumentException('Revisá el alumno, la cantidad de horas y los beneficios.');
    }
    $query = $db->prepare("INSERT INTO student_campus (user_id, practice_hours, benefits)
        SELECT id,?,? FROM accounts WHERE id=? AND role='student'
        ON DUPLICATE KEY UPDATE practice_hours=?,benefits=?");
    $query->execute([$hours,$benefits,$id,$hours,$benefits]);
    return campusDetails($db, $id);
}
