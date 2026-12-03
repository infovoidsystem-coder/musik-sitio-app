<?php
declare(strict_types=1);

function activateAccount(PDO $db, string $token, string $password): bool
{
    $hash = hash('sha256', $token, true);
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    $db->beginTransaction();
    try {
        $find = $db->prepare(
            'SELECT account_id FROM activation_tokens WHERE token_hash = ?
             AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP'
        );
        $find->execute([$hash]);
        $accountId = $find->fetchColumn();
        if ($accountId === false) {
            $db->rollBack();
            return false;
        }

        $account = $db->prepare('SELECT id FROM accounts WHERE id = ? AND activated_at IS NULL FOR UPDATE');
        $account->execute([$accountId]);
        if (!$account->fetchColumn()) {
            $db->rollBack();
            return false;
        }
        $consume = $db->prepare(
            'UPDATE activation_tokens SET used_at = CURRENT_TIMESTAMP WHERE token_hash = ?
             AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP'
        );
        $consume->execute([$hash]);
        $activate = $db->prepare(
            "UPDATE accounts SET password_hash = ?, activated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND activated_at IS NULL"
        );
        if ($consume->rowCount() === 1) {
            $activate->execute([$passwordHash, $accountId]);
            if ($activate->rowCount() === 1) {
                $db->commit();
                return true;
            }
        }
        $db->rollBack();
        return false;
    } catch (Throwable $error) {
        $db->rollBack();
        throw $error;
    }
}

function readAccount(PDO $db, string $id): ?array
{
    $query = $db->prepare(
        "SELECT a.id, a.email, a.role, p.full_name, p.artist_name
         FROM accounts a JOIN profiles p ON p.id = a.id
         WHERE a.id = ? AND a.activated_at IS NOT NULL"
    );
    $query->execute([$id]);
    return $query->fetch() ?: null;
}

function schoolMaterialsSql(): string
{
    return "FROM accounts a
         JOIN profiles p ON p.id = a.id
         JOIN enrollments e ON e.user_id = p.id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN course_groups g ON g.id = e.group_id AND g.course_id = c.id
         LEFT JOIN club_content m ON m.course_id = c.id AND m.published = 1 AND m.access_scope = 'course'
           AND (m.lesson_number IS NULL OR m.lesson_number <= g.released_classes)
         WHERE a.id = ? AND a.role = 'student' AND a.activated_at IS NOT NULL
           AND p.content_enabled = 1 AND p.access_mode <> 'manual_off'
           AND (p.access_ends_at IS NULL OR p.access_ends_at > CURRENT_TIMESTAMP)
           AND e.status IN ('active', 'completed')
           AND (e.access_granted_by_admin = 1 OR p.access_mode = 'manual_on' OR EXISTS (
             SELECT 1 FROM payments paid
             WHERE paid.enrollment_id = e.id AND paid.user_id = e.user_id AND paid.status = 'approved'
           ))";
}

function readSchoolRoadmap(PDO $db, string $studentId): array
{
    $query = $db->prepare(
        "SELECT c.id, c.title, e.status, e.progress, g.name AS group_name,
                g.class_count, g.released_classes, m.id AS material_id,
                m.title AS material_title, m.description AS material_description,
                m.content_type, m.duration_label, m.lesson_number, m.file_path,
                m.content_url " . schoolMaterialsSql() . "
         ORDER BY c.title, c.id, m.lesson_number, m.created_at, m.id"
    );
    $query->execute([$studentId]);

    $courses = [];
    foreach ($query as $row) {
        $id = $row['id'];
        $courses[$id] ??= [
            'id' => $id,
            'title' => $row['title'],
            'status' => $row['status'],
            'progress' => (int) $row['progress'],
            'group_name' => $row['group_name'],
            'class_count' => (int) $row['class_count'],
            'released_classes' => (int) $row['released_classes'],
            'materials' => [],
        ];
        if ($row['material_id'] !== null) {
            $courses[$id]['materials'][] = [
                'id' => $row['material_id'],
                'title' => $row['material_title'],
                'description' => $row['material_description'],
                'type' => $row['content_type'],
                'duration' => $row['duration_label'],
                'lesson_number' => $row['lesson_number'] === null ? null : (int) $row['lesson_number'],
                'has_file' => !empty($row['file_path']),
                'url' => safeContentUrl($row['content_url']),
            ];
        }
    }
    return array_values($courses);
}

function findSchoolFile(PDO $db, string $studentId, string $materialId): ?array
{
    $query = $db->prepare(
        'SELECT m.file_path, m.file_name, m.file_kind ' . schoolMaterialsSql() . ' AND m.id = ?'
    );
    $query->execute([$studentId, $materialId]);
    return $query->fetch() ?: null;
}

function safeContentUrl(?string $url): ?string
{
    if ($url === null || !filter_var($url, FILTER_VALIDATE_URL)) {
        return null;
    }
    return strtolower(parse_url($url, PHP_URL_SCHEME) ?? '') === 'https' ? $url : null;
}
