<?php
declare(strict_types=1);

function portalId(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
}

function validPortalId(mixed $value): bool
{
    return is_string($value) && preg_match('/\A[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\z/i', $value) === 1;
}

function adminSchool(PDO $db, string $action, array $body): array
{
    if ($action === 'school-admin') {
        return [
            'courses' => $db->query('SELECT id, title, active FROM courses ORDER BY title')->fetchAll(),
            'groups' => $db->query('SELECT id, course_id, name, class_count, released_classes
                                    FROM course_groups ORDER BY name')->fetchAll(),
            'materials' => $db->query("SELECT m.title, m.description, m.lesson_number, m.published, c.title AS course
                                       FROM club_content m LEFT JOIN courses c ON c.id = m.course_id
                                       ORDER BY m.created_at DESC LIMIT 200")->fetchAll(),
            'students' => $db->query("SELECT a.id, a.email, p.full_name, p.artist_name, a.activated_at
                                      FROM accounts a JOIN profiles p ON p.id=a.id
                                      WHERE a.role='student' ORDER BY p.full_name, a.email")->fetchAll(),
        ];
    }
    if ($action === 'create-group') {
        $name = is_string($body['name'] ?? null) ? trim($body['name']) : '';
        $classes = filter_var($body['class_count'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 300]]);
        $course = $body['course_id'] ?? null;
        if (!validPortalId($course) || $name === '' || strlen($name) > 100 || !$classes) {
            throw new InvalidArgumentException('Elegí el curso, el nombre y una cantidad de clases entre 1 y 300.');
        }
        $id = portalId();
        $query = $db->prepare('INSERT INTO course_groups (id, course_id, name, class_count)
                               SELECT ?, id, ?, ? FROM courses WHERE id = ? AND active = 1');
        $query->execute([$id, $name, $classes, $course]);
        if ($query->rowCount() !== 1) {
            throw new DomainException('El curso seleccionado ya no está disponible.');
        }
        return ['id' => $id];
    }

    $group = $body['group_id'] ?? null;
    if (!validPortalId($group)) {
        throw new InvalidArgumentException('Elegí un grupo.');
    }
    if ($action === 'release-class') {
        $current = filter_var($body['released_classes'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 299]]);
        if ($current === false) {
            throw new InvalidArgumentException('Revisá el número de clase.');
        }
        $query = $db->prepare('UPDATE course_groups SET released_classes = released_classes + 1
                               WHERE id = ? AND released_classes = ? AND released_classes < class_count');
        $query->execute([$group, $current]);
        if ($query->rowCount() !== 1) {
            throw new DomainException('El grupo cambió o ya tiene todas las clases liberadas. Actualizá la lista.');
        }
        return ['released_classes' => $current + 1];
    }

    $student = $body['student_id'] ?? null;
    if (!validPortalId($student)) {
        throw new InvalidArgumentException('Elegí una cuenta de alumno.');
    }
    $db->beginTransaction();
    try {
        $validGroup = $db->prepare('SELECT course_id FROM course_groups WHERE id = ? FOR UPDATE');
        $validGroup->execute([$group]);
        $course = $validGroup->fetchColumn();
        $validStudent = $db->prepare("SELECT a.id FROM accounts a JOIN profiles p ON p.id=a.id
                                      WHERE a.id = ? AND a.role = 'student' FOR UPDATE");
        $validStudent->execute([$student]);
        if (!$course || !$validStudent->fetchColumn()) {
            throw new DomainException('El alumno o el grupo ya no está disponible.');
        }
        $assign = $db->prepare("INSERT INTO enrollments (id, user_id, course_id, group_id, status, access_granted_by_admin)
                                VALUES (?, ?, ?, ?, 'active', 1)
                                ON DUPLICATE KEY UPDATE group_id = ?, access_granted_by_admin = 1,
                                  status = IF(status = 'completed', 'completed', 'active')");
        $assign->execute([portalId(), $student, $course, $group, $group]);
        $db->commit();
        return ['assigned' => true];
    } catch (Throwable $error) {
        $db->rollBack();
        throw $error;
    }
}

function publicBanners(PDO $db, string $section): array
{
    if (!in_array($section, ['home', 'news', 'club', 'downloads', 'courses', 'hero'], true)) {
        throw new InvalidArgumentException('Elegí una sección válida.');
    }
    $query = $db->prepare('SELECT id, section, eyebrow, title, body AS text, meta, details, prices,
                                  cta, target_url AS url, accent_color AS color, image_path, sort_order
                           FROM banners WHERE section = ? AND enabled = 1
                             AND (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP)
                             AND (ends_at IS NULL OR ends_at > CURRENT_TIMESTAMP)
                           ORDER BY sort_order, id DESC');
    $query->execute([$section]);
    $banners = $query->fetchAll();
    foreach ($banners as &$banner) {
        $banner['prices'] = json_decode($banner['prices'] ?? '[]', true);
        $banner['image'] = $banner['image_path'] ? 'escuela-api.php?action=banner-image&id=' . $banner['id'] : '';
        unset($banner['image_path']);
    }
    return $banners;
}

function isBannerLink(string $url): bool
{
    return $url === '' || safeContentUrl($url) !== null
        || preg_match('/\A#[a-z0-9_-]+\z/i', $url) === 1
        || preg_match('~\A(?:[a-z0-9_-]+/)*[a-z0-9_-]+\.html(?:#[a-z0-9_-]+)?\z~i', $url) === 1;
}

function saveBanner(PDO $db, array $config, array $data, ?array $file): array
{
    $id = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $section = $data['section'] ?? '';
    $title = trim((string) ($data['title'] ?? ''));
    $url = trim((string) ($data['url'] ?? ''));
    $color = $data['color'] ?? '#00eaf2';
    if (!in_array($section, ['home', 'news', 'club', 'downloads', 'courses', 'hero'], true)
        || $title === '' || strlen($title) > 255 || strlen($url) > 2048
        || !isBannerLink($url)
        || !preg_match('/\A#[a-f0-9]{6}\z/i', (string) $color)) {
        throw new InvalidArgumentException('Revisá la sección, el título, el color y el enlace del banner.');
    }
    if ($section === 'hero' && !$id) {
        throw new InvalidArgumentException('La portada tiene tres banners. Elegí uno para editarlo.');
    }
    $asset = $file ? storePortalFile($config, $file, ['jpg', 'png', 'webp']) : null;
    $db->beginTransaction();
    try {
        $previous = null;
        if ($id) {
            $select = $db->prepare('SELECT section, image_path FROM banners WHERE id = ? FOR UPDATE');
            $select->execute([$id]);
            $previous = $select->fetch();
            if (!$previous) {
                throw new DomainException('El banner ya no existe.');
            }
            if ($previous['section'] !== $section && in_array('hero', [$section, $previous['section']], true)) {
                throw new InvalidArgumentException('Los tres banners de portada tienen una posición fija.');
            }
            if ($previous['section'] !== $section && $previous['image_path'] && !$asset) {
                throw new InvalidArgumentException('Subí una imagen con el formato de la nueva sección.');
            }
        }
        $values = [$section, substr((string) ($data['eyebrow'] ?? ''), 0, 100), $title,
            substr((string) ($data['text'] ?? ''), 0, 8000), substr((string) ($data['meta'] ?? ''), 0, 255), substr((string) ($data['cta'] ?? ''), 0, 100),
            $url, $color, ($data['enabled'] ?? '') === '1' ? 1 : 0, $asset['key'] ?? ($previous['image_path'] ?? null)];
        if ($id) {
            $query = $db->prepare('UPDATE banners SET section=?, eyebrow=?, title=?, body=?, meta=?, cta=?,
                                   target_url=?, accent_color=?, enabled=?, image_path=? WHERE id=?');
            $values[] = $id;
        } else {
            $query = $db->prepare('INSERT INTO banners
                (section,eyebrow,title,body,meta,cta,target_url,accent_color,enabled,image_path) VALUES (?,?,?,?,?,?,?,?,?,?)');
        }
        $query->execute($values);
        $id = $id ?: (int) $db->lastInsertId();
        $db->commit();
    } catch (Throwable $error) {
        if ($db->inTransaction()) {
            $db->rollBack();
        }
        if ($asset) {
            unlink($asset['path']);
        }
        throw $error;
    }
    if ($asset && preg_match('/\A[a-f0-9]{48}\.(jpg|png|webp)\z/', $previous['image_path'] ?? '')) {
        $old = portalStorage($config) . DIRECTORY_SEPARATOR . $previous['image_path'];
        if (is_file($old) && !unlink($old)) {
            error_log('MUSIK: previous banner file could not be removed');
        }
    }
    return ['id' => $id];
}

function publishSchoolMaterial(PDO $db, array $config, array $data, ?array $file): array
{
    $title = trim((string) ($data['title'] ?? ''));
    $course = $data['course_id'] ?? null;
    $type = $data['content_type'] ?? 'material';
    $lesson = $data['lesson_number'] ?? null;
    if ($lesson !== '' && $lesson !== null) {
        $lesson = filter_var($lesson, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 300]]);
    } else {
        $lesson = null;
    }
    $rawUrl = trim((string) ($data['url'] ?? ''));
    $url = safeContentUrl($rawUrl);
    if (!validPortalId($course) || $title === '' || strlen($title) > 255 || $lesson === false
        || !in_array($type, ['class', 'video', 'material'], true)
        || ($rawUrl !== '' && $url === null)) {
        throw new InvalidArgumentException('Revisá el título, el curso, el número de clase y el enlace HTTPS.');
    }
    $asset = $file ? storePortalFile($config, $file, ['pdf', 'jpg', 'png', 'webp']) : null;
    if (!$asset && !$url) {
        throw new InvalidArgumentException('Agregá un PDF, una imagen o un enlace HTTPS.');
    }
    $id = portalId();
    try {
        $query = $db->prepare("INSERT INTO club_content
            (id, title, description, content_type, duration_label, content_url, published, access_scope, course_id,
             lesson_number, file_path, file_name, file_kind)
            SELECT ?, ?, ?, ?, ?, ?, 1, 'course', id, ?, ?, ?, ? FROM courses WHERE id = ? AND active = 1");
        $query->execute([$id, $title, substr((string) ($data['description'] ?? ''), 0, 8000), $type,
            substr((string) ($data['duration'] ?? ''), 0, 255), $url, $lesson, $asset['key'] ?? null,
            $asset['name'] ?? null, $asset ? ($asset['extension'] === 'pdf' ? 'pdf' : 'image') : null, $course]);
        if ($query->rowCount() !== 1) {
            throw new DomainException('El curso seleccionado ya no está disponible.');
        }
    } catch (Throwable $error) {
        if ($asset) {
            unlink($asset['path']);
        }
        throw $error;
    }
    return ['id' => $id];
}
