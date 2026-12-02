<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/school.php';
require_once dirname(__DIR__) . '/admin.php';
require_once dirname(__DIR__) . '/files.php';
require_once dirname(__DIR__) . '/club.php';
require_once dirname(__DIR__) . '/rewards.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

const DUMMY_PASSWORD_HASH = '$2y$12$y4S7NJYhoOk2uetE1GEDfuaKaQNYNAAwRCeU//yGg3I7MZLU8isrC';

function respond(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    exit;
}

function getPostBody(): array
{
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
        respond(415, ['error' => 'Enviá el formulario en formato JSON.']);
    }
    $body = file_get_contents('php://input', false, null, 0, 4097);
    if ($body === false || strlen($body) > 4096) {
        respond(413, ['error' => 'El formulario supera el tamaño permitido.']);
    }
    $payload = json_decode($body, true);
    if (!is_array($payload)) {
        respond(400, ['error' => 'Revisá los datos del formulario.']);
    }
    return $payload;
}

function recordAttempt(PDO $db, string $secret): void
{
    $clientKey = hash_hmac('sha256', $_SERVER['REMOTE_ADDR'] ?? '', $secret, true);
    $window = intdiv(time(), 600);
    $update = $db->prepare(
        'INSERT INTO login_attempts (client_key, window_start) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE attempts = attempts + 1'
    );
    $update->execute([$clientKey, $window]);
    $read = $db->prepare('SELECT attempts FROM login_attempts WHERE client_key = ? AND window_start = ?');
    $read->execute([$clientKey, $window]);
    if (random_int(1, 100) === 1) {
        $cleanup = $db->prepare('DELETE FROM login_attempts WHERE window_start < ?');
        $cleanup->execute([$window - 6]);
    }
    if ((int) $read->fetchColumn() > 25) {
        respond(429, ['error' => 'Esperá unos minutos antes de volver a intentar.']);
    }
}

