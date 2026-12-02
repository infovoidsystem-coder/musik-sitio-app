<?php
declare(strict_types=1);

function clubState(PDO $db, string $user): ?array
{
    $query = $db->prepare("SELECT club_admission, access_mode, access_ends_at, content_enabled,
        (club_admission = 'approved' AND content_enabled = 1 AND access_mode <> 'manual_off'
         AND (access_ends_at IS NULL OR access_ends_at > CURRENT_TIMESTAMP)) AS allowed
        FROM profiles WHERE id = ?");
    $query->execute([$user]);
    return $query->fetch() ?: null;
}

function readClub(PDO $db, string $user): array
{
    $state = clubState($db, $user);
    $result = ['admission' => $state['club_admission'] ?? 'none', 'allowed' => (bool) ($state['allowed'] ?? false), 'events' => []];
    if ($result['allowed']) {
        $list = $db->prepare("SELECT e.id, e.title, e.location, e.starts_at, e.capacity,
            GREATEST(0, CAST(e.capacity AS SIGNED) - (SELECT COUNT(*) FROM reservations r WHERE r.event_id = e.id AND r.status = 'confirmed')) AS remaining,
            EXISTS(SELECT 1 FROM reservations own WHERE own.event_id = e.id AND own.user_id = ?
                   AND own.status = 'confirmed') AS reserved
            FROM events e WHERE e.active = 1 AND e.starts_at > CURRENT_TIMESTAMP ORDER BY e.starts_at");
        $list->execute([$user]);
        $result['events'] = $list->fetchAll();
    }
    return $result;
}

function requestClub(PDO $db, string $user): array
{
    $update = $db->prepare("UPDATE profiles SET club_admission = 'pending' WHERE id = ? AND club_admission = 'none'");
    $update->execute([$user]);
    return readClub($db, $user);
}

function saveReservation(PDO $db, string $user, mixed $eventId, bool $cancel): array
{
    if (!validPortalId($eventId)) {
        throw new InvalidArgumentException('Elegí una actividad válida.');
    }
    $db->beginTransaction();
    try {
        $lock = $db->prepare("SELECT capacity FROM events WHERE id = ? AND active = 1
                              AND starts_at > CURRENT_TIMESTAMP FOR UPDATE");
        $lock->execute([$eventId]);
        $capacity = $lock->fetchColumn();
        if ($capacity === false) {
            throw new DomainException('La actividad ya no está disponible.');
        }
        if (!$cancel && empty(clubState($db, $user)['allowed'])) {
            throw new DomainException('Tu cuenta necesita acceso vigente al Club.');
        }

        $own = $db->prepare('SELECT status FROM reservations WHERE event_id = ? AND user_id = ?');
        $own->execute([$eventId, $user]);
        $status = $own->fetchColumn();
        if ($cancel || $status === 'confirmed') {
            if ($cancel && $status === 'confirmed') {
                $update = $db->prepare("UPDATE reservations SET status = 'cancelled' WHERE event_id = ? AND user_id = ?");
                $update->execute([$eventId, $user]);
            }
        } else {
            $count = $db->prepare("SELECT COUNT(*) FROM reservations WHERE event_id = ? AND status = 'confirmed'");
            $count->execute([$eventId]);
            if ((int) $count->fetchColumn() >= (int) $capacity) {
                throw new DomainException('Ya se ocuparon todos los lugares.');
            }
            $reserve = $db->prepare("INSERT INTO reservations (id,event_id,user_id) VALUES (?,?,?)
                                     ON DUPLICATE KEY UPDATE status = 'confirmed'");
            $reserve->execute([portalId(), $eventId, $user]);
        }
        $db->commit();
        return ['reserved' => !$cancel];
    } catch (Throwable $error) {
        $db->rollBack();
        throw $error;
    }
}

function adminClub(PDO $db, string $action, array $body): array
{
    if ($action === 'club-admin') {
        return [
            'requests' => $db->query("SELECT a.id, a.email, p.full_name, p.club_admission
                FROM profiles p JOIN accounts a ON a.id = p.id WHERE a.role = 'student'
                AND p.club_admission <> 'none' ORDER BY p.full_name, a.email")->fetchAll(),
            'reservations' => $db->query("SELECT r.id, e.title, r.status, a.email, p.full_name, p.artist_name
                FROM reservations r JOIN events e ON e.id = r.event_id JOIN accounts a ON a.id = r.user_id
                JOIN profiles p ON p.id = a.id ORDER BY r.created_at DESC LIMIT 200")->fetchAll(),
        ];
    }
    if ($action === 'club-decision') {
        $id = $body['user_id'] ?? null;
        $state = $body['admission'] ?? null;
        if (!validPortalId($id) || !in_array($state, ['approved', 'denied'], true)) {
            throw new InvalidArgumentException('Elegí una solicitud y una decisión válida.');
        }
        $query = $db->prepare("UPDATE profiles p JOIN accounts a ON a.id = p.id SET p.club_admission = ?
                              WHERE p.id = ? AND a.role = 'student' AND p.club_admission <> 'none'");
        $query->execute([$state, $id]);
        return ['admission' => $state];
    }
    $title = is_string($body['title'] ?? null) ? trim($body['title']) : '';
    $location = is_string($body['location'] ?? null) ? trim($body['location']) : '';
    $date = is_string($body['starts_at'] ?? null) ? $body['starts_at'] : '';
    $capacity = filter_var($body['capacity'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 10000]]);
    $start = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $date, new DateTimeZone('America/Argentina/Buenos_Aires'));
    if (!$start || $start->format('Y-m-d\TH:i') !== $date || $start->getTimestamp() <= time()
        || $title === '' || strlen($title) > 255 || strlen($location) > 255 || !$capacity) {
        throw new InvalidArgumentException('Ingresá un título, fecha futura y cupo válido.');
    }
    $query = $db->prepare('INSERT INTO events (id,title,location,starts_at,capacity) VALUES (?,?,?,?,?)');
    $id = portalId();
    $query->execute([$id, $title, $location, $start->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'), $capacity]);
    return ['id' => $id];
}
