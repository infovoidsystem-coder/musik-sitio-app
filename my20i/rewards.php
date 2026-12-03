<?php
declare(strict_types=1);

function saveReward(PDO $db, array $body): array
{
    $id = $body['id'] ?? '';
    $title = is_string($body['title'] ?? null) ? trim($body['title']) : '';
    $description = is_string($body['description'] ?? null) ? trim($body['description']) : '';
    $points = filter_var($body['points_required'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range'=>1,'max_range'=>1000000]]);
    if (($id !== '' && !validPortalId($id)) || $title === '' || strlen($title) > 255
        || strlen($description) > 8000 || !$points) {
        throw new InvalidArgumentException('Revisá el nombre y la cantidad de puntos del premio.');
    }
    $values = [$title,$description,$points,($body['auto_unlock'] ?? '') === '1' ? 1 : 0,($body['active'] ?? '') === '1' ? 1 : 0];
    if ($id === '') {
        $id = portalId();
        $db->prepare('INSERT INTO loyalty_rewards (title,description,points_required,auto_unlock,active,id) VALUES (?,?,?,?,?,?)')
            ->execute([...$values,$id]);
    } else {
        $db->prepare('UPDATE loyalty_rewards SET title=?,description=?,points_required=?,auto_unlock=?,active=? WHERE id=?')
            ->execute([...$values,$id]);
    }
    if ($values[3] && $values[4]) {
        $db->prepare('INSERT INTO user_rewards (user_id,reward_id)
            SELECT user_id, ? FROM loyalty_point_events GROUP BY user_id HAVING SUM(points) >= ?
            ON DUPLICATE KEY UPDATE status=user_rewards.status')->execute([$id,$points]);
    }
    return ['id' => $id];
}

function readRewards(PDO $db, string $user): array
{
    $movements = $db->prepare("SELECT points, reason, source_type, created_at
        FROM loyalty_point_events WHERE user_id = ? ORDER BY created_at DESC, id DESC");
    $movements->execute([$user]);
    $events = $movements->fetchAll();
    $rewards = $db->prepare('SELECT r.id, r.title, r.description, r.points_required, u.status
        FROM loyalty_rewards r LEFT JOIN user_rewards u ON r.id = u.reward_id AND u.user_id = ?
        WHERE r.active = 1 OR u.status IS NOT NULL ORDER BY r.points_required');
    $rewards->execute([$user]);
    $pending = $db->prepare("SELECT c.title FROM courses c WHERE c.active = 1 AND NOT EXISTS (
        SELECT 1 FROM enrollments e WHERE e.course_id = c.id AND e.user_id = ? AND e.status = 'completed')
        ORDER BY c.title");
    $pending->execute([$user]);
    return ['points' => array_sum(array_column($events, 'points')), 'movements' => $events,
        'rewards' => $rewards->fetchAll(), 'pending' => $pending->fetchAll(PDO::FETCH_COLUMN)];
}

// The caller holds the student's profile lock inside the same transaction.
function addPoints(PDO $db, string $user, int $points, string $reason, string $source, ?string $sourceId, ?string $admin): void
{
    $record = $db->prepare('INSERT INTO loyalty_point_events
        (id,user_id,points,reason,source_type,source_id,created_by) VALUES (?,?,?,?,?,?,?)
        ON DUPLICATE KEY UPDATE id = loyalty_point_events.id');
    $record->execute([portalId(), $user, $points, $reason, $source, $sourceId, $admin]);
    $unlock = $db->prepare("INSERT INTO user_rewards (user_id,reward_id)
        SELECT ?, r.id FROM loyalty_rewards r WHERE r.active = 1 AND r.auto_unlock = 1
        AND r.points_required <= (SELECT COALESCE(SUM(points),0) FROM loyalty_point_events WHERE user_id = ?)
        ON DUPLICATE KEY UPDATE status = user_rewards.status");
    $unlock->execute([$user, $user]);
}

function changeRewards(PDO $db, string $admin, string $action, array $body): array
{
    $user = $body['user_id'] ?? null;
    if (!validPortalId($user)) {
        throw new InvalidArgumentException('Elegí un alumno.');
    }
    $db->beginTransaction();
    try {
        $profile = $db->prepare("SELECT p.id FROM profiles p JOIN accounts a ON a.id = p.id
                                 WHERE p.id = ? AND a.role = 'student' FOR UPDATE");
        $profile->execute([$user]);
        if (!$profile->fetchColumn()) {
            throw new DomainException('El alumno seleccionado ya no está disponible.');
        }
        if ($action === 'complete-course') {
            $course = $body['course_id'] ?? null;
            if (!validPortalId($course)) {
                throw new InvalidArgumentException('Elegí un curso.');
            }
            $row = $db->prepare("SELECT e.id, c.title FROM enrollments e JOIN courses c ON c.id = e.course_id
                                 WHERE e.user_id = ? AND e.course_id = ? AND e.status IN ('active','completed') FOR UPDATE");
            $row->execute([$user, $course]);
            $enrollment = $row->fetch();
            if (!$enrollment) {
                throw new DomainException('El alumno necesita una inscripción activa.');
            }
            $db->prepare("UPDATE enrollments SET status = 'completed', progress = 100 WHERE id = ?")
                ->execute([$enrollment['id']]);
            addPoints($db, $user, 500, 'Curso completado · ' . $enrollment['title'], 'course', $enrollment['id'], $admin);
        } elseif ($action === 'award-reward') {
            $reward = $body['reward_id'] ?? null;
            if (!validPortalId($reward)) {
                throw new InvalidArgumentException('Elegí un premio.');
            }
            $assign = $db->prepare("INSERT INTO user_rewards (user_id,reward_id,status,assigned_by)
                SELECT ?, id, 'assigned', ? FROM loyalty_rewards WHERE id = ? AND active = 1
                ON DUPLICATE KEY UPDATE status = IF(status = 'delivered','delivered','assigned'), assigned_by = ?");
            $assign->execute([$user, $admin, $reward, $admin]);
        } else {
            $points = filter_var($body['points'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => -100000, 'max_range' => 100000]]);
            $reason = is_string($body['reason'] ?? null) ? trim($body['reason']) : '';
            $eventId = $body['event_id'] ?? null;
            if (!$points || $reason === '' || strlen($reason) > 255 || !validPortalId($eventId)) {
                throw new InvalidArgumentException('Ingresá los puntos y el motivo del ajuste.');
            }
            addPoints($db, $user, $points, $reason, 'admin', $eventId, $admin);
        }
        $db->commit();
        return readRewards($db, $user);
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        throw $error;
    }
}