try {
    $action = $_GET['action'] ?? 'session';
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    $adminActions = ['school-admin', 'create-group', 'assign-group', 'release-class', 'publish-material', 'banner-admin', 'save-banner',
        'club-admin', 'club-decision', 'create-event', 'student-rewards', 'complete-course', 'award-reward', 'adjust-points'];
    $expectedMethod = match ($action) {
        'session', 'roadmap', 'material', 'school-admin', 'banners', 'banner-admin', 'banner-image', 'club',
        'club-admin', 'rewards', 'student-rewards' => 'GET',
        'login', 'logout', 'activate', 'create-group', 'assign-group', 'release-class', 'publish-material', 'save-banner',
        'club-request', 'reserve-event', 'cancel-event', 'club-decision', 'create-event', 'complete-course', 'award-reward',
        'adjust-points' => 'POST',
        default => null,
    };
    if ($expectedMethod === null) {
        respond(404, ['error' => 'La página solicitada no existe.']);
    }
    if ($method !== $expectedMethod) {
        header('Allow: ' . $expectedMethod);
        respond(405, ['error' => 'Método no permitido.']);
    }
    $isUpload = in_array($action, ['publish-material', 'save-banner'], true);
    $body = $method === 'POST' && !$isUpload ? getPostBody() : [];

    // Supply this path through the server environment, outside the document root.
    $configPath = getenv('MUSIK_PORTAL_CONFIG');
    $configPath = $configPath ? realpath($configPath) : false;
    $webRoot = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if (!$configPath || !$webRoot || str_starts_with($configPath, $webRoot . DIRECTORY_SEPARATOR)
        || !is_file($configPath) || !is_readable($configPath)) {
        respond(503, ['error' => 'El portal todavía no está configurado.']);
    }
    $config = require $configPath;
    $https = !empty($_SERVER['HTTPS']) && strtolower($_SERVER['HTTPS']) !== 'off';
    if (!$https) {
        respond(403, ['error' => 'El portal requiere una conexión HTTPS.']);
    }

    $db = new PDO($config['dsn'], $config['db_user'], $config['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $db->exec("SET time_zone = '+00:00'");

    if ($action === 'banners') {
        $section = $_GET['section'] ?? 'home';
        if (!is_string($section)) {
            throw new InvalidArgumentException('Elegí una sección válida.');
        }
        respond(200, ['banners' => publicBanners($db, $section)]);
    }
    if ($action === 'banner-image') {
        $id = filter_var($_GET['id'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $banner = $db->prepare('SELECT image_path FROM banners WHERE id = ? AND enabled = 1
            AND (starts_at IS NULL OR starts_at <= CURRENT_TIMESTAMP)
            AND (ends_at IS NULL OR ends_at > CURRENT_TIMESTAMP)');
        $banner->execute([$id ?: 0]);
        sendPortalFile($config, (string) $banner->fetchColumn(), 'Banner MUSIK', true);
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('__Host-musik_school');
    session_set_cookie_params(['path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax']);
    if (!session_start()) {
        throw new RuntimeException('Session storage unavailable');
    }

    if ($action === 'logout') {
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', [
            'expires' => 1, 'path' => '/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax',
        ]);
        respond(200, ['student' => null]);
    }

    if ($action === 'activate') {
        recordAttempt($db, $config['rate_limit_secret']);
        $token = $body['token'] ?? '';
        $password = $body['password'] ?? '';
        if (!is_string($token) || !preg_match('/\A[a-f0-9]{64}\z/', $token)
            || !is_string($password) || strlen($password) < 12 || strlen($password) > 72
            || str_contains($password, "\0")) {
            respond(400, ['error' => 'Revisá el enlace y elegí una contraseña de 12 a 72 bytes.']);
        }
        if (!activateAccount($db, $token, $password)) {
            respond(400, ['error' => 'El enlace venció o ya se usó.']);
        }
        respond(200, ['activated' => true]);
    }

    if ($action === 'login') {
        recordAttempt($db, $config['rate_limit_secret']);
        $email = $body['email'] ?? '';
        $password = $body['password'] ?? '';
        if (!is_string($email) || !filter_var(trim($email), FILTER_VALIDATE_EMAIL) || strlen($email) > 254
            || !is_string($password) || $password === '' || strlen($password) > 72
            || str_contains($password, "\0")) {
            respond(401, ['error' => 'Revisá tu email y contraseña.']);
        }
        $account = $db->prepare(
            'SELECT id, password_hash FROM accounts WHERE email = ? AND activated_at IS NOT NULL'
        );
        $account->execute([trim($email)]);
        $row = $account->fetch();
        $valid = password_verify($password, $row['password_hash'] ?? DUMMY_PASSWORD_HASH);
        if (!$valid || empty($row['password_hash'])) {
            respond(401, ['error' => 'Revisá tu email y contraseña.']);
        }
        if (!session_regenerate_id(true)) {
            throw new RuntimeException('Session renewal failed');
        }
        $_SESSION = [
            'account_id' => $row['id'], 'expires_at' => time() + 28800,
            'csrf' => bin2hex(random_bytes(32)),
        ];
    }

    $account = null;
    if (isset($_SESSION['account_id']) && ($_SESSION['expires_at'] ?? 0) > time()) {
        $account = readAccount($db, $_SESSION['account_id']);
    }
    $csrf = $account ? ($_SESSION['csrf'] ?? '') : '';
    session_write_close();

    if (in_array($action, $adminActions, true)) {
        if (($account['role'] ?? null) !== 'admin') {
            respond(403, ['error' => 'Esta acción requiere permisos de administración.']);
        }
        if ($method === 'POST' && ($csrf === '' || !hash_equals($csrf, $_SERVER['HTTP_X_MUSIK_CSRF'] ?? ''))) {
            respond(403, ['error' => 'Volvé a cargar el panel antes de guardar.']);
        }
        $file = $_FILES['file'] ?? null;
        if ($file && ($file['error'] ?? null) === UPLOAD_ERR_NO_FILE) {
            $file = null;
        }
        if ($action === 'publish-material') {
            respond(201, publishSchoolMaterial($db, $config, $_POST, $file));
        }
        if ($action === 'save-banner') {
            respond(200, saveBanner($db, $config, $_POST, $file));
        }
        if ($action === 'banner-admin') {
            respond(200, ['banners' => $db->query('SELECT id, section, eyebrow, title, body AS text,
                cta, target_url AS url, accent_color AS color, enabled FROM banners ORDER BY section, sort_order, id DESC')->fetchAll()]);
        }
        if (in_array($action, ['club-admin', 'club-decision', 'create-event'], true)) {
            respond(200, adminClub($db, $action, $body));
        }
        if ($action === 'student-rewards') {
            $user = $_GET['user_id'] ?? '';
            if (!validPortalId($user)) {
                throw new InvalidArgumentException('Elegí un alumno.');
            }
            respond(200, readRewards($db, $user));
        }
        if (in_array($action, ['complete-course', 'award-reward', 'adjust-points'], true)) {
            respond(200, changeRewards($db, $account['id'], $action, $body));
        }
        respond(200, adminSchool($db, $action, $body));
    }

    if (in_array($action, ['club', 'club-request', 'reserve-event', 'cancel-event', 'rewards'], true)) {
        if (($account['role'] ?? null) !== 'student') {
            respond(401, ['error' => 'Ingresá con tu cuenta de estudiante o miembro.']);
        }
        if ($method === 'POST' && ($csrf === '' || !hash_equals($csrf, $_SERVER['HTTP_X_MUSIK_CSRF'] ?? ''))) {
            respond(403, ['error' => 'Volvé a cargar el portal antes de guardar.']);
        }
        $user = $account['id'];
        $data = match ($action) {
            'club' => readClub($db, $user),
            'club-request' => requestClub($db, $user),
            'rewards' => readRewards($db, $user),
            default => saveReservation($db, $user, $body['event_id'] ?? null, $action === 'cancel-event'),
        };
        respond(200, $data);
    }

    if ($action === 'roadmap' || $action === 'material') {
        if (($account['role'] ?? null) !== 'student') {
            respond(401, ['error' => 'Ingresá con tu cuenta de alumno.']);
        }
        if ($action === 'material') {
            $id = $_GET['id'] ?? '';
            $file = validPortalId($id) ? findSchoolFile($db, $account['id'], $id) : null;
            if (!$file || !$file['file_path']) {
                respond(404, ['error' => 'Archivo no disponible.']);
            }
            sendPortalFile($config, $file['file_path'], $file['file_name'] ?: 'Material MUSIK', $file['file_kind'] === 'image');
        }
        $roadmap = readSchoolRoadmap($db, $account['id']);
        if ($roadmap === []) {
            respond(403, ['error' => 'Tu cuenta todavía no tiene un curso habilitado.']);
        }
        respond(200, ['courses' => $roadmap]);
    }
    respond(200, ['account' => $account, 'csrf' => $csrf]);
} catch (InvalidArgumentException $error) {
    respond(400, ['error' => $error->getMessage()]);
} catch (DomainException $error) {
    respond(409, ['error' => $error->getMessage()]);
} catch (Throwable $error) {
    error_log('MUSIK Escuela API: ' . get_class($error) . ' (' . $error->getCode() . ')');
    respond(503, ['error' => 'El portal no está disponible en este momento.']);
}
